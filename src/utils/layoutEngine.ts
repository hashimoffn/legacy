import { linkVertical } from 'd3-shape';
import { buildGraphLookup } from './kinshipEngine';
import type {
  LineageSide,
  ParentSubtype,
  Person,
  Relationship,
  ResolvedKinship
} from '../types/family';

export interface PositionedNode {
  id: string;
  person: Person;
  kinship: ResolvedKinship;
  x: number;
  y: number;
  radius: number;
  isRoot: boolean;
}

export interface CurvedMapEdge {
  id: string;
  d: string;
  kind: 'lineage' | 'spouse' | 'sibling' | 'custom';
  side: LineageSide;
  parentSubtype?: ParentSubtype;
  unionPoint?: { x: number; y: number };
  fromIds: string[];
  toId: string;
}

export interface GenerationBand {
  generation: number;
  y: number;
  label: string;
}

export interface FamilyMapLayout {
  nodes: PositionedNode[];
  edges: CurvedMapEdge[];
  bands: GenerationBand[];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

const GENERATION_VERTICAL_GAP = 256;
const COUPLE_INNER_GAP = 148;
const SINGLE_NODE_SPAN = 182;
const COUPLE_NODE_SPAN = COUPLE_INNER_GAP + SINGLE_NODE_SPAN; // 330
const SUBTREE_GAP = 32;

interface Unit {
  id: string;
  members: Person[]; // 1 (single) or 2 (couple ordered [left, right])
  generation: number;
  ownSpan: number;
  isSpine: boolean;
  spineSide?: 'center' | 'paternal' | 'maternal';
  parentUnitId?: string;
  nonSpineChildren: Unit[];
  subtreeSpan: number;
  minGenInSubtree: number;
  maxGenInSubtree: number;
  centerX: number;
  placed: boolean;
}

/**
 * Crossing-free Hierarchical Subtree + Pedigree Spine Layout Engine.
 * Keeps every parent couple directly above their own children and isolates collateral
 * cousin/uncle branches into contiguous non-overlapping corridors.
 */
export function computeFamilyMapLayout(
  people: Person[],
  relationships: Relationship[],
  kinships: Map<string, ResolvedKinship>,
  rootId?: string
): FamilyMapLayout {
  if (people.length === 0) {
    return {
      nodes: [],
      edges: [],
      bands: [],
      bounds: { minX: -400, maxX: 400, minY: -300, maxY: 300 }
    };
  }

  const effectiveRoot =
    (rootId && people.find((p) => p.id === rootId)) ||
    people.find((p) => p.isRoot) ||
    people[0];

  const g = buildGraphLookup(people, relationships);

  const getGen = (personId: string): number => kinships.get(personId)?.generation ?? 0;

  // 1. Trace Direct Ancestor Spine upward from effectiveRoot
  const paternalSpinePersonIds = new Set<string>();
  const maternalSpinePersonIds = new Set<string>();

  const rootParents = g.parentsOf(effectiveRoot.id);
  const rootFather = rootParents.find((p) => p.parent.gender !== 'female')?.parent;
  const rootMother = rootParents.find((p) => p.parent.gender === 'female')?.parent;

  const markAncestors = (startId: string | undefined, targetSet: Set<string>) => {
    if (!startId) return;
    const stack = [startId];
    while (stack.length > 0) {
      const curr = stack.pop()!;
      if (targetSet.has(curr)) continue;
      targetSet.add(curr);
      for (const { parent } of g.parentsOf(curr)) {
        if (getGen(parent.id) < getGen(curr)) {
          stack.push(parent.id);
        }
      }
    }
  };

  if (rootFather || rootMother) {
    markAncestors(rootFather?.id, paternalSpinePersonIds);
    markAncestors(rootMother?.id, maternalSpinePersonIds);
  } else {
    // Fallback if single parent of any gender
    for (const { parent } of rootParents) {
      markAncestors(parent.id, paternalSpinePersonIds);
    }
  }

  const isDirectAncestor = (id: string) =>
    id === effectiveRoot.id || paternalSpinePersonIds.has(id) || maternalSpinePersonIds.has(id);

  // 2. Group people into CoupleUnits & SingleUnits per generation
  const byGen = new Map<number, Person[]>();
  for (const p of people) {
    const gen = getGen(p.id);
    const arr = byGen.get(gen);
    if (arr) arr.push(p);
    else byGen.set(gen, [p]);
  }

  const pairedPersonIds = new Set<string>();
  const units: Unit[] = [];
  const unitById = new Map<string, Unit>();
  const unitByPersonId = new Map<string, Unit>();

  const sortedGens = Array.from(byGen.keys()).sort((a, b) => a - b);

  for (const gen of sortedGens) {
    const rowPeople = byGen.get(gen) || [];
    const rowSet = new Set(rowPeople.map((p) => p.id));

    // Ensure root and direct spine ancestors pair cleanly first
    const ordered = [...rowPeople].sort((a, b) => {
      if (a.id === effectiveRoot.id) return -1;
      if (b.id === effectiveRoot.id) return 1;
      const aSpine = isDirectAncestor(a.id) ? 0 : 1;
      const bSpine = isDirectAncestor(b.id) ? 0 : 1;
      return aSpine - bSpine;
    });

    for (const p of ordered) {
      if (pairedPersonIds.has(p.id)) continue;

      const explicitSpouses = g
        .spousesOf(p.id)
        .map((s) => s.spouse)
        .filter((sp) => rowSet.has(sp.id) && !pairedPersonIds.has(sp.id));

      // Also detect shared biological co-parent in the same generation if spouse edge wasn't added yet
      const coBioParents: Person[] = [];
      for (const { child, edge } of g.childrenOf(p.id)) {
        if (edge.parentSubtype && edge.parentSubtype !== 'biological') continue;
        for (const { parent: otherP, edge: otherE } of g.parentsOf(child.id)) {
          if (
            otherP.id !== p.id &&
            (!otherE.parentSubtype || otherE.parentSubtype === 'biological') &&
            rowSet.has(otherP.id) &&
            !pairedPersonIds.has(otherP.id) &&
            !explicitSpouses.some((es) => es.id === otherP.id)
          ) {
            coBioParents.push(otherP);
          }
        }
      }

      const spouseCandidates = [...explicitSpouses, ...coBioParents];

      // Prefer a spouse who is also a direct ancestor if p is a direct ancestor
      const spouse =
        spouseCandidates.find((sp) => isDirectAncestor(sp.id)) || spouseCandidates[0];

      if (spouse) {
        pairedPersonIds.add(p.id);
        pairedPersonIds.add(spouse.id);

        let members: Person[] = [p, spouse];
        if (spouse.id === effectiveRoot.id) {
          members = [spouse, p];
        } else if (p.id !== effectiveRoot.id) {
          // If root's father + mother couple: Father on LEFT, Mother on RIGHT
          if (
            (p.id === rootMother?.id && spouse.id === rootFather?.id) ||
            (maternalSpinePersonIds.has(p.id) && paternalSpinePersonIds.has(spouse.id))
          ) {
            members = [spouse, p];
          } else if (p.gender === 'female' && spouse.gender === 'male') {
            members = [spouse, p];
          }
        }

        const hasPat = members.some((m) => paternalSpinePersonIds.has(m.id));
        const hasMat = members.some((m) => maternalSpinePersonIds.has(m.id));
        const hasRoot = members.some((m) => m.id === effectiveRoot.id);
        const isSpine = hasRoot || hasPat || hasMat;
        const spineSide: Unit['spineSide'] =
          hasRoot || (hasPat && hasMat)
            ? 'center'
            : hasPat
              ? 'paternal'
              : hasMat
                ? 'maternal'
                : undefined;

        const u: Unit = {
          id: `u_${members[0].id}_${members[1].id}`,
          members,
          generation: gen,
          ownSpan: COUPLE_NODE_SPAN,
          isSpine,
          spineSide,
          nonSpineChildren: [],
          subtreeSpan: COUPLE_NODE_SPAN,
          minGenInSubtree: gen,
          maxGenInSubtree: gen,
          centerX: 0,
          placed: false
        };
        units.push(u);
        unitById.set(u.id, u);
        unitByPersonId.set(members[0].id, u);
        unitByPersonId.set(members[1].id, u);
      } else {
        pairedPersonIds.add(p.id);
        const hasPat = paternalSpinePersonIds.has(p.id);
        const hasMat = maternalSpinePersonIds.has(p.id);
        const hasRoot = p.id === effectiveRoot.id;
        const isSpine = hasRoot || hasPat || hasMat;
        const spineSide: Unit['spineSide'] = hasRoot
          ? 'center'
          : hasPat
            ? 'paternal'
            : hasMat
              ? 'maternal'
              : undefined;

        const u: Unit = {
          id: `u_${p.id}`,
          members: [p],
          generation: gen,
          ownSpan: SINGLE_NODE_SPAN,
          isSpine,
          spineSide,
          nonSpineChildren: [],
          subtreeSpan: SINGLE_NODE_SPAN,
          minGenInSubtree: gen,
          maxGenInSubtree: gen,
          centerX: 0,
          placed: false
        };
        units.push(u);
        unitById.set(u.id, u);
        unitByPersonId.set(p.id, u);
      }
    }
  }

  // 3. Link every Non-Spine Unit to its Parent Unit (one generation above, g - 1)
  for (const u of units) {
    if (u.isSpine) continue;

    let chosenParentUnit: Unit | undefined;
    for (const m of u.members) {
      for (const { parent } of g.parentsOf(m.id)) {
        const pu = unitByPersonId.get(parent.id);
        if (pu && pu.generation === u.generation - 1) {
          // Prefer spine parent unit if one of the couple's parents is spine
          if (!chosenParentUnit || pu.isSpine) {
            chosenParentUnit = pu;
          }
        }
      }
    }

    if (chosenParentUnit) {
      u.parentUnitId = chosenParentUnit.id;
      chosenParentUnit.nonSpineChildren.push(u);
    }
  }

  // Sort nonSpineChildren consistently (by birth year if available, else creation order)
  const sortUnitsByBirth = (arr: Unit[]) => {
    arr.sort((a, b) => {
      const ba = a.members[0].birthDate || '9999';
      const bb = b.members[0].birthDate || '9999';
      if (ba !== bb) return ba.localeCompare(bb);
      return a.members[0].id.localeCompare(b.members[0].id);
    });
  };
  for (const u of units) {
    if (u.nonSpineChildren.length > 1) {
      sortUnitsByBirth(u.nonSpineChildren);
    }
  }

  // 4. Compute Reingold-Tilford bottom-up subtree spans for all Non-Spine subtrees
  const computeSubtreeMetrics = (u: Unit): void => {
    let minG = u.generation;
    let maxG = u.generation;

    if (u.nonSpineChildren.length === 0) {
      u.subtreeSpan = u.ownSpan;
      u.minGenInSubtree = minG;
      u.maxGenInSubtree = maxG;
      return;
    }

    let childrenSum = 0;
    for (const child of u.nonSpineChildren) {
      computeSubtreeMetrics(child);
      childrenSum += child.subtreeSpan;
      minG = Math.min(minG, child.minGenInSubtree);
      maxG = Math.max(maxG, child.maxGenInSubtree);
    }
    childrenSum += (u.nonSpineChildren.length - 1) * SUBTREE_GAP;

    u.subtreeSpan = Math.max(u.ownSpan, childrenSum);
    u.minGenInSubtree = minG;
    u.maxGenInSubtree = maxG;
  };

  for (const u of units) {
    if (!u.isSpine && !u.parentUnitId) {
      computeSubtreeMetrics(u);
    } else if (u.isSpine) {
      for (const child of u.nonSpineChildren) {
        computeSubtreeMetrics(child);
      }
    }
  }

  // Track occupied horizontal frontiers per generation row
  const leftFrontier = new Map<number, number>();
  const rightFrontier = new Map<number, number>();

  const recordUnitPlacement = (u: Unit, centerX: number) => {
    u.centerX = centerX;
    u.placed = true;
    const leftEdge = centerX - u.ownSpan / 2;
    const rightEdge = centerX + u.ownSpan / 2;
    const prevL = leftFrontier.get(u.generation);
    const prevR = rightFrontier.get(u.generation);
    leftFrontier.set(u.generation, prevL === undefined ? leftEdge : Math.min(prevL, leftEdge));
    rightFrontier.set(u.generation, prevR === undefined ? rightEdge : Math.max(prevR, rightEdge));
  };

  const placeTopDownSubtree = (u: Unit, centerX: number) => {
    recordUnitPlacement(u, centerX);
    if (u.nonSpineChildren.length === 0) return;

    const totalChildrenWidth =
      u.nonSpineChildren.reduce((acc, c) => acc + c.subtreeSpan, 0) +
      (u.nonSpineChildren.length - 1) * SUBTREE_GAP;

    let cursor = centerX - totalChildrenWidth / 2;
    for (const child of u.nonSpineChildren) {
      const childCenter = cursor + child.subtreeSpan / 2;
      placeTopDownSubtree(child, childCenter);
      cursor += child.subtreeSpan + SUBTREE_GAP;
    }
  };

  const placeSubtreeOnRightFrontier = (u: Unit) => {
    let requiredLeft = -Infinity;
    for (let gen = u.minGenInSubtree; gen <= u.maxGenInSubtree; gen++) {
      const rf = rightFrontier.get(gen);
      if (rf !== undefined) {
        requiredLeft = Math.max(requiredLeft, rf + SUBTREE_GAP);
      }
    }
    if (!Number.isFinite(requiredLeft)) requiredLeft = 0;
    const center = requiredLeft + u.subtreeSpan / 2;
    placeTopDownSubtree(u, center);
  };

  const placeSubtreeOnLeftFrontier = (u: Unit) => {
    let requiredRight = Infinity;
    for (let gen = u.minGenInSubtree; gen <= u.maxGenInSubtree; gen++) {
      const lf = leftFrontier.get(gen);
      if (lf !== undefined) {
        requiredRight = Math.min(requiredRight, lf - SUBTREE_GAP);
      }
    }
    if (!Number.isFinite(requiredRight)) requiredRight = 0;
    const center = requiredRight - u.subtreeSpan / 2;
    placeTopDownSubtree(u, center);
  };

  // Helper to get individual X of a member inside an already-placed Unit
  const getMemberX = (personId: string): number | undefined => {
    const u = unitByPersonId.get(personId);
    if (!u || !u.placed) return undefined;
    if (u.members.length === 1) return u.centerX;
    return u.members[0].id === personId
      ? u.centerX - COUPLE_INNER_GAP / 2
      : u.centerX + COUPLE_INNER_GAP / 2;
  };

  // 5. Place Root Unit at Center (root person strictly at x = 0) & Root's Descendants
  const rootUnit = unitByPersonId.get(effectiveRoot.id)!;
  const rootUnitCenter = rootUnit.members.length === 2 ? COUPLE_INNER_GAP / 2 : 0;
  placeTopDownSubtree(rootUnit, rootUnitCenter);

  // 6. Place Center Parents Unit (Ata + Ana at g = -1) & Root's Siblings
  const centerParentUnit = units.find((u) => u.isSpine && u.generation === -1 && u.spineSide === 'center');

  if (centerParentUnit) {
    // Place Root's siblings immediately to the left of Root so [Siblings..., Root] stay together
    const rootSiblings = [...centerParentUnit.nonSpineChildren];
    for (let i = rootSiblings.length - 1; i >= 0; i--) {
      placeSubtreeOnLeftFrontier(rootSiblings[i]);
    }

    // Center [Ata + Ana] nicely above [Siblings..., Root] (biased slightly toward Root so Ata/Ana stay near center)
    const childXs: number[] = [0];
    for (const sib of rootSiblings) {
      childXs.push(sib.centerX);
    }
    const minChildX = Math.min(...childXs);
    const maxChildX = Math.max(...childXs);
    const midChildrenX = (minChildX + maxChildX) / 2;
    // Keep parents gracefully close to root while spanning siblings
    const parentCenter = rootSiblings.length > 0 ? midChildrenX * 0.55 : 0;
    recordUnitPlacement(centerParentUnit, parentCenter);
  } else {
    // What if root has direct sibling edges without parents entered yet?
    const directRootSibUnits = units.filter(
      (u) =>
        !u.placed &&
        u.generation === 0 &&
        u.members.some((m) => g.siblingsOf(effectiveRoot.id).some((s) => s.id === m.id))
    );
    for (const su of directRootSibUnits) {
      placeSubtreeOnLeftFrontier(su);
    }
  }

  // 7. Walk UP Ancestor Generations (g = -1, -2, -3, -4...) for Paternal (left) & Maternal (right) Spines!
  // Note: If only single parent exists at g = -1 (e.g. only Ata or only Ana), it has spineSide 'paternal' or 'maternal'
  const ancestorGens = sortedGens.filter((gen) => gen <= -1).sort((a, b) => b - a); // -1, -2, -3...

  for (const gen of ancestorGens) {
    // 7A. Maternal Spine Units at `gen` (processed inner-to-outer / left-to-right)
    const matSpineUnits = units
      .filter((u) => u.isSpine && !u.placed && u.generation === gen && u.spineSide === 'maternal')
      .sort((a, b) => {
        // Order by already-placed spine child's X position in gen + 1
        const getSpineChildX = (u: Unit) => {
          for (const m of u.members) {
            for (const { child } of g.childrenOf(m.id)) {
              const cx = getMemberX(child.id);
              if (cx !== undefined) return cx;
            }
          }
          return 0;
        };
        return getSpineChildX(a) - getSpineChildX(b);
      });

    const hasPatSpineAtGen = units.some(
      (u) => u.isSpine && u.generation === gen && u.spineSide === 'paternal'
    );
    const hasMatSpineAtGen = units.some(
      (u) => u.isSpine && u.generation === gen && u.spineSide === 'maternal'
    );

    for (const mu of matSpineUnits) {
      // Place deeper collateral branches first so their lower generations tuck cleanly next to spine children,
      // followed by leaf aunts/uncles with zero wasted horizontal space.
      const orderedCollateral = [...mu.nonSpineChildren].sort((a, b) => {
        const depthDiff =
          b.maxGenInSubtree - b.generation - (a.maxGenInSubtree - a.generation);
        if (depthDiff !== 0) return depthDiff;
        return a.subtreeSpan - b.subtreeSpan;
      });
      for (const colChild of orderedCollateral) {
        if (!colChild.placed) {
          placeSubtreeOnRightFrontier(colChild);
        }
      }

      const allChildXs: number[] = [];
      for (const m of mu.members) {
        for (const { child } of g.childrenOf(m.id)) {
          const cx = getMemberX(child.id);
          if (cx !== undefined) allChildXs.push(cx);
        }
      }

      const idealX =
        allChildXs.length > 0
          ? (Math.min(...allChildXs) + Math.max(...allChildXs)) / 2
          : (rightFrontier.get(gen) ?? 0) + SUBTREE_GAP + mu.ownSpan / 2;

      const minAllowedX =
        rightFrontier.get(gen) !== undefined
          ? rightFrontier.get(gen)! + SUBTREE_GAP + mu.ownSpan / 2
          : hasPatSpineAtGen
            ? SUBTREE_GAP / 2 + mu.ownSpan / 2
            : -Infinity;

      recordUnitPlacement(mu, Math.max(idealX, minAllowedX));
    }

    // 7B. Paternal Spine Units at `gen` (processed inner-to-outer / right-to-left)
    const patSpineUnits = units
      .filter((u) => u.isSpine && !u.placed && u.generation === gen && u.spineSide === 'paternal')
      .sort((a, b) => {
        const getSpineChildX = (u: Unit) => {
          for (const m of u.members) {
            for (const { child } of g.childrenOf(m.id)) {
              const cx = getMemberX(child.id);
              if (cx !== undefined) return cx;
            }
          }
          return 0;
        };
        return getSpineChildX(b) - getSpineChildX(a);
      });

    for (const pu of patSpineUnits) {
      const orderedCollateral = [...pu.nonSpineChildren].sort((a, b) => {
        const depthDiff =
          b.maxGenInSubtree - b.generation - (a.maxGenInSubtree - a.generation);
        if (depthDiff !== 0) return depthDiff;
        return a.subtreeSpan - b.subtreeSpan;
      });
      for (const colChild of orderedCollateral) {
        if (!colChild.placed) {
          placeSubtreeOnLeftFrontier(colChild);
        }
      }

      const allChildXs: number[] = [];
      for (const m of pu.members) {
        for (const { child } of g.childrenOf(m.id)) {
          const cx = getMemberX(child.id);
          if (cx !== undefined) allChildXs.push(cx);
        }
      }

      const idealX =
        allChildXs.length > 0
          ? (Math.min(...allChildXs) + Math.max(...allChildXs)) / 2
          : (leftFrontier.get(gen) ?? 0) - SUBTREE_GAP - pu.ownSpan / 2;

      const maxAllowedX =
        leftFrontier.get(gen) !== undefined
          ? leftFrontier.get(gen)! - SUBTREE_GAP - pu.ownSpan / 2
          : hasMatSpineAtGen
            ? -(SUBTREE_GAP / 2 + pu.ownSpan / 2)
            : Infinity;

      recordUnitPlacement(pu, Math.min(idealX, maxAllowedX));
    }
  }

  // 8. Place Spouse's Ancestors (Qayınata / Qayınana / Qayın / Baldız) & any remaining unplaced root-level subtrees
  // Process top-to-bottom so parents place their whole subtrees cleanly
  const unplacedRoots = units
    .filter((u) => !u.placed && (!u.parentUnitId || !unitById.get(u.parentUnitId)?.placed))
    .sort((a, b) => a.generation - b.generation);

  for (const u of unplacedRoots) {
    if (u.placed) continue;
    const sampleKinship = kinships.get(u.members[0].id);
    if (sampleKinship?.side === 'paternal') {
      placeSubtreeOnLeftFrontier(u);
    } else {
      placeSubtreeOnRightFrontier(u);
    }
  }

  // Safety sweep for any remaining unplaced unit
  for (const u of units) {
    if (!u.placed) {
      const sampleKinship = kinships.get(u.members[0].id);
      if (sampleKinship?.side === 'paternal') {
        placeSubtreeOnLeftFrontier(u);
      } else {
        placeSubtreeOnRightFrontier(u);
      }
    }
  }

  // 9. Extract final PositionedNodes (keeping root strictly at x = 0, y = 0)
  const rootActualX = getMemberX(effectiveRoot.id) ?? 0;
  const nodes: PositionedNode[] = [];
  const nodeById = new Map<string, PositionedNode>();

  for (const p of people) {
    const k = kinships.get(p.id) || {
      personId: p.id,
      label: 'Ailə üzvü',
      categoryGroup: 'Ailə',
      side: 'center' as LineageSide,
      generation: 0,
      generationLabel: 'Mərkəz nəsil',
      isPrimary: false,
      distance: 1
    };
    const isRoot = p.id === effectiveRoot.id;
    const rawX = getMemberX(p.id) ?? 0;
    const x = rawX - rootActualX;
    const y = k.generation * GENERATION_VERTICAL_GAP;
    const radius = isRoot ? 48 : k.isPrimary ? 39 : 34;

    const node: PositionedNode = {
      id: p.id,
      person: p,
      kinship: k,
      x,
      y,
      radius,
      isRoot
    };
    nodes.push(node);
    nodeById.set(p.id, node);
  }

  // 10. Build Smooth Curved Golden Edges
  const edges: CurvedMapEdge[] = [];
  const verticalLink = linkVertical<
    { source: [number, number]; target: [number, number] },
    [number, number]
  >()
    .x((d) => d[0])
    .y((d) => d[1]);

  const spouseMidpointByPairKey = new Map<string, { x: number; y: number }>();
  const makePairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  // Spouse edges
  for (const rel of relationships) {
    if (rel.type !== 'spouse') continue;
    const n1 = nodeById.get(rel.fromId);
    const n2 = nodeById.get(rel.toId);
    if (!n1 || !n2) continue;

    const midX = (n1.x + n2.x) / 2;
    const midY = (n1.y + n2.y) / 2;
    const curveDip = Math.abs(n1.y - n2.y) < 10 ? 0 : 12;
    const d = `M ${n1.x} ${n1.y} Q ${midX} ${midY + curveDip} ${n2.x} ${n2.y}`;

    spouseMidpointByPairKey.set(makePairKey(n1.id, n2.id), { x: midX, y: midY });

    edges.push({
      id: rel.id,
      d,
      kind: 'spouse',
      side:
        n1.kinship.side === 'maternal' || n2.kinship.side === 'maternal'
          ? 'maternal'
          : 'paternal',
      unionPoint: { x: midX, y: midY },
      fromIds: [n1.id, n2.id],
      toId: n2.id
    });
  }

  // Parent-child edges
  const parentRelsByChild = new Map<string, Relationship[]>();
  for (const rel of relationships) {
    if (rel.type !== 'parent-child') continue;
    const list = parentRelsByChild.get(rel.toId);
    if (list) list.push(rel);
    else parentRelsByChild.set(rel.toId, [rel]);
  }

  for (const [childId, pRels] of parentRelsByChild.entries()) {
    const childNode = nodeById.get(childId);
    if (!childNode) continue;

    const bioRels = pRels.filter((r) => !r.parentSubtype || r.parentSubtype === 'biological');
    const nonBioRels = pRels.filter(
      (r) => r.parentSubtype === 'adoptive' || r.parentSubtype === 'step'
    );

    // Strictly merge into shared couple union midpoint ONLY when both parents are biological!
    if (bioRels.length === 2) {
      const p1 = nodeById.get(bioRels[0].fromId);
      const p2 = nodeById.get(bioRels[1].fromId);
      const union = p1 && p2 ? spouseMidpointByPairKey.get(makePairKey(p1.id, p2.id)) : undefined;

      if (p1 && p2 && union) {
        const pathD =
          verticalLink({
            source: [union.x, union.y],
            target: [childNode.x, childNode.y]
          }) || `M ${union.x} ${union.y} L ${childNode.x} ${childNode.y}`;

        edges.push({
          id: `union_${p1.id}_${p2.id}_to_${childId}`,
          d: pathD,
          kind: 'lineage',
          side: childNode.kinship.side,
          parentSubtype: 'biological',
          fromIds: [p1.id, p2.id],
          toId: childId
        });
      } else {
        for (const r of bioRels) {
          const pNode = nodeById.get(r.fromId);
          if (!pNode) continue;
          const pathD =
            verticalLink({
              source: [pNode.x, pNode.y],
              target: [childNode.x, childNode.y]
            }) || `M ${pNode.x} ${pNode.y} L ${childNode.x} ${childNode.y}`;
          edges.push({
            id: r.id,
            d: pathD,
            kind: 'lineage',
            side: childNode.kinship.side,
            parentSubtype: 'biological',
            fromIds: [pNode.id],
            toId: childId
          });
        }
      }
    } else {
      for (const r of bioRels) {
        const pNode = nodeById.get(r.fromId);
        if (!pNode) continue;
        const pathD =
          verticalLink({
            source: [pNode.x, pNode.y],
            target: [childNode.x, childNode.y]
          }) || `M ${pNode.x} ${pNode.y} L ${childNode.x} ${childNode.y}`;
        edges.push({
          id: r.id,
          d: pathD,
          kind: 'lineage',
          side: childNode.kinship.side,
          parentSubtype: 'biological',
          fromIds: [pNode.id],
          toId: childId
        });
      }
    }

    // Adoptive & step parent edges ALWAYS connect individually from that parent (never merged into bio union)
    for (const nbr of nonBioRels) {
      const pNode = nodeById.get(nbr.fromId);
      if (!pNode) continue;
      const pathD =
        verticalLink({
          source: [pNode.x, pNode.y],
          target: [childNode.x, childNode.y]
        }) || `M ${pNode.x} ${pNode.y} L ${childNode.x} ${childNode.y}`;
      edges.push({
        id: nbr.id,
        d: pathD,
        kind: 'lineage',
        side: childNode.kinship.side,
        parentSubtype: nbr.parentSubtype || 'step',
        fromIds: [pNode.id],
        toId: childId
      });
    }
  }

  // Direct sibling & custom edges
  for (const rel of relationships) {
    if (rel.type !== 'sibling' && rel.type !== 'custom') continue;
    const n1 = nodeById.get(rel.fromId);
    const n2 = nodeById.get(rel.toId);
    if (!n1 || !n2) continue;

    const horizDist = Math.abs(n2.x - n1.x);
    const archHeight = Math.min(96, Math.max(58, horizDist * 0.16));
    const midX = (n1.x + n2.x) / 2;
    const midY = (n1.y + n2.y) / 2 - (Math.abs(n1.y - n2.y) < 20 ? archHeight : 0);
    const d =
      Math.abs(n1.y - n2.y) < 20
        ? `M ${n1.x} ${n1.y} Q ${midX} ${midY} ${n2.x} ${n2.y}`
        : verticalLink({
            source: [n1.x, n1.y],
            target: [n2.x, n2.y]
          }) || `M ${n1.x} ${n1.y} L ${n2.x} ${n2.y}`;

    edges.push({
      id: rel.id,
      d,
      kind: rel.type === 'sibling' ? 'sibling' : 'custom',
      side: n2.kinship.side,
      fromIds: [n1.id],
      toId: n2.id
    });
  }

  // Generation bands & bounds
  const bands: GenerationBand[] = sortedGens.map((gen) => {
    const sampleNode = nodes.find((n) => n.kinship.generation === gen);
    return {
      generation: gen,
      y: gen * GENERATION_VERTICAL_GAP,
      label: sampleNode?.kinship.generationLabel || ''
    };
  });

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    minX = Math.min(minX, n.x - 120);
    maxX = Math.max(maxX, n.x + 120);
    minY = Math.min(minY, n.y - 120);
    maxY = Math.max(maxY, n.y + 150);
  }

  return {
    nodes,
    edges,
    bands,
    bounds: {
      minX: Number.isFinite(minX) ? minX : -400,
      maxX: Number.isFinite(maxX) ? maxX : 400,
      minY: Number.isFinite(minY) ? minY : -300,
      maxY: Number.isFinite(maxY) ? maxY : 300
    }
  };
}
