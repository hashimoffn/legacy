import Dexie, { type Table } from 'dexie';
import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type {
  FamilyHistoryDoc,
  FutureLetter,
  LifeStoryChapters,
  MediaItem,
  Person,
  Relationship,
  TimelineEvent
} from '../types/family';

export class FamilyLegacyDB extends Dexie {
  people!: Table<Person, string>;
  relationships!: Table<Relationship, string>;
  media!: Table<MediaItem, string>;
  timelineEvents!: Table<TimelineEvent, string>;
  letters!: Table<FutureLetter, string>;
  familyHistory!: Table<FamilyHistoryDoc, string>;
  appMeta!: Table<{ key: string; value: string }, string>;

  constructor() {
    super('FamilyLegacyArchiveDB');
    this.version(1).stores({
      people: 'id, firstName, lastName, birthDate, isRoot, createdAt',
      relationships: 'id, type, fromId, toId, [fromId+toId]',
      media: 'id, personId, type, album, createdAt',
      timelineEvents: 'id, personId, year, category, createdAt',
      letters: 'id, authorPersonId, recipientPersonId, createdAt',
      familyHistory: 'id',
      appMeta: 'key'
    });
  }
}

export let db = new FamilyLegacyDB();

export function activateFallbackIndexedDB(
  fallbackIdb: IDBFactory,
  fallbackKeyRange: typeof IDBKeyRange
): void {
  Dexie.dependencies.indexedDB = fallbackIdb;
  Dexie.dependencies.IDBKeyRange = fallbackKeyRange;
  db = new FamilyLegacyDB();
}

export function createEmptyLifeStory(): LifeStoryChapters {
  return {
    childhood: '',
    education: '',
    career: '',
    familyLife: '',
    milestoneEvents: '',
    achievements: '',
    reflections: '',
    hobbies: ''
  };
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Safely deletes a single person's profile and ONLY their direct incident edges & personal media,
 * NEVER deleting other connected family members' profiles.
 */
export async function deletePersonSafely(personId: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.people, db.relationships, db.media, db.timelineEvents, db.letters],
    async () => {
      const target = await db.people.get(personId);
      if (!target) return;

      // Remove incident relationship edges only
      const fromEdges = await db.relationships.where('fromId').equals(personId).primaryKeys();
      const toEdges = await db.relationships.where('toId').equals(personId).primaryKeys();
      const allEdgeIds = Array.from(new Set([...fromEdges, ...toEdges]));
      if (allEdgeIds.length > 0) {
        await db.relationships.bulkDelete(allEdgeIds);
      }

      // Remove personal media items and timeline events belonging strictly to this profile
      await db.media.where('personId').equals(personId).delete();
      await db.timelineEvents.where('personId').equals(personId).delete();
      await db.letters.where('authorPersonId').equals(personId).delete();

      // Unset recipient reference on letters addressed to this person without deleting the letter
      const addressedLetters = await db.letters.where('recipientPersonId').equals(personId).toArray();
      for (const letter of addressedLetters) {
        await db.letters.update(letter.id, { recipientPersonId: undefined });
      }

      await db.people.delete(personId);

      // If this person was marked root, assign root to another remaining family member
      if (target.isRoot) {
        const remaining = await db.people.toArray();
        if (remaining.length > 0) {
          await db.people.update(remaining[0].id, { isRoot: true });
        }
      }
    }
  );
}

export async function setRootPerson(personId: string): Promise<void> {
  await db.transaction('rw', db.people, async () => {
    const currentRoots = await db.people.filter((p) => Boolean(p.isRoot)).toArray();
    for (const r of currentRoots) {
      if (r.id !== personId) {
        await db.people.update(r.id, { isRoot: false });
      }
    }
    await db.people.update(personId, { isRoot: true, updatedAt: new Date().toISOString() });
  });
}

export async function savePortraitBlob(personId: string, file: File | Blob, fileName = 'portrait.jpg'): Promise<string> {
  const mediaId = generateId('media');
  const now = new Date().toISOString();
  const item: MediaItem = {
    id: mediaId,
    personId,
    type: 'portrait',
    title: 'Profil şəkli',
    mimeType: file.type || 'image/jpeg',
    fileName,
    size: file.size,
    blob: file,
    createdAt: now
  };

  await db.transaction('rw', [db.media, db.people], async () => {
    const person = await db.people.get(personId);
    if (person?.portraitMediaId) {
      await db.media.delete(person.portraitMediaId);
    }
    await db.media.add(item);
    await db.people.update(personId, {
      portraitMediaId: mediaId,
      updatedAt: now
    });
  });

  return mediaId;
}

/**
 * Converts a MediaItem Blob into a safe browser URL (using data: URI for SVG so file:// protocol never blocks it).
 */
async function blobToSafeUrl(item: MediaItem): Promise<{ url: string; revoke: boolean }> {
  if (item.mimeType === 'image/svg+xml' || item.fileName.endsWith('.svg')) {
    const svgText = await item.blob.text();
    return {
      url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`,
      revoke: false
    };
  }
  return {
    url: URL.createObjectURL(item.blob),
    revoke: true
  };
}

/**
 * React hook that turns a Dexie MediaItem Blob into a safe URL and revokes Object URLs on cleanup.
 */
export function useMediaUrl(mediaId?: string): string | null {
  const mediaItem = useLiveQuery(
    async () => (mediaId ? await db.media.get(mediaId) : undefined),
    [mediaId]
  );
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let toRevoke: string | null = null;

    if (!mediaItem?.blob) {
      setObjectUrl(null);
      return;
    }

    blobToSafeUrl(mediaItem).then(({ url, revoke }) => {
      if (cancelled) {
        if (revoke) URL.revokeObjectURL(url);
        return;
      }
      if (revoke) toRevoke = url;
      setObjectUrl(url);
    });

    return () => {
      cancelled = true;
      if (toRevoke) URL.revokeObjectURL(toRevoke);
    };
  }, [mediaItem]);

  return objectUrl;
}

/**
 * Batch hook returning a map of mediaId -> safe URL for fast rendering on the Family Map & People grid.
 */
export function usePortraitUrlMap(mediaIds: (string | undefined)[]): Record<string, string> {
  const key = mediaIds.filter(Boolean).sort().join('|');
  const items = useLiveQuery(async () => {
    const validIds = Array.from(new Set(mediaIds.filter((x): x is string => Boolean(x))));
    if (validIds.length === 0) return [];
    const fetched = await db.media.bulkGet(validIds);
    return fetched.filter((m): m is MediaItem => Boolean(m));
  }, [key]);

  const [urlMap, setUrlMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    const revocableUrls: string[] = [];

    if (!items || items.length === 0) {
      setUrlMap({});
      return;
    }

    Promise.all(
      items.map(async (item) => {
        if (!item.blob) return null;
        const res = await blobToSafeUrl(item);
        return { id: item.id, ...res };
      })
    ).then((resolved) => {
      if (cancelled) {
        resolved.forEach((r) => {
          if (r?.revoke) URL.revokeObjectURL(r.url);
        });
        return;
      }
      const nextMap: Record<string, string> = {};
      for (const r of resolved) {
        if (!r) continue;
        nextMap[r.id] = r.url;
        if (r.revoke) revocableUrls.push(r.url);
      }
      setUrlMap(nextMap);
    });

    return () => {
      cancelled = true;
      revocableUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [items]);

  return urlMap;
}
