import JSZip from 'jszip';
import { db } from '../db/database';
import type {
  FamilyHistoryDoc,
  FutureLetter,
  MediaItem,
  Person,
  Relationship,
  TimelineEvent
} from '../types/family';

export interface ExportedArchiveJson {
  format: 'FAMILY_LEGACY_ARCHIVE_V1';
  exportedAt: string;
  people: Person[];
  relationships: Relationship[];
  timelineEvents: TimelineEvent[];
  letters: FutureLetter[];
  familyHistory: FamilyHistoryDoc | null;
  mediaManifest: Omit<MediaItem, 'blob'>[];
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2500);
}

export async function exportArchiveAsJson(): Promise<void> {
  const [people, relationships, timelineEvents, letters, historyArr, mediaItems] =
    await Promise.all([
      db.people.toArray(),
      db.relationships.toArray(),
      db.timelineEvents.toArray(),
      db.letters.toArray(),
      db.familyHistory.toArray(),
      db.media.toArray()
    ]);

  const mediaManifest = mediaItems.map(({ blob: _blob, ...meta }) => meta);

  const payload: ExportedArchiveJson = {
    format: 'FAMILY_LEGACY_ARCHIVE_V1',
    exportedAt: new Date().toISOString(),
    people,
    relationships,
    timelineEvents,
    letters,
    familyHistory: historyArr[0] || null,
    mediaManifest
  };

  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `family-legacy-arxiv-${dateStamp}.json`);
}

export async function exportMediaAndDataAsZip(): Promise<void> {
  const zip = new JSZip();

  const [people, relationships, timelineEvents, letters, historyArr, mediaItems] =
    await Promise.all([
      db.people.toArray(),
      db.relationships.toArray(),
      db.timelineEvents.toArray(),
      db.letters.toArray(),
      db.familyHistory.toArray(),
      db.media.toArray()
    ]);

  const personNameById = new Map<string, string>(
    people.map((p) => [p.id, `${p.firstName}_${p.lastName}`.replace(/[^\p{L}\p{N}_-]+/gu, '_')])
  );

  const mediaManifest = mediaItems.map(({ blob: _blob, ...meta }) => meta);

  const payload: ExportedArchiveJson = {
    format: 'FAMILY_LEGACY_ARCHIVE_V1',
    exportedAt: new Date().toISOString(),
    people,
    relationships,
    timelineEvents,
    letters,
    familyHistory: historyArr[0] || null,
    mediaManifest
  };

  zip.file('family-archive.json', JSON.stringify(payload, null, 2));
  zip.file(
    'README-ARXIV.txt',
    [
      'FAMILY LEGACY — RƏQƏMSAL NƏSİL ARXİVİ',
      `İxrac tarixi: ${new Date().toLocaleString('az-AZ')}`,
      `Ailə üzvlərinin sayı: ${people.length}`,
      `Media fayllarının sayı: ${mediaItems.length}`,
      '',
      'Qovluq strukturu:',
      '- family-archive.json : Bütün şəxslər, qohumluq əlaqələri, xronologiya, məktublar və ailə tarixçəsi',
      '- portraits/          : Profil portretləri (orijinal keyfiyyətdə)',
      '- photos/             : Ailə fotoşəkilləri',
      '- videos/             : Videolar',
      '- audio/              : Səs yazıları'
    ].join('\n')
  );

  for (const item of mediaItems) {
    if (!item.blob) continue;
    const ownerSlug = personNameById.get(item.personId) || item.personId;
    const extMatch = item.fileName.match(/\.[a-zA-Z0-9]+$/);
    const ext = extMatch ? extMatch[0] : '.bin';
    const safeBase = item.fileName.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}_-]+/gu, '_');
    const folder =
      item.type === 'portrait'
        ? 'portraits'
        : item.type === 'video'
          ? 'videos'
          : item.type === 'audio'
            ? 'audio'
            : 'photos';

    zip.file(`${folder}/${ownerSlug}_${item.id}_${safeBase}${ext}`, item.blob);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerDownload(zipBlob, `family-legacy-tam-arxiv-${dateStamp}.zip`);
}

export async function importArchiveFromJsonFile(file: File): Promise<{ count: number }> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<ExportedArchiveJson>;

  if (!Array.isArray(parsed.people) || parsed.people.length === 0) {
    throw new Error('JSON faylında düzgün ailə üzvləri siyahısı tapılmadı.');
  }

  await db.transaction(
    'rw',
    [db.people, db.relationships, db.timelineEvents, db.letters, db.familyHistory],
    async () => {
      await db.people.clear();
      await db.relationships.clear();
      await db.timelineEvents.clear();
      await db.letters.clear();

      // Clear missing portraitMediaId pointers if raw blobs aren't present in DB
      const existingMediaIds = new Set(await db.media.toCollection().primaryKeys());
      const cleanedPeople = parsed.people!.map((p) => ({
        ...p,
        portraitMediaId:
          p.portraitMediaId && existingMediaIds.has(p.portraitMediaId)
            ? p.portraitMediaId
            : undefined
      }));

      await db.people.bulkPut(cleanedPeople);
      if (Array.isArray(parsed.relationships)) {
        await db.relationships.bulkPut(parsed.relationships);
      }
      if (Array.isArray(parsed.timelineEvents)) {
        await db.timelineEvents.bulkPut(parsed.timelineEvents);
      }
      if (Array.isArray(parsed.letters)) {
        await db.letters.bulkPut(parsed.letters);
      }
      if (parsed.familyHistory) {
        await db.familyHistory.put(parsed.familyHistory);
      }
    }
  );

  return { count: parsed.people.length };
}
