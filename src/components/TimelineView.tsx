import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Calendar, Plus } from 'lucide-react';
import { db, generateId, useMediaUrl } from '../db/database';
import { PersonAvatar } from './PersonAvatar';
import type { Person, ResolvedKinship, TimelineCategory } from '../types/family';

interface TimelineViewProps {
  people: Person[];
  kinships: Map<string, ResolvedKinship>;
  portraitUrls: Record<string, string>;
  onSelectPerson: (personId: string) => void;
}

const EventImageThumb: React.FC<{ mediaId?: string }> = ({ mediaId }) => {
  const url = useMediaUrl(mediaId);
  if (!url) return null;
  return (
    <img
      src={url}
      alt="Arxiv şəkli"
      className="mt-3 max-h-56 w-full sm:w-80 object-cover rounded-xl border border-[#292B31]"
    />
  );
};

export const TimelineView: React.FC<TimelineViewProps> = ({
  people,
  kinships,
  portraitUrls,
  onSelectPerson
}) => {
  const [selectedPersonFilter, setSelectedPersonFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  const [newPersonId, setNewPersonId] = useState('');
  const [newYear, setNewYear] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCat, setNewCat] = useState<TimelineCategory>('memory');

  const events = useLiveQuery(() => db.timelineEvents.toArray(), []) || [];

  const personMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  const sortedEvents = useMemo(() => {
    return events
      .filter((ev) => {
        if (selectedPersonFilter !== 'all' && ev.personId !== selectedPersonFilter) return false;
        if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;
        return personMap.has(ev.personId);
      })
      .sort((a, b) => a.year - b.year);
  }, [events, selectedPersonFilter, categoryFilter, personMap]);

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const yr = parseInt(newYear, 10);
    const pid = newPersonId || people[0]?.id;
    if (!pid || Number.isNaN(yr) || !newTitle.trim()) return;

    await db.timelineEvents.add({
      id: generateId('tl'),
      personId: pid,
      year: yr,
      title: newTitle.trim(),
      description: newDesc.trim() || undefined,
      category: newCat,
      createdAt: new Date().toISOString()
    });
    setShowAddModal(false);
    setNewYear('');
    setNewTitle('');
    setNewDesc('');
  };

  return (
    <div className="h-full overflow-y-auto archival-canvas-bg p-5 sm:p-8 pb-24 md:pb-10">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <span className="text-xs uppercase tracking-[0.22em] text-[#D6B66D]">
              Nəsillərin Zaman Xətti
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F5F5F5] mt-1">
              Ailə Xronologiyası
            </h2>
            <p className="text-sm text-[#999BA3] mt-1">
              Ailə üzvlərinin həyat mərhələləri və nəsillər boyu baş verən mühüm tarixlər
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setNewPersonId(people.find((p) => p.isRoot)?.id || people[0]?.id || '');
              setShowAddModal((v) => !v);
            }}
            className="px-4 py-2.5 rounded-2xl liquid-gold-btn font-semibold text-sm flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Yeni Hadisə Əlavə Et
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedPersonFilter}
            onChange={(e) => setSelectedPersonFilter(e.target.value)}
            className="rounded-xl bg-[#17191F] border border-[#292B31] px-3.5 py-2 text-xs text-[#F5F5F5]"
          >
            <option value="all">Bütün ailə üzvləri</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.firstName} {p.lastName}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl bg-[#17191F] border border-[#292B31] px-3.5 py-2 text-xs text-[#F5F5F5]"
          >
            <option value="all">Bütün kateqoriyalar</option>
            <option value="birth">Doğum</option>
            <option value="education">Təhsil</option>
            <option value="career">Peşə fəaliyyəti</option>
            <option value="family">Ailə hadisələri</option>
            <option value="achievement">Nailiyyətlər</option>
            <option value="migration">Köçlər</option>
            <option value="memory">Xatirələr</option>
          </select>
        </div>

        {showAddModal && (
          <form
            onSubmit={handleAddEvent}
            className="p-5 rounded-2xl bg-[#17191F] border border-[#D6B66D]/40 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#999BA3] mb-1">Ailə üzvü</label>
                <select
                  value={newPersonId}
                  onChange={(e) => setNewPersonId(e.target.value)}
                  className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                >
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.firstName} {p.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#999BA3] mb-1">İl *</label>
                <input
                  required
                  type="number"
                  value={newYear}
                  onChange={(e) => setNewYear(e.target.value)}
                  placeholder="Məs: 1994"
                  className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#999BA3] mb-1">Kateqoriya</label>
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as TimelineCategory)}
                  className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                >
                  <option value="birth">Doğum</option>
                  <option value="education">Təhsil</option>
                  <option value="career">Peşə</option>
                  <option value="family">Ailə</option>
                  <option value="achievement">Nailiyyət</option>
                  <option value="migration">Köç</option>
                  <option value="memory">Xatirə</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#999BA3] mb-1">Hadisənin başlığı *</label>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Məs: İlk böyük nailiyyəti"
                className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#999BA3] mb-1">Açıqlama</label>
              <textarea
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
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

        {/* Chronological Stream */}
        {sortedEvents.length === 0 ? (
          <div className="p-12 text-center rounded-3xl bg-[#17191F] border border-[#292B31] text-sm text-[#999BA3]">
            Seçilmiş filtr üzrə xronoloji hadisə tapılmadı.
          </div>
        ) : (
          <div className="relative pl-8 border-l border-[#D6B66D]/35 space-y-6">
            {sortedEvents.map((ev) => {
              const owner = personMap.get(ev.personId);
              if (!owner) return null;
              const k = kinships.get(owner.id);
              const pUrl = owner.portraitMediaId ? portraitUrls[owner.portraitMediaId] : null;

              return (
                <div key={ev.id} className="relative">
                  <div className="absolute -left-[39px] top-4 w-4 h-4 rounded-full bg-[#08090D] border-2 border-[#D6B66D] shadow-gold-sm" />

                  <div className="rounded-2xl bg-[#17191F] border border-[#292B31] hover:border-[#D6B66D]/40 p-5 transition-colors">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="font-serif text-2xl font-bold text-[#D6B66D]">
                          {ev.year}
                        </span>
                        {ev.fullDate && (
                          <span className="text-xs text-[#999BA3] flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {ev.fullDate}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectPerson(owner.id)}
                        className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#111319] border border-[#292B31] hover:border-[#D6B66D]/50 transition-colors"
                      >
                        <PersonAvatar person={owner} portraitUrl={pUrl} size={24} side={k?.side} />
                        <span className="text-xs text-[#F5F5F5] font-medium">
                          {owner.firstName} {owner.lastName}
                        </span>
                        <span className="text-[10px] text-[#D6B66D]">({k?.label})</span>
                      </button>
                    </div>

                    <h3 className="font-serif text-xl font-semibold text-[#F5F5F5]">{ev.title}</h3>
                    {ev.description && (
                      <p className="mt-1.5 text-sm text-[#999BA3] leading-relaxed">
                        {ev.description}
                      </p>
                    )}

                    <EventImageThumb mediaId={ev.mediaId} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
