import { createEmptyLifeStory, db, generateId } from './database';
import type { FamilyHistoryDoc, Gender, MediaItem, Person } from '../types/family';

/**
 * Does NOT seed any default pre-made family.
 * If an untouched legacy 15-person demo seed is detected from an older build, clears it
 * while preserving 100% of real user-created family members.
 */
export async function prepareInitialDatabaseState(): Promise<void> {
  const meta = await db.appMeta.get('initialized');
  if (meta?.value === 'true') {
    const legacySeedMarker = await db.people.get('person_pat_gf');
    const count = await db.people.count();
    if (legacySeedMarker && count === 15) {
      await db.transaction(
        'rw',
        [db.people, db.relationships, db.media, db.timelineEvents, db.letters, db.familyHistory, db.appMeta],
        async () => {
          await db.people.clear();
          await db.relationships.clear();
          await db.media.clear();
          await db.timelineEvents.clear();
          await db.letters.clear();
          await db.familyHistory.clear();
          await db.appMeta.put({ key: 'initialized', value: 'self_first' });
        }
      );
    }
  }

  const reconciled = await db.appMeta.get('bio_reconciled_v1');
  if (!reconciled) {
    const [people, rels] = await Promise.all([db.people.toArray(), db.relationships.toArray()]);
    const personMap = new Map(people.map((p) => [p.id, p]));
    const parentsByChild = new Map<string, typeof rels>();
    const spousesByPerson = new Map<string, typeof rels>();

    for (const r of rels) {
      if (r.type === 'parent-child') {
        const arr = parentsByChild.get(r.toId) || [];
        arr.push(r);
        parentsByChild.set(r.toId, arr);
      } else if (r.type === 'spouse' && r.spouseStatus !== 'divorced') {
        const a1 = spousesByPerson.get(r.fromId) || [];
        a1.push(r);
        spousesByPerson.set(r.fromId, a1);
        const a2 = spousesByPerson.get(r.toId) || [];
        a2.push(r);
        spousesByPerson.set(r.toId, a2);
      }
    }

    const now = new Date().toISOString();
    for (const [childId, cParents] of parentsByChild.entries()) {
      if (cParents.length !== 1) continue;
      const singleRel = cParents[0];
      if (singleRel.parentSubtype && singleRel.parentSubtype !== 'biological') continue;
      const parent = personMap.get(singleRel.fromId);
      const marriedEdges = parent ? spousesByPerson.get(parent.id) || [] : [];
      if (parent && marriedEdges.length === 1) {
        const spEdge = marriedEdges[0];
        const spouseId = spEdge.fromId === parent.id ? spEdge.toId : spEdge.fromId;
        const spouse = personMap.get(spouseId);
        if (spouse && spouse.gender !== parent.gender && spouse.id !== childId) {
          await db.relationships.add({
            id: generateId('rel'),
            type: 'parent-child',
            fromId: spouse.id,
            toId: childId,
            parentSubtype: 'biological',
            createdAt: now
          });
        }
      }
    }
    await db.appMeta.put({ key: 'bio_reconciled_v1', value: 'done' });
  }
}

/**
 * Resets the database (or initializes an empty database) with the user's own profile in the center.
 */
export async function resetAndStartFreshArchive(input: {
  firstName: string;
  lastName: string;
  patronymic?: string;
  gender: Gender;
  birthDate?: string;
  birthPlace?: string;
  residence?: string;
  shortBio?: string;
  portraitFile?: File | null;
}): Promise<string> {
  const now = new Date().toISOString();
  const rootId = generateId('person');
  let portraitMediaId: string | undefined;
  let mediaToSave: MediaItem | undefined;

  if (input.portraitFile) {
    portraitMediaId = generateId('media');
    mediaToSave = {
      id: portraitMediaId,
      personId: rootId,
      type: 'portrait',
      title: 'Profil şəkli',
      mimeType: input.portraitFile.type || 'image/jpeg',
      fileName: input.portraitFile.name,
      size: input.portraitFile.size,
      blob: input.portraitFile,
      createdAt: now
    };
  }

  const rootPerson: Person = {
    id: rootId,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    patronymic: input.patronymic?.trim() || undefined,
    gender: input.gender,
    birthDate: input.birthDate || undefined,
    birthPlace: input.birthPlace?.trim() || undefined,
    residence: input.residence?.trim() || undefined,
    isDeceased: false,
    isRoot: true,
    shortBio: input.shortBio?.trim() || 'Ailə xəritəsinin mərkəz profili.',
    lifeStory: createEmptyLifeStory(),
    portraitMediaId,
    createdAt: now,
    updatedAt: now
  };

  const freshHistory: FamilyHistoryDoc = {
    id: 'main',
    familyName: `${input.lastName.trim()} Nəsil Salnaməsi`,
    subtitle: 'Nəsillər boyu yaşayan rəqəmsal ailə yaddaşı',
    motto: 'Hər insan öz həyat hekayəsi ilə xatırlanır.',
    oldestAncestorSummary: '',
    firstGenerationSummary: '',
    settlements: input.birthPlace?.trim() ? [input.birthPlace.trim()] : [],
    migrations: [],
    chapters: [],
    updatedAt: now
  };

  await db.transaction(
    'rw',
    [db.people, db.relationships, db.media, db.timelineEvents, db.letters, db.familyHistory, db.appMeta],
    async () => {
      await db.people.clear();
      await db.relationships.clear();
      await db.media.clear();
      await db.timelineEvents.clear();
      await db.letters.clear();
      await db.familyHistory.clear();

      await db.people.add(rootPerson);
      if (mediaToSave) {
        await db.media.add(mediaToSave);
      }
      if (input.birthDate && /^\d{4}/.test(input.birthDate)) {
        const yr = parseInt(input.birthDate.slice(0, 4), 10);
        if (!Number.isNaN(yr)) {
          await db.timelineEvents.add({
            id: generateId('tl'),
            personId: rootId,
            year: yr,
            fullDate: input.birthDate,
            title: 'Doğum',
            description: input.birthPlace?.trim()
              ? `${input.birthPlace.trim()} şəhərində/kəndində dünyaya gəlmişdir.`
              : 'Dünyaya gəlmişdir.',
            category: 'birth',
            createdAt: now
          });
        }
      }
      await db.familyHistory.put(freshHistory);
      await db.appMeta.put({ key: 'initialized', value: 'fresh' });
    }
  );

  return rootId;
}
