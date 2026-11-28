import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  Compass,
  Edit3,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import { db, generateId } from '../db/database';
import type { FamilyHistoryDoc, Person, ResolvedKinship } from '../types/family';

interface FamilyHistoryViewProps {
  people: Person[];
  kinships: Map<string, ResolvedKinship>;
  onSelectPerson: (personId: string) => void;
}

export const FamilyHistoryView: React.FC<FamilyHistoryViewProps> = ({
  people,
  kinships,
  onSelectPerson
}) => {
  const historyDoc = useLiveQuery(() => db.familyHistory.get('main'), []);

  const [editingHeader, setEditingHeader] = useState(false);
  const [hTitle, setHTitle] = useState('');
  const [hSubtitle, setHSubtitle] = useState('');
  const [hMotto, setHMotto] = useState('');
  const [hOldest, setHOldest] = useState('');
  const [hFirstGen, setHFirstGen] = useState('');
  const [newSettlement, setNewSettlement] = useState('');

  const [showAddMigration, setShowAddMigration] = useState(false);
  const [migYears, setMigYears] = useState('');
  const [migFrom, setMigFrom] = useState('');
  const [migTo, setMigTo] = useState('');
  const [migDesc, setMigDesc] = useState('');

  const [showAddChapter, setShowAddChapter] = useState(false);
  const [chapTitle, setChapTitle] = useState('');
  const [chapPeriod, setChapPeriod] = useState('');
  const [chapContent, setChapContent] = useState('');

  // Auto-detect oldest known person in the archive by birth year
  const oldestKnownMember = useMemo(() => {
    const withBirth = people.filter((p) => p.birthDate && /^\d{4}/.test(p.birthDate));
    if (withBirth.length === 0) return people[0];
    return [...withBirth].sort((a, b) => (a.birthDate || '').localeCompare(b.birthDate || ''))[0];
  }, [people]);

  const generationSpan = useMemo(() => {
    const gens = new Set<number>();
    kinships.forEach((k) => gens.add(k.generation));
    return Math.max(1, gens.size);
  }, [kinships]);

  const combinedSettlements = useMemo(() => {
    const set = new Set<string>(historyDoc?.settlements || []);
    people.forEach((p) => {
      if (p.birthPlace) set.add(p.birthPlace);
      if (p.residence) set.add(p.residence);
    });
    return Array.from(set);
  }, [historyDoc, people]);

  const ensureDoc = async (): Promise<FamilyHistoryDoc> => {
    if (historyDoc) return historyDoc;
    const fallback: FamilyHistoryDoc = {
      id: 'main',
      familyName: 'Ailə Salnaməsi',
      subtitle: 'Nəsillərin birləşdiyi tarixçə',
      motto: 'Kökümüz yaddaşımızdır.',
      oldestAncestorSummary: '',
      firstGenerationSummary: '',
      settlements: [],
      migrations: [],
      chapters: [],
      updatedAt: new Date().toISOString()
    };
    await db.familyHistory.put(fallback);
    return fallback;
  };

  const startEditHeader = async () => {
    const doc = await ensureDoc();
    setHTitle(doc.familyName);
    setHSubtitle(doc.subtitle);
    setHMotto(doc.motto);
    setHOldest(doc.oldestAncestorSummary);
    setHFirstGen(doc.firstGenerationSummary);
    setEditingHeader(true);
  };

  const saveHeader = async (e: React.FormEvent) => {
    e.preventDefault();
    const doc = await ensureDoc();
    await db.familyHistory.put({
      ...doc,
      familyName: hTitle.trim() || doc.familyName,
      subtitle: hSubtitle.trim(),
      motto: hMotto.trim(),
      oldestAncestorSummary: hOldest.trim(),
      firstGenerationSummary: hFirstGen.trim(),
      updatedAt: new Date().toISOString()
    });
    setEditingHeader(false);
  };

  const handleAddSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSettlement.trim()) return;
    const doc = await ensureDoc();
    if (!doc.settlements.includes(newSettlement.trim())) {
      await db.familyHistory.put({
        ...doc,
        settlements: [...doc.settlements, newSettlement.trim()],
        updatedAt: new Date().toISOString()
      });
    }
    setNewSettlement('');
  };

  const handleAddMigration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!migFrom.trim() || !migTo.trim()) return;
    const doc = await ensureDoc();
    await db.familyHistory.put({
      ...doc,
      migrations: [
        ...doc.migrations,
        {
          id: generateId('mig'),
          yearRange: migYears.trim() || 'Tarixi dövr',
          fromPlace: migFrom.trim(),
          toPlace: migTo.trim(),
          description: migDesc.trim()
        }
      ],
      updatedAt: new Date().toISOString()
    });
    setShowAddMigration(false);
    setMigYears('');
    setMigFrom('');
    setMigTo('');
    setMigDesc('');
  };

  const handleAddChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapTitle.trim() || !chapContent.trim()) return;
    const doc = await ensureDoc();
    await db.familyHistory.put({
      ...doc,
      chapters: [
        ...doc.chapters,
        {
          id: generateId('chap'),
          title: chapTitle.trim(),
          period: chapPeriod.trim() || undefined,
          content: chapContent.trim(),
          relatedPersonIds: []
        }
      ],
      updatedAt: new Date().toISOString()
    });
    setShowAddChapter(false);
    setChapTitle('');
    setChapPeriod('');
    setChapContent('');
  };

  return (
    <div className="h-full overflow-y-auto archival-canvas-bg p-5 sm:p-8 pb-24 md:pb-10">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Hero Chronicle Banner */}
        <div className="rounded-3xl liquid-glass p-6 sm:p-9 relative overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <span className="text-xs uppercase tracking-[0.24em] text-[#D6B66D] flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5" />
                Nəsil Salnaməsi
              </span>
              <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-[#F5F5F5] mt-2 leading-tight">
                {historyDoc?.familyName || 'Ailə Tarixçəsi'}
              </h2>
              {historyDoc?.subtitle && (
                <p className="text-base text-[#999BA3] mt-2">{historyDoc.subtitle}</p>
              )}
              {historyDoc?.motto && (
                <blockquote className="mt-4 pl-4 border-l-2 border-[#D6B66D] font-serif italic text-lg text-[#F0DDA9]">
                  “{historyDoc.motto}”
                </blockquote>
              )}
            </div>

            <button
              type="button"
              onClick={startEditHeader}
              className="px-3.5 py-2 rounded-xl bg-[#111319] border border-[#292B31] hover:border-[#D6B66D]/50 text-xs text-[#F5F5F5] flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#D6B66D]" />
              Salnaməni Redaktə Et
            </button>
          </div>

          {editingHeader && (
            <form
              onSubmit={saveHeader}
              className="mt-6 pt-6 border-t border-[#292B31] space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#999BA3] mb-1">Salnamənin başlığı</label>
                  <input
                    value={hTitle}
                    onChange={(e) => setHTitle(e.target.value)}
                    className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-sm text-[#F5F5F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#999BA3] mb-1">Alt başlıq</label>
                  <input
                    value={hSubtitle}
                    onChange={(e) => setHSubtitle(e.target.value)}
                    className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-sm text-[#F5F5F5]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#999BA3] mb-1">Ailə şüarı / hikmətli söz</label>
                <input
                  value={hMotto}
                  onChange={(e) => setHMotto(e.target.value)}
                  className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-sm text-[#F5F5F5]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#999BA3] mb-1">
                    Ən qədim məlum əcdad haqqında qeyd
                  </label>
                  <textarea
                    rows={3}
                    value={hOldest}
                    onChange={(e) => setHOldest(e.target.value)}
                    className="w-full rounded-xl bg-[#08090D] border border-[#292B31] p-3 text-xs text-[#F5F5F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#999BA3] mb-1">
                    İlk qeydə alınmış nəsil haqqında qeyd
                  </label>
                  <textarea
                    rows={3}
                    value={hFirstGen}
                    onChange={(e) => setHFirstGen(e.target.value)}
                    className="w-full rounded-xl bg-[#08090D] border border-[#292B31] p-3 text-xs text-[#F5F5F5]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingHeader(false)}
                  className="px-3 py-1.5 rounded-xl border border-[#292B31] text-xs text-[#999BA3]"
                >
                  Ləğv et
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-[#D6B66D] text-[#08090D] text-xs font-semibold"
                >
                  Yadda saxla
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Key Heritage Pillars: Oldest Member, Recorded Generations, Settlements */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-[#17191F] border border-[#292B31] p-5 space-y-2">
            <span className="text-[11px] uppercase tracking-[0.18em] text-[#D6B66D]">
              Ən Qədim Məlum Üzv
            </span>
            {oldestKnownMember && (
              <div>
                <button
                  type="button"
                  onClick={() => onSelectPerson(oldestKnownMember.id)}
                  className="font-serif text-xl font-semibold text-[#F5F5F5] hover:text-[#F0DDA9] text-left"
                >
                  {oldestKnownMember.firstName} {oldestKnownMember.lastName}
                </button>
                <div className="text-xs text-[#D6B66D]">
                  {oldestKnownMember.birthDate?.slice(0, 4)} • {oldestKnownMember.birthPlace}
                </div>
              </div>
            )}
            <p className="text-xs text-[#999BA3] leading-relaxed">
              {historyDoc?.oldestAncestorSummary ||
                'Ailə ağacında qeydə alınmış ən erkən doğum tarixli şəxs və ulu əcdad qeydləri.'}
            </p>
          </div>

          <div className="rounded-2xl bg-[#17191F] border border-[#292B31] p-5 space-y-2">
            <span className="text-[11px] uppercase tracking-[0.18em] text-[#D6B66D]">
              Nəsillər Üzrə Miqyas
            </span>
            <div className="font-serif text-2xl font-semibold text-[#F5F5F5]">
              {generationSpan} Nəsil • {people.length} Üzv
            </div>
            <p className="text-xs text-[#999BA3] leading-relaxed">
              {historyDoc?.firstGenerationSummary ||
                'Arxivdə qorunan ilk nəsildən bu günə qədər uzanan qohumluq zənciri.'}
            </p>
          </div>

          <div className="rounded-2xl bg-[#17191F] border border-[#292B31] p-5 space-y-3">
            <span className="text-[11px] uppercase tracking-[0.18em] text-[#D6B66D]">
              Şəhər və Kəndlər
            </span>
            <div className="flex flex-wrap gap-1.5">
              {combinedSettlements.map((place) => (
                <span
                  key={place}
                  className="px-2.5 py-1 rounded-full bg-[#111319] border border-[#292B31] text-xs text-[#F5F5F5] flex items-center gap-1"
                >
                  <MapPin className="w-3 h-3 text-[#D6B66D]" />
                  {place}
                </span>
              ))}
            </div>
            <form onSubmit={handleAddSettlement} className="flex items-center gap-1.5 pt-1">
              <input
                value={newSettlement}
                onChange={(e) => setNewSettlement(e.target.value)}
                placeholder="Yeni yurd / kənd əlavə et..."
                className="flex-1 rounded-xl bg-[#08090D] border border-[#292B31] px-2.5 py-1.5 text-xs text-[#F5F5F5]"
              />
              <button
                type="submit"
                className="p-1.5 rounded-xl bg-[#D6B66D]/20 text-[#F0DDA9] hover:bg-[#D6B66D] hover:text-[#08090D]"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Historical Migrations */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-2xl font-semibold text-[#F5F5F5]">
                Tarixi Köçlər və Məskunlaşma Yolu
              </h3>
              <p className="text-xs text-[#999BA3]">
                Ailənin illər boyu yaşadığı məkan dəyişiklikləri
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddMigration((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-[#17191F] border border-[#292B31] hover:border-[#D6B66D]/50 text-xs text-[#F5F5F5] flex items-center gap-1.5"
            >
              <Compass className="w-3.5 h-3.5 text-[#D6B66D]" />
              Köç əlavə et
            </button>
          </div>

          {showAddMigration && (
            <form
              onSubmit={handleAddMigration}
              className="p-4 rounded-2xl bg-[#17191F] border border-[#D6B66D]/40 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  value={migYears}
                  onChange={(e) => setMigYears(e.target.value)}
                  placeholder="Dövr / İllər (məs: 1954 – 1960)"
                  className="rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                />
                <input
                  required
                  value={migFrom}
                  onChange={(e) => setMigFrom(e.target.value)}
                  placeholder="Haradan (məs: Şuşa)"
                  className="rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                />
                <input
                  required
                  value={migTo}
                  onChange={(e) => setMigTo(e.target.value)}
                  placeholder="Haraya (məs: Bakı)"
                  className="rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                />
              </div>
              <textarea
                rows={2}
                value={migDesc}
                onChange={(e) => setMigDesc(e.target.value)}
                placeholder="Köçün səbəbi və tarixi şərait..."
                className="w-full rounded-xl bg-[#08090D] border border-[#292B31] p-3 text-xs text-[#F5F5F5]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddMigration(false)}
                  className="px-3 py-1.5 rounded-xl border border-[#292B31] text-xs text-[#999BA3]"
                >
                  Ləğv et
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-[#D6B66D] text-[#08090D] text-xs font-semibold"
                >
                  Əlavə et
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(historyDoc?.migrations || []).map((mig) => (
              <div
                key={mig.id}
                className="p-5 rounded-2xl bg-[#17191F] border border-[#292B31] flex flex-col justify-between gap-2 group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#D6B66D]">{mig.yearRange}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!historyDoc) return;
                      await db.familyHistory.put({
                        ...historyDoc,
                        migrations: historyDoc.migrations.filter((m) => m.id !== mig.id)
                      });
                    }}
                    className="opacity-0 group-hover:opacity-100 text-[#999BA3] hover:text-red-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="font-serif text-xl font-semibold text-[#F5F5F5] flex items-center gap-2">
                  <span>{mig.fromPlace}</span>
                  <ArrowRight className="w-4 h-4 text-[#D6B66D]" />
                  <span>{mig.toPlace}</span>
                </div>
                {mig.description && (
                  <p className="text-xs text-[#999BA3] leading-relaxed">{mig.description}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Narrative Family History Chapters */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-2xl font-semibold text-[#F5F5F5]">
                Ümumi Ailə Tarixçəsi və Mühüm Dövr Qeydləri
              </h3>
              <p className="text-xs text-[#999BA3]">
                Nəsillər üzrə dəyişikliklər, ənənələr və ailənin böyük hekayəsi
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddChapter((v) => !v)}
              className="px-4 py-2 rounded-xl bg-[#D6B66D] text-[#08090D] text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Yeni Fəsil Yaz
            </button>
          </div>

          {showAddChapter && (
            <form
              onSubmit={handleAddChapter}
              className="p-5 rounded-2xl bg-[#17191F] border border-[#D6B66D]/40 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={chapTitle}
                  onChange={(e) => setChapTitle(e.target.value)}
                  placeholder="Fəslin başlığı *"
                  className="rounded-xl bg-[#08090D] border border-[#292B31] px-3.5 py-2 text-sm text-[#F5F5F5]"
                />
                <input
                  value={chapPeriod}
                  onChange={(e) => setChapPeriod(e.target.value)}
                  placeholder="Dövr (məs: XX əsrin əvvəlləri)"
                  className="rounded-xl bg-[#08090D] border border-[#292B31] px-3.5 py-2 text-sm text-[#F5F5F5]"
                />
              </div>
              <textarea
                required
                rows={5}
                value={chapContent}
                onChange={(e) => setChapContent(e.target.value)}
                placeholder="Ailənin tarixçəsini ətraflı qeyd edin..."
                className="w-full rounded-xl bg-[#08090D] border border-[#292B31] p-3.5 text-sm text-[#F5F5F5] leading-relaxed"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddChapter(false)}
                  className="px-3 py-1.5 rounded-xl border border-[#292B31] text-xs text-[#999BA3]"
                >
                  Ləğv et
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-[#D6B66D] text-[#08090D] text-xs font-semibold"
                >
                  Fəsli əlavə et
                </button>
              </div>
            </form>
          )}

          <div className="space-y-4">
            {(historyDoc?.chapters || []).map((chap) => {
              const linkedPeople = chap.relatedPersonIds
                .map((id) => people.find((p) => p.id === id))
                .filter((p): p is Person => Boolean(p));

              return (
                <div
                  key={chap.id}
                  className="group p-6 rounded-2xl bg-[#17191F] border border-[#292B31] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      {chap.period && (
                        <span className="text-xs text-[#D6B66D] font-medium">{chap.period}</span>
                      )}
                      <h4 className="font-serif text-2xl font-semibold text-[#F5F5F5]">
                        {chap.title}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!historyDoc) return;
                        await db.familyHistory.put({
                          ...historyDoc,
                          chapters: historyDoc.chapters.filter((c) => c.id !== chap.id)
                        });
                      }}
                      className="opacity-0 group-hover:opacity-100 text-[#999BA3] hover:text-red-400 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-sm text-[#F5F5F5]/85 leading-relaxed whitespace-pre-line">
                    {chap.content}
                  </p>

                  {linkedPeople.length > 0 && (
                    <div className="pt-3 border-t border-[#292B31] flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-[#999BA3]">Əlaqəli şəxslər:</span>
                      {linkedPeople.map((lp) => (
                        <button
                          key={lp.id}
                          type="button"
                          onClick={() => onSelectPerson(lp.id)}
                          className="px-2.5 py-1 rounded-full bg-[#111319] border border-[#D6B66D]/30 text-xs text-[#F0DDA9] hover:bg-[#D6B66D]/15"
                        >
                          {lp.firstName} {lp.lastName}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
