import { db, generateId } from '../db/database';
import type {
  Gender,
  KinshipCode,
  LineageSide,
  ParentSubtype,
  Person,
  Relationship,
  ResolvedKinship,
  SpouseStatus
} from '../types/family';

export interface KinshipOptionMeta {
  code: KinshipCode;
  label: string;
  group: 'Birinci dərəcəli ailə üzvləri' | 'Ata tərəfi' | 'Ana tərəfi' | 'Digər qohumluq əlaqələri';
  defaultGender: Gender;
  description: string;
  needsIntermediateRole?: 'father_uncle' | 'father_aunt' | 'mother_uncle' | 'mother_aunt' | 'child';
}

export const KINSHIP_OPTIONS: KinshipOptionMeta[] = [
  // Birinci dərəcəli
  {
    code: 'father',
    label: 'Ata',
    group: 'Birinci dərəcəli ailə üzvləri',
    defaultGender: 'male',
    description: 'Valideyn (bioloji, övladlığa götürən və ya ögey)'
  },
  {
    code: 'mother',
    label: 'Ana',
    group: 'Birinci dərəcəli ailə üzvləri',
    defaultGender: 'female',
    description: 'Valideyn (bioloji, övladlığa götürən və ya ögey)'
  },
  {
    code: 'spouse',
    label: 'Həyat yoldaşı',
    group: 'Birinci dərəcəli ailə üzvləri',
    defaultGender: 'female',
    description: 'Evlilik tərəfdaşı (valideynlikdən müstəqil saxlanılır)'
  },
  {
    code: 'son',
    label: 'Oğul',
    group: 'Birinci dərəcəli ailə üzvləri',
    defaultGender: 'male',
    description: 'Övlad (oğlan)'
  },
  {
    code: 'daughter',
    label: 'Qız',
    group: 'Birinci dərəcəli ailə üzvləri',
    defaultGender: 'female',
    description: 'Övlad (qız)'
  },
  {
    code: 'brother',
    label: 'Qardaş',
    group: 'Birinci dərəcəli ailə üzvləri',
    defaultGender: 'male',
    description: 'Ortaq valideynlər və ya birbaşa qardaşlıq əlaqəsi'
  },
  {
    code: 'sister',
    label: 'Bacı',
    group: 'Birinci dərəcəli ailə üzvləri',
    defaultGender: 'female',
    description: 'Ortaq valideynlər və ya birbaşa bacılıq əlaqəsi'
  },

  // Ata tərəfi
  {
    code: 'paternal_grandfather',
    label: 'Ata babası',
    group: 'Ata tərəfi',
    defaultGender: 'male',
    description: 'Atanın atası'
  },
  {
    code: 'paternal_grandmother',
    label: 'Ata nənəsi',
    group: 'Ata tərəfi',
    defaultGender: 'female',
    description: 'Atanın anası'
  },
  {
    code: 'emi',
    label: 'Əmi',
    group: 'Ata tərəfi',
    defaultGender: 'male',
    description: 'Atanın qardaşı'
  },
  {
    code: 'bibi',
    label: 'Bibi',
    group: 'Ata tərəfi',
    defaultGender: 'female',
    description: 'Atanın bacısı'
  },
  {
    code: 'emioglu',
    label: 'Əmioğlu',
    group: 'Ata tərəfi',
    defaultGender: 'male',
    description: 'Əminin oğlu (əmi uşağı)',
    needsIntermediateRole: 'father_uncle'
  },
  {
    code: 'emiqizi',
    label: 'Əmiqızı',
    group: 'Ata tərəfi',
    defaultGender: 'female',
    description: 'Əminin qızı (əmi uşağı)',
    needsIntermediateRole: 'father_uncle'
  },
  {
    code: 'bibioglu',
    label: 'Bibioğlu',
    group: 'Ata tərəfi',
    defaultGender: 'male',
    description: 'Bibinin oğlu (bibi uşağı)',
    needsIntermediateRole: 'father_aunt'
  },
  {
    code: 'bibiqizi',
    label: 'Bibiqızı',
    group: 'Ata tərəfi',
    defaultGender: 'female',
    description: 'Bibinin qızı (bibi uşağı)',
    needsIntermediateRole: 'father_aunt'
  },

  // Ana tərəfi
  {
    code: 'maternal_grandfather',
    label: 'Ana babası',
    group: 'Ana tərəfi',
    defaultGender: 'male',
    description: 'Ananın atası'
  },
  {
    code: 'maternal_grandmother',
    label: 'Ana nənəsi',
    group: 'Ana tərəfi',
    defaultGender: 'female',
    description: 'Ananın anası'
  },
  {
    code: 'dayi',
    label: 'Dayı',
    group: 'Ana tərəfi',
    defaultGender: 'male',
    description: 'Ananın qardaşı'
  },
  {
    code: 'xala',
    label: 'Xala',
    group: 'Ana tərəfi',
    defaultGender: 'female',
    description: 'Ananın bacısı'
  },
  {
    code: 'dayioglu',
    label: 'Dayıoğlu',
    group: 'Ana tərəfi',
    defaultGender: 'male',
    description: 'Dayının oğlu (dayı uşağı)',
    needsIntermediateRole: 'mother_uncle'
  },
  {
    code: 'dayiqizi',
    label: 'Dayıqızı',
    group: 'Ana tərəfi',
    defaultGender: 'female',
    description: 'Dayının qızı (dayı uşağı)',
    needsIntermediateRole: 'mother_uncle'
  },
  {
    code: 'xalaoglu',
    label: 'Xalaoğlu',
    group: 'Ana tərəfi',
    defaultGender: 'male',
    description: 'Xalanın oğlu (xala uşağı)',
    needsIntermediateRole: 'mother_aunt'
  },
  {
    code: 'xalaqizi',
    label: 'Xalaqızı',
    group: 'Ana tərəfi',
    defaultGender: 'female',
    description: 'Xalanın qızı (xala uşağı)',
    needsIntermediateRole: 'mother_aunt'
  },

  // Digər qohumlar
  {
    code: 'grandson',
    label: 'Nəvə (oğlan)',
    group: 'Digər qohumluq əlaqələri',
    defaultGender: 'male',
    description: 'Övladın oğlu',
    needsIntermediateRole: 'child'
  },
  {
    code: 'granddaughter',
    label: 'Nəvə (qız)',
    group: 'Digər qohumluq əlaqələri',
    defaultGender: 'female',
    description: 'Övladın qızı',
    needsIntermediateRole: 'child'
  },
  {
    code: 'distant_relative',
    label: 'Digər / Uzaq qohum',
    group: 'Digər qohumluq əlaqələri',
    defaultGender: 'male',
    description: 'Fərdi qohumluq adı və nəsil səviyyəsi ilə əlaqələndir'
  }
];

export interface GraphLookup {
  personMap: Map<string, Person>;
  parentsOf: (id: string) => { parent: Person; edge: Relationship }[];
  childrenOf: (id: string) => { child: Person; edge: Relationship }[];
  spousesOf: (id: string) => { spouse: Person; edge: Relationship }[];
  siblingsOf: (id: string) => Person[];
  customNeighborsOf: (id: string) => { neighbor: Person; label: string; genDelta: number; side?: 'paternal' | 'maternal'; edge: Relationship }[];
}

export function buildGraphLookup(people: Person[], relationships: Relationship[]): GraphLookup {
  const personMap = new Map<string, Person>(people.map((p) => [p.id, p]));

  const parentEdgesByChild = new Map<string, Relationship[]>();
  const childEdgesByParent = new Map<string, Relationship[]>();
  const spouseEdgesByPerson = new Map<string, Relationship[]>();
  const siblingEdgesByPerson = new Map<string, Relationship[]>();
  const customEdgesByPerson = new Map<string, Relationship[]>();

  const pushMap = (map: Map<string, Relationship[]>, key: string, edge: Relationship) => {
    const arr = map.get(key);
    if (arr) arr.push(edge);
    else map.set(key, [edge]);
  };

  for (const rel of relationships) {
    if (!personMap.has(rel.fromId) || !personMap.has(rel.toId)) continue;
    if (rel.type === 'parent-child') {
      pushMap(parentEdgesByChild, rel.toId, rel);
      pushMap(childEdgesByParent, rel.fromId, rel);
    } else if (rel.type === 'spouse') {
      pushMap(spouseEdgesByPerson, rel.fromId, rel);
      pushMap(spouseEdgesByPerson, rel.toId, rel);
    } else if (rel.type === 'sibling') {
      pushMap(siblingEdgesByPerson, rel.fromId, rel);
      pushMap(siblingEdgesByPerson, rel.toId, rel);
    } else if (rel.type === 'custom') {
      pushMap(customEdgesByPerson, rel.fromId, rel);
      pushMap(customEdgesByPerson, rel.toId, rel);
    }
  }

  const parentsOf = (id: string) => {
    const edges = parentEdgesByChild.get(id) || [];
    return edges
      .map((edge) => {
        const parent = personMap.get(edge.fromId);
        return parent ? { parent, edge } : null;
      })
      .filter((x): x is { parent: Person; edge: Relationship } => Boolean(x));
  };

  const childrenOf = (id: string) => {
    const edges = childEdgesByParent.get(id) || [];
    return edges
      .map((edge) => {
        const child = personMap.get(edge.toId);
        return child ? { child, edge } : null;
      })
      .filter((x): x is { child: Person; edge: Relationship } => Boolean(x));
  };

  const spousesOf = (id: string) => {
    const edges = spouseEdgesByPerson.get(id) || [];
    return edges
      .map((edge) => {
        const otherId = edge.fromId === id ? edge.toId : edge.fromId;
        const spouse = personMap.get(otherId);
        return spouse ? { spouse, edge } : null;
      })
      .filter((x): x is { spouse: Person; edge: Relationship } => Boolean(x));
  };

  const siblingsOf = (id: string) => {
    const sibIds = new Set<string>();
    // 1. Shared parents
    for (const { parent } of parentsOf(id)) {
      for (const { child } of childrenOf(parent.id)) {
        if (child.id !== id) sibIds.add(child.id);
      }
    }
    // 2. Direct sibling edges
    for (const edge of siblingEdgesByPerson.get(id) || []) {
      const otherId = edge.fromId === id ? edge.toId : edge.fromId;
      if (otherId !== id) sibIds.add(otherId);
    }
    return Array.from(sibIds)
      .map((sid) => personMap.get(sid))
      .filter((p): p is Person => Boolean(p));
  };

  const customNeighborsOf = (id: string) => {
    const edges = customEdgesByPerson.get(id) || [];
    return edges
      .map((edge) => {
        const isForward = edge.fromId === id;
        const otherId = isForward ? edge.toId : edge.fromId;
        const neighbor = personMap.get(otherId);
        if (!neighbor) return null;
        const label = isForward
          ? edge.customLabelFromTo || 'Uzaq qohum'
          : edge.customLabelToFrom || 'Qohum';
        const genDelta = isForward ? edge.generationOffset ?? 0 : -(edge.generationOffset ?? 0);
        return {
          neighbor,
          label,
          genDelta,
          side: edge.sideHint,
          edge
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  };

  return {
    personMap,
    parentsOf,
    childrenOf,
    spousesOf,
    siblingsOf,
    customNeighborsOf
  };
}

export function formatGenerationLabel(gen: number): string {
  if (gen === 0) return 'Mərkəz nəsil';
  if (gen === -1) return 'I əvvəlki nəsil (Valideynlər)';
  if (gen === -2) return 'II əvvəlki nəsil (Babalar və nənələr)';
  if (gen === -3) return 'III əvvəlki nəsil (Ulu əcdadlar)';
  if (gen < -3) return `${Math.abs(gen)} nəsil əvvəl (Ulu əcdadlar)`;
  if (gen === 1) return 'I sonrakı nəsil (Övladlar)';
  if (gen === 2) return 'II sonrakı nəsil (Nəvələr)';
  if (gen === 3) return 'III sonrakı nəsil (Nəticələr)';
  return `${gen} nəsil sonra (Gələcək nəsillər)`;
}

/**
 * Resolves exact Azerbaijani kinship terminology, generation hierarchy, and maternal/paternal side
 * for every person in the archive relative to `rootId`.
 */
export function resolveAllKinships(
  rootId: string | undefined,
  people: Person[],
  relationships: Relationship[]
): Map<string, ResolvedKinship> {
  const result = new Map<string, ResolvedKinship>();
  if (people.length === 0) return result;

  const effectiveRoot =
    (rootId && people.find((p) => p.id === rootId)) ||
    people.find((p) => p.isRoot) ||
    people[0];

  const g = buildGraphLookup(people, relationships);

  const assign = (
    personId: string,
    label: string,
    categoryGroup: string,
    side: LineageSide,
    generation: number,
    isPrimary: boolean,
    distance: number
  ) => {
    const existing = result.get(personId);
    // Keep closer / higher-priority kinship match if already assigned
    if (existing && existing.distance <= distance) return;
    result.set(personId, {
      personId,
      label,
      categoryGroup,
      side,
      generation,
      generationLabel: formatGenerationLabel(generation),
      isPrimary,
      distance
    });
  };

  // 0. Root user
  assign(effectiveRoot.id, 'Özü (Mərkəz)', 'Mərkəz profil', 'center', 0, true, 0);

  // 1. Direct parents
  const rootParents = g.parentsOf(effectiveRoot.id);
  const fathers: Person[] = [];
  const mothers: Person[] = [];

  for (const { parent, edge } of rootParents) {
    const subtypePrefix =
      edge.parentSubtype === 'adoptive'
        ? 'Övladlığa götürən '
        : edge.parentSubtype === 'step'
          ? 'Ögey '
          : '';
    if (parent.gender === 'female') {
      mothers.push(parent);
      assign(
        parent.id,
        subtypePrefix ? `${subtypePrefix}ana` : 'Ana',
        'Birinci dərəcəli',
        'maternal',
        -1,
        true,
        1
      );
    } else {
      fathers.push(parent);
      assign(
        parent.id,
        subtypePrefix ? `${subtypePrefix}ata` : 'Ata',
        'Birinci dərəcəli',
        'paternal',
        -1,
        true,
        1
      );
    }
  }

  // 2. Direct spouses
  for (const { spouse, edge } of g.spousesOf(effectiveRoot.id)) {
    const statusSuffix = edge.spouseStatus === 'divorced' ? ' (keçmiş)' : '';
    assign(spouse.id, `Həyat yoldaşı${statusSuffix}`, 'Birinci dərəcəli', 'center', 0, true, 1);

    // Spouse's parents (Qayınata / Qayınana)
    for (const { parent: inLaw } of g.parentsOf(spouse.id)) {
      assign(
        inLaw.id,
        inLaw.gender === 'female' ? 'Qayınana' : 'Qayınata',
        'Evlilik qohumları',
        'affinal',
        -1,
        false,
        2
      );
    }
    // Spouse's siblings
    for (const sibInLaw of g.siblingsOf(spouse.id)) {
      assign(
        sibInLaw.id,
        sibInLaw.gender === 'female' ? 'Baldız' : 'Qayın',
        'Evlilik qohumları',
        'affinal',
        0,
        false,
        2
      );
    }
  }

  // 3. Direct siblings & niblings
  for (const sib of g.siblingsOf(effectiveRoot.id)) {
    const isFemale = sib.gender === 'female';
    assign(sib.id, isFemale ? 'Bacı' : 'Qardaş', 'Birinci dərəcəli', 'center', 0, true, 1);

    for (const { spouse: sibSpouse } of g.spousesOf(sib.id)) {
      assign(
        sibSpouse.id,
        isFemale ? 'Yeznə' : 'Gəlin (qardaş xanımı)',
        'Birinci dərəcəli ailə çevrəsi',
        'center',
        0,
        false,
        2
      );
    }

    for (const { child: nibling } of g.childrenOf(sib.id)) {
      const nibLabel = isFemale
        ? nibling.gender === 'female'
          ? 'Bacıqızı'
          : 'Bacıoğlu'
        : nibling.gender === 'female'
          ? 'Qardaşqızı'
          : 'Qardaşoğlu';
      assign(nibling.id, nibLabel, 'Bacı-qardaş övladları', 'center', 1, false, 2);
    }
  }

  // 4. Descendants (Children, Grandchildren, Great-grandchildren...)
  const visitDescendants = (parentId: string, depth: number, firstBranchGender?: Gender) => {
    for (const { child } of g.childrenOf(parentId)) {
      const branchGender = depth === 1 ? child.gender : firstBranchGender;
      if (depth === 1) {
        assign(
          child.id,
          child.gender === 'female' ? 'Qız' : 'Oğul',
          'Birinci dərəcəli',
          'descendant',
          1,
          true,
          1
        );
        for (const { spouse: childSpouse } of g.spousesOf(child.id)) {
          assign(
            childSpouse.id,
            child.gender === 'female' ? 'Kürəkən' : 'Gəlin',
            'Gələcək nəsillər',
            'descendant',
            1,
            false,
            2
          );
        }
      } else if (depth === 2) {
        const subLabel =
          branchGender === 'female' ? 'Nəvə (qız övladından)' : 'Nəvə (oğul övladından)';
        assign(child.id, subLabel, 'Gələcək nəsillər', 'descendant', 2, true, 2);
        for (const { spouse: gcSpouse } of g.spousesOf(child.id)) {
          assign(gcSpouse.id, 'Nəvənin həyat yoldaşı', 'Gələcək nəsillər', 'descendant', 2, false, 3);
        }
      } else if (depth === 3) {
        assign(child.id, 'Nəticə', 'Gələcək nəsillər', 'descendant', 3, false, 3);
      } else {
        assign(child.id, 'Kötücə', 'Gələcək nəsillər', 'descendant', depth, false, depth);
      }
      if (depth < 8) {
        visitDescendants(child.id, depth + 1, branchGender);
      }
    }
  };
  visitDescendants(effectiveRoot.id, 1);

  // 5. Paternal branch (Ata tərəfi)
  for (const father of fathers) {
    // Grandparents
    for (const { parent: gp } of g.parentsOf(father.id)) {
      assign(
        gp.id,
        gp.gender === 'female' ? 'Ata nənəsi' : 'Ata babası',
        'Ata tərəfi',
        'paternal',
        -2,
        true,
        2
      );
      // Great-grandparents
      for (const { parent: ggp } of g.parentsOf(gp.id)) {
        assign(
          ggp.id,
          ggp.gender === 'female' ? 'Ulu nənə (Ata tərəfi)' : 'Ulu baba (Ata tərəfi)',
          'Ata tərəfi',
          'paternal',
          -3,
          false,
          3
        );
      }
    }

    // Əmi & Bibi
    for (const patSib of g.siblingsOf(father.id)) {
      const isBibi = patSib.gender === 'female';
      assign(patSib.id, isBibi ? 'Bibi' : 'Əmi', 'Ata tərəfi', 'paternal', -1, false, 2);

      for (const { spouse: psSpouse } of g.spousesOf(patSib.id)) {
        assign(
          psSpouse.id,
          isBibi ? 'Bibi həyat yoldaşı' : 'Əmi xanımı',
          'Ata tərəfi',
          'paternal',
          -1,
          false,
          3
        );
      }

      // Əmi uşaqları & Bibi uşaqları
      for (const { child: cousin } of g.childrenOf(patSib.id)) {
        const cLabel = isBibi
          ? cousin.gender === 'female'
            ? 'Bibiqızı'
            : 'Bibioğlu'
          : cousin.gender === 'female'
            ? 'Əmiqızı'
            : 'Əmioğlu';
        assign(cousin.id, cLabel, 'Ata tərəfi', 'paternal', 0, false, 3);

        for (const { child: cousinChild } of g.childrenOf(cousin.id)) {
          assign(
            cousinChild.id,
            isBibi ? 'Bibi nəvəsi' : 'Əmi nəvəsi',
            'Ata tərəfi',
            'paternal',
            1,
            false,
            4
          );
        }
      }
    }
  }

  // 6. Maternal branch (Ana tərəfi)
  for (const mother of mothers) {
    // Grandparents
    for (const { parent: gp } of g.parentsOf(mother.id)) {
      assign(
        gp.id,
        gp.gender === 'female' ? 'Ana nənəsi' : 'Ana babası',
        'Ana tərəfi',
        'maternal',
        -2,
        true,
        2
      );
      // Great-grandparents
      for (const { parent: ggp } of g.parentsOf(gp.id)) {
        assign(
          ggp.id,
          ggp.gender === 'female' ? 'Ulu nənə (Ana tərəfi)' : 'Ulu baba (Ana tərəfi)',
          'Ana tərəfi',
          'maternal',
          -3,
          false,
          3
        );
      }
    }

    // Dayı & Xala
    for (const matSib of g.siblingsOf(mother.id)) {
      const isXala = matSib.gender === 'female';
      assign(matSib.id, isXala ? 'Xala' : 'Dayı', 'Ana tərəfi', 'maternal', -1, false, 2);

      for (const { spouse: msSpouse } of g.spousesOf(matSib.id)) {
        assign(
          msSpouse.id,
          isXala ? 'Xala həyat yoldaşı' : 'Dayı xanımı',
          'Ana tərəfi',
          'maternal',
          -1,
          false,
          3
        );
      }

      // Dayı uşaqları & Xala uşaqları
      for (const { child: cousin } of g.childrenOf(matSib.id)) {
        const cLabel = isXala
          ? cousin.gender === 'female'
            ? 'Xalaqızı'
            : 'Xalaoğlu'
          : cousin.gender === 'female'
            ? 'Dayıqızı'
            : 'Dayıoğlu';
        assign(cousin.id, cLabel, 'Ana tərəfi', 'maternal', 0, false, 3);

        for (const { child: cousinChild } of g.childrenOf(cousin.id)) {
          assign(
            cousinChild.id,
            isXala ? 'Xala nəvəsi' : 'Dayı nəvəsi',
            'Ana tərəfi',
            'maternal',
            1,
            false,
            4
          );
        }
      }
    }
  }

  // 7. Custom direct links & general BFS propagation for arbitrarily deep or distant relatives
  const queue: string[] = Array.from(result.keys());
  while (queue.length > 0) {
    const currId = queue.shift()!;
    const curr = result.get(currId)!;

    // Custom neighbors
    for (const cn of g.customNeighborsOf(currId)) {
      if (!result.has(cn.neighbor.id)) {
        const side: LineageSide = cn.side || curr.side;
        const gen = curr.generation + cn.genDelta;
        assign(
          cn.neighbor.id,
          currId === effectiveRoot.id ? cn.label : `${cn.label}`,
          side === 'paternal' ? 'Ata tərəfi' : side === 'maternal' ? 'Ana tərəfi' : 'Geniş ailə çevrəsi',
          side,
          gen,
          false,
          curr.distance + 1
        );
        queue.push(cn.neighbor.id);
      }
    }

    // Unvisited parents (deep ancestors)
    for (const { parent } of g.parentsOf(currId)) {
      if (!result.has(parent.id)) {
        const side: LineageSide = curr.side === 'center'
          ? (parent.gender === 'female' ? 'maternal' : 'paternal')
          : curr.side;
        const gen = curr.generation - 1;
        const ancestorTitle =
          gen <= -3
            ? parent.gender === 'female'
              ? 'Ulu nənə'
              : 'Ulu baba'
            : parent.gender === 'female'
              ? 'Böyük nənə'
              : 'Böyük baba';
        assign(
          parent.id,
          ancestorTitle,
          side === 'paternal' ? 'Ata tərəfi' : side === 'maternal' ? 'Ana tərəfi' : 'Əcdadlar',
          side,
          gen,
          false,
          curr.distance + 1
        );
        queue.push(parent.id);
      }
    }

    // Unvisited children
    for (const { child } of g.childrenOf(currId)) {
      if (!result.has(child.id)) {
        const gen = curr.generation + 1;
        const childLabel =
          gen <= -1
            ? curr.side === 'maternal'
              ? 'Ana qohumu'
              : 'Ata qohumu'
            : gen === 0
              ? 'Qohum uşağı'
              : 'Qohum övladı';
        assign(
          child.id,
          childLabel,
          curr.side === 'paternal' ? 'Ata tərəfi' : curr.side === 'maternal' ? 'Ana tərəfi' : 'Geniş ailə çevrəsi',
          curr.side,
          gen,
          false,
          curr.distance + 1
        );
        queue.push(child.id);
      }
    }

    // Unvisited siblings
    for (const sib of g.siblingsOf(currId)) {
      if (!result.has(sib.id)) {
        const sibLabel =
          curr.generation === -2
            ? curr.side === 'maternal'
              ? sib.gender === 'female'
                ? 'Böyük xala'
                : 'Böyük dayı'
              : sib.gender === 'female'
                ? 'Böyük bibi'
                : 'Böyük əmi'
            : curr.generation <= -3
              ? 'Ulu əcdad qohumu'
              : 'Qohum';
        assign(
          sib.id,
          sibLabel,
          curr.side === 'paternal' ? 'Ata tərəfi' : curr.side === 'maternal' ? 'Ana tərəfi' : 'Geniş ailə çevrəsi',
          curr.side,
          curr.generation,
          false,
          curr.distance + 1
        );
        queue.push(sib.id);
      }
    }

    // Unvisited spouses
    for (const { spouse } of g.spousesOf(currId)) {
      if (!result.has(spouse.id)) {
        const conciseSpouseLabel =
          curr.label.length > 14
            ? spouse.gender === 'female'
              ? 'Qohum xanımı'
              : 'Qohum həyat yoldaşı'
            : `${curr.label} ${spouse.gender === 'female' ? 'xanımı' : 'həyat yoldaşı'}`;
        assign(
          spouse.id,
          conciseSpouseLabel,
          curr.side === 'paternal' ? 'Ata tərəfi' : curr.side === 'maternal' ? 'Ana tərəfi' : 'Evlilik qohumları',
          curr.side,
          curr.generation,
          false,
          curr.distance + 1
        );
        queue.push(spouse.id);
      }
    }
  }

  // 8. Disconnected profiles (if an edge was deleted manually)
  for (const p of people) {
    if (!result.has(p.id)) {
      assign(p.id, 'Əlaqələndirilməmiş profil', 'Digər profillər', 'affinal', 0, false, 99);
    }
  }

  return result;
}

export interface ConnectRelativeParams {
  anchorPersonId: string;
  targetPersonId: string;
  kinshipCode: KinshipCode;
  parentSubtype?: ParentSubtype;
  spouseStatus?: SpouseStatus;
  spouseChildrenMode?: 'biological' | 'step' | 'none';
  marriageDate?: string;
  alsoLinkCoParentId?: string;
  selectedIntermediateId?: string;
  customLabel?: string;
  customSide?: 'paternal' | 'maternal';
  customGenerationOffset?: number;
}

const isBiologicalEdge = (edge: Relationship): boolean =>
  !edge.parentSubtype || edge.parentSubtype === 'biological';

async function removeDirectSiblingEdge(personA: string, personB: string): Promise<void> {
  const toDelete = await db.relationships
    .filter(
      (r) =>
        r.type === 'sibling' &&
        ((r.fromId === personA && r.toId === personB) ||
          (r.fromId === personB && r.toId === personA))
    )
    .primaryKeys();
  if (toDelete.length > 0) {
    await db.relationships.bulkDelete(toDelete);
  }
}

async function ensureRelationship(rel: Omit<Relationship, 'id' | 'createdAt'>): Promise<void> {
  if (rel.fromId === rel.toId) return;
  const existing = await db.relationships
    .filter((r) => {
      if (r.type !== rel.type) return false;
      if (rel.type === 'parent-child') {
        return r.fromId === rel.fromId && r.toId === rel.toId;
      }
      return (
        (r.fromId === rel.fromId && r.toId === rel.toId) ||
        (r.fromId === rel.toId && r.toId === rel.fromId)
      );
    })
    .first();

  if (existing) {
    // Update subtype if upgrading
    if (rel.type === 'parent-child' && rel.parentSubtype && existing.parentSubtype !== rel.parentSubtype) {
      await db.relationships.update(existing.id, { parentSubtype: rel.parentSubtype });
    }
    return;
  }

  await db.relationships.add({
    ...rel,
    id: generateId('rel'),
    createdAt: new Date().toISOString()
  });
}

/**
 * Connects `targetPersonId` to `anchorPersonId` using bidirectional, non-duplicating graph rules.
 * Shared couple-to-child union connections apply strictly to biological parents ('biological').
 */
export async function connectRelativeInGraph(params: ConnectRelativeParams): Promise<void> {
  const {
    anchorPersonId,
    targetPersonId,
    kinshipCode,
    parentSubtype = 'biological',
    spouseStatus = 'married',
    spouseChildrenMode = 'biological',
    marriageDate,
    alsoLinkCoParentId,
    selectedIntermediateId,
    customLabel,
    customSide,
    customGenerationOffset
  } = params;

  const people = await db.people.toArray();
  const relationships = await db.relationships.toArray();
  const g = buildGraphLookup(people, relationships);
  const anchor = g.personMap.get(anchorPersonId);
  const target = g.personMap.get(targetPersonId);
  if (!anchor || !target || anchorPersonId === targetPersonId) return;

  const anchorParents = g.parentsOf(anchorPersonId);
  const anchorBioFather = anchorParents.find(
    (x) => isBiologicalEdge(x.edge) && x.parent.gender !== 'female'
  )?.parent;
  const anchorBioMother = anchorParents.find(
    (x) => isBiologicalEdge(x.edge) && x.parent.gender === 'female'
  )?.parent;

  switch (kinshipCode) {
    case 'father':
    case 'mother': {
      await ensureRelationship({
        type: 'parent-child',
        fromId: targetPersonId,
        toId: anchorPersonId,
        parentSubtype
      });

      // Strictly for biological parent: share across biological siblings, pair with co-parent, and upgrade custom grandparents/uncles
      if (parentSubtype === 'biological') {
        const directSibs = g.siblingsOf(anchorPersonId);
        for (const sib of directSibs) {
          const sibParents = g.parentsOf(sib.id);
          const alreadyHasSameGenderBioParent = sibParents.some(
            (sp) =>
              isBiologicalEdge(sp.edge) &&
              ((kinshipCode === 'mother' && sp.parent.gender === 'female') ||
                (kinshipCode === 'father' && sp.parent.gender !== 'female'))
          );
          if (!alreadyHasSameGenderBioParent) {
            await ensureRelationship({
              type: 'parent-child',
              fromId: targetPersonId,
              toId: sib.id,
              parentSubtype: 'biological'
            });
            await removeDirectSiblingEdge(anchorPersonId, sib.id);
          }
        }

        // Link with biological co-parent as spouse (and share biological children if needed)
        if (alsoLinkCoParentId) {
          const coParentEdge = anchorParents.find((ap) => ap.parent.id === alsoLinkCoParentId)?.edge;
          if (!coParentEdge || isBiologicalEdge(coParentEdge)) {
            await ensureRelationship({
              type: 'spouse',
              fromId: targetPersonId,
              toId: alsoLinkCoParentId,
              spouseStatus: 'married'
            });
            // Also share targetPersonId with coParent's other biological children lacking a biological parent of target's gender
            for (const { child: coChild, edge: coEdge } of g.childrenOf(alsoLinkCoParentId)) {
              if (!isBiologicalEdge(coEdge)) continue;
              const cp = g.parentsOf(coChild.id).filter((x) => isBiologicalEdge(x.edge));
              const hasSameGender = cp.some((x) => x.parent.gender === target.gender);
              if (cp.length < 2 && !hasSameGender) {
                await ensureRelationship({
                  type: 'parent-child',
                  fromId: targetPersonId,
                  toId: coChild.id,
                  parentSubtype: 'biological'
                });
              }
            }
          }
        } else {
          // If targetPersonId ALREADY has 1 married spouse and anchor lacks the other biological parent, link spouse as biological co-parent
          const targetMarriedSpouses = g
            .spousesOf(targetPersonId)
            .filter((s) => s.edge.spouseStatus !== 'divorced');
          const anchorBioParentsNow = anchorParents.filter((ap) => isBiologicalEdge(ap.edge));
          if (targetMarriedSpouses.length === 1 && anchorBioParentsNow.length === 0) {
            const sp = targetMarriedSpouses[0].spouse;
            if (sp.gender !== target.gender) {
              await ensureRelationship({
                type: 'parent-child',
                fromId: sp.id,
                toId: anchorPersonId,
                parentSubtype: 'biological'
              });
            }
          }
        }

        // Upgrade any temporary custom grandparent / aunt / uncle edges previously attached directly to anchor
        const expectedSide = kinshipCode === 'father' ? 'paternal' : 'maternal';
        for (const cn of g.customNeighborsOf(anchorPersonId)) {
          if (cn.side !== expectedSide) continue;
          if (cn.genDelta === -2) {
            await ensureRelationship({
              type: 'parent-child',
              fromId: cn.neighbor.id,
              toId: targetPersonId,
              parentSubtype: 'biological'
            });
            await db.relationships.delete(cn.edge.id);
          } else if (cn.genDelta === -1) {
            await ensureRelationship({
              type: 'sibling',
              fromId: targetPersonId,
              toId: cn.neighbor.id
            });
            await db.relationships.delete(cn.edge.id);
          }
        }
      }
      break;
    }

    case 'son':
    case 'daughter': {
      await ensureRelationship({
        type: 'parent-child',
        fromId: anchorPersonId,
        toId: targetPersonId,
        parentSubtype
      });
      // Co-parent automatic link applies ONLY for biological parenthood
      if (parentSubtype === 'biological' && alsoLinkCoParentId) {
        await ensureRelationship({
          type: 'parent-child',
          fromId: alsoLinkCoParentId,
          toId: targetPersonId,
          parentSubtype: 'biological'
        });
      }
      break;
    }

    case 'spouse': {
      await ensureRelationship({
        type: 'spouse',
        fromId: anchorPersonId,
        toId: targetPersonId,
        spouseStatus,
        marriageDate
      });

      // If anchor (e.g. Ata) already has biological children lacking a 2nd biological parent,
      // connect the newly added biological spouse (e.g. Ana) to those children automatically!
      if (spouseChildrenMode === 'biological') {
        for (const { child, edge } of g.childrenOf(anchorPersonId)) {
          if (!isBiologicalEdge(edge)) continue;
          const childBioParents = g
            .parentsOf(child.id)
            .filter((p) => isBiologicalEdge(p.edge));
          const alreadyHasSameGenderBioParent = childBioParents.some(
            (p) => p.parent.gender === target.gender
          );
          if (childBioParents.length < 2 && !alreadyHasSameGenderBioParent) {
            await ensureRelationship({
              type: 'parent-child',
              fromId: targetPersonId,
              toId: child.id,
              parentSubtype: 'biological'
            });
          }
        }

        // Symmetrically if linking an existing target who already had biological children lacking a 2nd bio parent
        for (const { child, edge } of g.childrenOf(targetPersonId)) {
          if (!isBiologicalEdge(edge)) continue;
          const childBioParents = g
            .parentsOf(child.id)
            .filter((p) => isBiologicalEdge(p.edge));
          const alreadyHasSameGenderBioParent = childBioParents.some(
            (p) => p.parent.gender === anchor.gender
          );
          if (childBioParents.length < 2 && !alreadyHasSameGenderBioParent) {
            await ensureRelationship({
              type: 'parent-child',
              fromId: anchorPersonId,
              toId: child.id,
              parentSubtype: 'biological'
            });
          }
        }
      } else if (spouseChildrenMode === 'step') {
        for (const { child, edge } of g.childrenOf(anchorPersonId)) {
          if (!isBiologicalEdge(edge)) continue;
          await ensureRelationship({
            type: 'parent-child',
            fromId: targetPersonId,
            toId: child.id,
            parentSubtype: 'step'
          });
        }
      }
      break;
    }

    case 'brother':
    case 'sister': {
      // Share strictly biological parents
      const bioParents = anchorParents.filter((p) => isBiologicalEdge(p.edge));
      if (bioParents.length > 0) {
        for (const bp of bioParents) {
          await ensureRelationship({
            type: 'parent-child',
            fromId: bp.parent.id,
            toId: targetPersonId,
            parentSubtype: 'biological'
          });
        }
        await removeDirectSiblingEdge(anchorPersonId, targetPersonId);
      } else {
        await ensureRelationship({
          type: 'sibling',
          fromId: anchorPersonId,
          toId: targetPersonId
        });
      }
      break;
    }

    case 'paternal_grandfather':
    case 'paternal_grandmother': {
      if (anchorBioFather) {
        await ensureRelationship({
          type: 'parent-child',
          fromId: targetPersonId,
          toId: anchorBioFather.id,
          parentSubtype: 'biological'
        });
        for (const fSib of g.siblingsOf(anchorBioFather.id)) {
          await ensureRelationship({
            type: 'parent-child',
            fromId: targetPersonId,
            toId: fSib.id,
            parentSubtype: 'biological'
          });
          await removeDirectSiblingEdge(anchorBioFather.id, fSib.id);
        }
        const fBioParents = g
          .parentsOf(anchorBioFather.id)
          .filter((fp) => isBiologicalEdge(fp.edge));
        const otherGp = fBioParents.find((fp) => fp.parent.id !== targetPersonId)?.parent;
        if (otherGp && otherGp.gender !== target.gender) {
          await ensureRelationship({
            type: 'spouse',
            fromId: targetPersonId,
            toId: otherGp.id,
            spouseStatus: 'married'
          });
        }
      } else {
        await ensureRelationship({
          type: 'custom',
          fromId: anchorPersonId,
          toId: targetPersonId,
          customLabelFromTo: kinshipCode === 'paternal_grandfather' ? 'Ata babası' : 'Ata nənəsi',
          customLabelToFrom: 'Nəvə',
          sideHint: 'paternal',
          generationOffset: -2
        });
      }
      break;
    }

    case 'maternal_grandfather':
    case 'maternal_grandmother': {
      if (anchorBioMother) {
        await ensureRelationship({
          type: 'parent-child',
          fromId: targetPersonId,
          toId: anchorBioMother.id,
          parentSubtype: 'biological'
        });
        for (const mSib of g.siblingsOf(anchorBioMother.id)) {
          await ensureRelationship({
            type: 'parent-child',
            fromId: targetPersonId,
            toId: mSib.id,
            parentSubtype: 'biological'
          });
          await removeDirectSiblingEdge(anchorBioMother.id, mSib.id);
        }
        const mBioParents = g
          .parentsOf(anchorBioMother.id)
          .filter((mp) => isBiologicalEdge(mp.edge));
        const otherGp = mBioParents.find((mp) => mp.parent.id !== targetPersonId)?.parent;
        if (otherGp && otherGp.gender !== target.gender) {
          await ensureRelationship({
            type: 'spouse',
            fromId: targetPersonId,
            toId: otherGp.id,
            spouseStatus: 'married'
          });
        }
      } else {
        await ensureRelationship({
          type: 'custom',
          fromId: anchorPersonId,
          toId: targetPersonId,
          customLabelFromTo: kinshipCode === 'maternal_grandfather' ? 'Ana babası' : 'Ana nənəsi',
          customLabelToFrom: 'Nəvə',
          sideHint: 'maternal',
          generationOffset: -2
        });
      }
      break;
    }

    case 'emi':
    case 'bibi': {
      if (anchorBioFather) {
        const fBioParents = g
          .parentsOf(anchorBioFather.id)
          .filter((fp) => isBiologicalEdge(fp.edge));
        if (fBioParents.length > 0) {
          for (const fp of fBioParents) {
            await ensureRelationship({
              type: 'parent-child',
              fromId: fp.parent.id,
              toId: targetPersonId,
              parentSubtype: 'biological'
            });
          }
        } else {
          await ensureRelationship({
            type: 'sibling',
            fromId: anchorBioFather.id,
            toId: targetPersonId
          });
        }
      } else {
        await ensureRelationship({
          type: 'custom',
          fromId: anchorPersonId,
          toId: targetPersonId,
          customLabelFromTo: kinshipCode === 'emi' ? 'Əmi' : 'Bibi',
          customLabelToFrom: anchor.gender === 'female' ? 'Qardaşqızı' : 'Qardaşoğlu',
          sideHint: 'paternal',
          generationOffset: -1
        });
      }
      break;
    }

    case 'dayi':
    case 'xala': {
      if (anchorBioMother) {
        const mBioParents = g
          .parentsOf(anchorBioMother.id)
          .filter((mp) => isBiologicalEdge(mp.edge));
        if (mBioParents.length > 0) {
          for (const mp of mBioParents) {
            await ensureRelationship({
              type: 'parent-child',
              fromId: mp.parent.id,
              toId: targetPersonId,
              parentSubtype: 'biological'
            });
          }
        } else {
          await ensureRelationship({
            type: 'sibling',
            fromId: anchorBioMother.id,
            toId: targetPersonId
          });
        }
      } else {
        await ensureRelationship({
          type: 'custom',
          fromId: anchorPersonId,
          toId: targetPersonId,
          customLabelFromTo: kinshipCode === 'dayi' ? 'Dayı' : 'Xala',
          customLabelToFrom: anchor.gender === 'female' ? 'Bacıqızı' : 'Bacıoğlu',
          sideHint: 'maternal',
          generationOffset: -1
        });
      }
      break;
    }

    case 'emioglu':
    case 'emiqizi':
    case 'bibioglu':
    case 'bibiqizi':
    case 'dayioglu':
    case 'dayiqizi':
    case 'xalaoglu':
    case 'xalaqizi': {
      const labelMap: Record<string, { label: string; side: 'paternal' | 'maternal' }> = {
        emioglu: { label: 'Əmioğlu', side: 'paternal' },
        emiqizi: { label: 'Əmiqızı', side: 'paternal' },
        bibioglu: { label: 'Bibioğlu', side: 'paternal' },
        bibiqizi: { label: 'Bibiqızı', side: 'paternal' },
        dayioglu: { label: 'Dayıoğlu', side: 'maternal' },
        dayiqizi: { label: 'Dayıqızı', side: 'maternal' },
        xalaoglu: { label: 'Xalaoğlu', side: 'maternal' },
        xalaqizi: { label: 'Xalaqızı', side: 'maternal' }
      };
      const meta = labelMap[kinshipCode];

      if (selectedIntermediateId && g.personMap.has(selectedIntermediateId)) {
        await ensureRelationship({
          type: 'parent-child',
          fromId: selectedIntermediateId,
          toId: targetPersonId,
          parentSubtype: 'biological'
        });
        const interSpouses = g.spousesOf(selectedIntermediateId);
        if (interSpouses.length === 1) {
          await ensureRelationship({
            type: 'parent-child',
            fromId: interSpouses[0].spouse.id,
            toId: targetPersonId,
            parentSubtype: 'biological'
          });
        }
      } else {
        await ensureRelationship({
          type: 'custom',
          fromId: anchorPersonId,
          toId: targetPersonId,
          customLabelFromTo: meta.label,
          customLabelToFrom: 'Əmi/Dayı/Xala/Bibi uşağı',
          sideHint: meta.side,
          generationOffset: 0
        });
      }
      break;
    }

    case 'grandson':
    case 'granddaughter': {
      if (selectedIntermediateId && g.personMap.has(selectedIntermediateId)) {
        await ensureRelationship({
          type: 'parent-child',
          fromId: selectedIntermediateId,
          toId: targetPersonId,
          parentSubtype: 'biological'
        });
        const childSpouses = g.spousesOf(selectedIntermediateId);
        if (childSpouses.length === 1) {
          await ensureRelationship({
            type: 'parent-child',
            fromId: childSpouses[0].spouse.id,
            toId: targetPersonId,
            parentSubtype: 'biological'
          });
        }
      } else {
        await ensureRelationship({
          type: 'custom',
          fromId: anchorPersonId,
          toId: targetPersonId,
          customLabelFromTo: kinshipCode === 'granddaughter' ? 'Nəvə (qız)' : 'Nəvə (oğlan)',
          customLabelToFrom: anchor.gender === 'female' ? 'Nənə' : 'Baba',
          generationOffset: 2
        });
      }
      break;
    }

    case 'distant_relative':
    default: {
      await ensureRelationship({
        type: 'custom',
        fromId: anchorPersonId,
        toId: targetPersonId,
        customLabelFromTo: customLabel?.trim() || 'Uzaq qohum',
        customLabelToFrom: 'Qohum',
        sideHint: customSide,
        generationOffset: customGenerationOffset ?? 0
      });
      break;
    }
  }
}
