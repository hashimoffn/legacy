import React, { useMemo, useState } from 'react';
import { Crosshair, MapPin, Search, UserPlus } from 'lucide-react';
import { PersonAvatar } from './PersonAvatar';
import type { Person, ResolvedKinship } from '../types/family';

interface PeopleViewProps {
  people: Person[];
  kinships: Map<string, ResolvedKinship>;
  portraitUrls: Record<string, string>;
  onSelectPerson: (personId: string) => void;
  onLocateOnMap: (personId: string) => void;
  onOpenAddRelative: (anchorPersonId?: string) => void;
}

export const PeopleView: React.FC<PeopleViewProps> = ({
  people,
  kinships,
  portraitUrls,
  onSelectPerson,
  onLocateOnMap,
  onOpenAddRelative
}) => {
  const [query, setQuery] = useState('');
  const [sideFilter, setSideFilter] = useState<'all' | 'primary' | 'paternal' | 'maternal' | 'descendant'>('all');
  const [sortBy, setSortBy] = useState<'generation' | 'name' | 'birthYear'>('generation');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return people
      .filter((p) => {
        const k = kinships.get(p.id);
        if (sideFilter === 'primary' && !k?.isPrimary) return false;
        if (sideFilter === 'paternal' && k?.side !== 'paternal') return false;
        if (sideFilter === 'maternal' && k?.side !== 'maternal') return false;
        if (sideFilter === 'descendant' && k?.side !== 'descendant') return false;

        if (!q) return true;
        const birthYear = p.birthDate ? p.birthDate.slice(0, 4) : '';
        const text = [
          p.firstName,
          p.lastName,
          p.patronymic || '',
          birthYear,
          p.birthPlace || '',
          p.residence || '',
          k?.label || '',
          k?.generationLabel || ''
        ]
          .join(' ')
          .toLowerCase();
        return text.includes(q);
      })
      .sort((a, b) => {
        const ka = kinships.get(a.id);
        const kb = kinships.get(b.id);
        if (sortBy === 'generation') {
          const ga = ka?.generation ?? 0;
          const gb = kb?.generation ?? 0;
          if (ga !== gb) return ga - gb;
          return (ka?.distance ?? 9) - (kb?.distance ?? 9);
        }
        if (sortBy === 'birthYear') {
          return (a.birthDate || '9999').localeCompare(b.birthDate || '9999');
        }
        return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, 'az');
      });
  }, [people, kinships, query, sideFilter, sortBy]);

  return (
    <div className="h-full overflow-y-auto archival-canvas-bg p-5 sm:p-8 pb-24 md:pb-10">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <span className="text-xs uppercase tracking-[0.22em] text-[#D6B66D]">
              Nəsil Kataloqu
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F5F5F5] mt-1">
              Ailə Üzvləri
            </h2>
            <p className="text-sm text-[#999BA3] mt-1">
              Ad, soyad, ata adı, doğum ili, nəsil və qohumluq əlaqəsi üzrə axtarış edin
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenAddRelative()}
            className="px-4 py-2.5 rounded-2xl liquid-gold-btn font-semibold text-sm flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            Yeni Qohum Əlavə Et
          </button>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#D6B66D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ad, soyad, ata adı, doğum ili (məs: 1965), qohumluq..."
              className="w-full rounded-2xl liquid-glass focus:border-[#D6B66D] pl-10 pr-4 py-2.5 text-sm text-[#F5F5F5] placeholder-[#999BA3]/70 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'Hamısı' },
                { id: 'primary', label: 'Əsas ailə' },
                { id: 'paternal', label: 'Ata tərəfi' },
                { id: 'maternal', label: 'Ana tərəfi' },
                { id: 'descendant', label: 'Övlad və nəvələr' }
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSideFilter(f.id)}
                className={`px-3 py-2 rounded-xl text-xs border transition-all ${
                  sideFilter === f.id
                    ? 'liquid-glass border-[#D6B66D]/60 text-[#F0DDA9]'
                    : 'liquid-glass-card text-[#999BA3] hover:text-[#F5F5F5]'
                }`}
              >
                {f.label}
              </button>
            ))}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-xl liquid-glass px-3 py-2 text-xs text-[#F5F5F5] focus:outline-none"
            >
              <option value="generation" className="bg-[#111319]">Nəsil ardıcıllığı</option>
              <option value="birthYear" className="bg-[#111319]">Doğum ili üzrə</option>
              <option value="name" className="bg-[#111319]">Əlifba üzrə</option>
            </select>
          </div>
        </div>

        {/* Cards Grid */}
        {filtered.length === 0 ? (
          <div className="p-12 text-center rounded-3xl liquid-glass-card text-sm text-[#999BA3]">
            Axtarışa uyğun ailə üzvü tapılmadı.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((person) => {
              const k = kinships.get(person.id);
              const url = person.portraitMediaId ? portraitUrls[person.portraitMediaId] : null;
              return (
                <div
                  key={person.id}
                  onClick={() => onSelectPerson(person.id)}
                  className="group rounded-2xl liquid-glass-card p-5 flex flex-col justify-between gap-4 cursor-pointer hover:-translate-y-0.5"
                >
                  <div className="flex items-start gap-4">
                    <PersonAvatar
                      person={person}
                      portraitUrl={url}
                      size={68}
                      isRoot={person.isRoot}
                      side={k?.side}
                    />
                    <div className="min-w-0 flex-1">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#111319] border border-[#D6B66D]/30 text-[11px] text-[#F0DDA9] mb-1">
                        {k?.label || 'Qohum'}
                      </span>
                      <h3 className="font-serif text-xl font-semibold text-[#F5F5F5] group-hover:text-[#F0DDA9] transition-colors truncate">
                        {person.firstName} {person.lastName}
                      </h3>
                      {person.patronymic && (
                        <div className="text-xs text-[#999BA3]">{person.patronymic}</div>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#999BA3]">
                        {person.birthDate && (
                          <span>
                            {person.birthDate.slice(0, 4)}
                            {person.deathDate
                              ? ` – ${person.deathDate.slice(0, 4)}`
                              : person.isDeceased
                                ? ' – vəfat'
                                : ''}
                          </span>
                        )}
                        {person.birthPlace && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#D6B66D]" />
                            {person.birthPlace}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {person.shortBio && (
                    <p className="text-xs text-[#999BA3] line-clamp-2 leading-relaxed">
                      {person.shortBio}
                    </p>
                  )}

                  <div className="pt-3 border-t border-[#292B31] flex items-center justify-between text-xs">
                    <span className="text-[#999BA3] text-[11px]">{k?.generationLabel}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onLocateOnMap(person.id);
                      }}
                      className="text-[#D6B66D] hover:text-[#F0DDA9] font-medium flex items-center gap-1"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      Xəritədə bax
                    </button>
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
