import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import {
  Film,
  FolderArchive,
  Image as ImageIcon,
  Mail,
  Mic,
  X
} from 'lucide-react';
import { db, useMediaUrl } from '../db/database';
import { ALBUM_CATEGORIES, type MediaItem, type Person } from '../types/family';

interface ArchivesViewProps {
  people: Person[];
  onSelectPerson: (personId: string) => void;
}

const VaultMediaCard: React.FC<{
  item: MediaItem;
  ownerName: string;
  onSelectOwner: () => void;
  onPreview: (item: MediaItem, url: string) => void;
}> = ({ item, ownerName, onSelectOwner, onPreview }) => {
  const url = useMediaUrl(item.id);
  if (!url) return null;

  if (item.type === 'audio') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl liquid-glass-card p-4 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-[#D6B66D]/15 text-[#F0DDA9] text-[10px]">
            Səs yazısı
          </span>
          {item.date && <span className="text-[11px] text-[#999BA3]">{item.date}</span>}
        </div>
        <h4 className="font-serif text-lg font-semibold text-[#F5F5F5]">{item.title}</h4>
        <button
          type="button"
          onClick={onSelectOwner}
          className="text-xs text-[#D6B66D] hover:underline"
        >
          {ownerName}
        </button>
        {item.description && <p className="text-xs text-[#999BA3]">{item.description}</p>}
        <audio controls src={url} className="w-full h-9" />
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="group rounded-2xl liquid-glass-card overflow-hidden"
    >
      <div
        onClick={() => onPreview(item, url)}
        className="aspect-[16/10] bg-[#08090D]/70 relative overflow-hidden cursor-pointer"
      >
        {item.type === 'video' ? (
          <>
            <video src={url} className="w-full h-full object-cover" muted preload="metadata" />
            <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
              <div className="w-10 h-10 rounded-full liquid-gold-btn flex items-center justify-center">
                <Film className="w-4 h-4" />
              </div>
            </div>
          </>
        ) : (
          <img
            src={url}
            alt={item.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        )}
        {item.album && (
          <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full liquid-glass text-[10px] text-[#F0DDA9]">
            {item.album}
          </span>
        )}
      </div>

      <div className="p-4">
        <h4 className="font-serif text-lg font-semibold text-[#F5F5F5] truncate">{item.title}</h4>
        <div className="flex items-center justify-between text-xs mt-1">
          <button
            type="button"
            onClick={onSelectOwner}
            className="text-[#D6B66D] hover:underline font-medium"
          >
            {ownerName}
          </button>
          {item.date && <span className="text-[#999BA3]">{item.date}</span>}
        </div>
        {item.description && (
          <p className="text-xs text-[#999BA3] mt-2 line-clamp-2">{item.description}</p>
        )}
      </div>
    </motion.div>
  );
};

export const ArchivesView: React.FC<ArchivesViewProps> = ({ people, onSelectPerson }) => {
  const [filterType, setFilterType] = useState<'all' | 'photo' | 'video' | 'audio' | 'letters'>('all');
  const [albumFilter, setAlbumFilter] = useState<string>('Hamısı');
  const [preview, setPreview] = useState<{ item: MediaItem; url: string } | null>(null);

  const allMedia = useLiveQuery(() => db.media.toArray(), []) || [];
  const allLetters = useLiveQuery(() => db.letters.toArray(), []) || [];

  const personMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  const galleryMedia = useMemo(() => {
    return allMedia
      .filter((m) => m.type !== 'portrait')
      .filter((m) => {
        if (filterType === 'letters') return false;
        if (filterType !== 'all' && m.type !== filterType) return false;
        if (albumFilter !== 'Hamısı' && m.album !== albumFilter) return false;
        return true;
      })
      .sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt));
  }, [allMedia, filterType, albumFilter]);

  return (
    <div className="h-full overflow-y-auto archival-canvas-bg p-5 sm:p-8 pb-24 md:pb-10">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <span className="text-xs uppercase tracking-[0.22em] text-[#D6B66D]">
              Media və Xatirə Xəzinəsi
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F5F5F5] mt-1">
              Rəqəmsal Arxiv
            </h2>
            <p className="text-sm text-[#999BA3] mt-1">
              Nəsillər üzrə toplanmış fotoşəkillər, videolar, səs yazıları və gələcəyə məktublar
            </p>
          </div>
        </div>

        {/* Type Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'Bütün Arxiv', icon: FolderArchive },
                { id: 'photo', label: 'Fotolar', icon: ImageIcon },
                { id: 'video', label: 'Videolar', icon: Film },
                { id: 'audio', label: 'Səs Yazıları', icon: Mic },
                { id: 'letters', label: `Məktublar (${allLetters.length})`, icon: Mail }
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilterType(t.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-all ${
                    filterType === t.id
                      ? 'liquid-glass border-[#D6B66D]/60 text-[#F0DDA9]'
                      : 'liquid-glass-card text-[#999BA3] hover:text-[#F5F5F5]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {(filterType === 'all' || filterType === 'photo' || filterType === 'video') && (
            <select
              value={albumFilter}
              onChange={(e) => setAlbumFilter(e.target.value)}
              className="rounded-xl liquid-glass px-3.5 py-2 text-xs text-[#F5F5F5] focus:outline-none"
            >
              <option value="Hamısı" className="bg-[#111319]">Bütün albomlar</option>
              {ALBUM_CATEGORIES.map((alb) => (
                <option key={alb} value={alb} className="bg-[#111319]">
                  {alb}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Media Items */}
        {filterType !== 'letters' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {galleryMedia.map((m) => {
              const owner = personMap.get(m.personId);
              return (
                <VaultMediaCard
                  key={m.id}
                  item={m}
                  ownerName={owner ? `${owner.firstName} ${owner.lastName}` : 'Ailə üzvü'}
                  onSelectOwner={() => owner && onSelectPerson(owner.id)}
                  onPreview={(it, u) => setPreview({ item: it, url: u })}
                />
              );
            })}
          </div>
        )}

        {/* Letters Section */}
        {(filterType === 'all' || filterType === 'letters') && allLetters.length > 0 && (
          <div className="space-y-4 pt-2">
            <h3 className="font-serif text-2xl font-semibold text-[#F0DDA9]">
              Gələcək Nəsillərə Məktublar
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {allLetters.map((lt) => {
                const author = personMap.get(lt.authorPersonId);
                const recipient = lt.recipientPersonId
                  ? personMap.get(lt.recipientPersonId)
                  : undefined;

                return (
                  <motion.div
                    key={lt.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-5 rounded-2xl liquid-glass-card space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs text-[#D6B66D]">
                      <span>{lt.occasion || 'Ailə məktubu'}</span>
                      {lt.targetDate && <span>Tarix: {lt.targetDate}</span>}
                    </div>
                    <h4 className="font-serif text-xl font-semibold text-[#F5F5F5]">{lt.title}</h4>
                    <p className="text-sm text-[#999BA3] whitespace-pre-line leading-relaxed line-clamp-5">
                      {lt.content}
                    </p>
                    <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => author && onSelectPerson(author.id)}
                        className="text-[#F0DDA9] hover:underline"
                      >
                        Müəllif: {author ? `${author.firstName} ${author.lastName}` : 'Naməlum'}
                      </button>
                      <span className="text-[#999BA3]">
                        Ünvan:{' '}
                        {recipient ? `${recipient.firstName} ${recipient.lastName}` : 'Gələcək nəsillər'}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {galleryMedia.length === 0 && (filterType !== 'all' || allLetters.length === 0) && filterType !== 'letters' && (
          <div className="p-12 text-center rounded-3xl liquid-glass-card text-sm text-[#999BA3]">
            Hələ bu bölmədə media faylı yoxdur. İstənilən ailə üzvünün profilini açaraq foto, video və ya səs əlavə edə bilərsiniz.
          </div>
        )}
      </div>

      {/* Lightbox */}
      {preview && (
        <div
          onClick={() => setPreview(null)}
          className="fixed inset-0 z-[90] bg-black/85 backdrop-blur-xl flex items-center justify-center p-4"
        >
          <div onClick={(e) => e.stopPropagation()} className="max-w-4xl w-full space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-serif text-xl text-[#F5F5F5]">{preview.item.title}</h4>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="p-2 rounded-full liquid-glass text-[#F5F5F5]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {preview.item.type === 'video' ? (
              <video controls autoPlay src={preview.url} className="max-h-[75vh] mx-auto rounded-2xl" />
            ) : (
              <img
                src={preview.url}
                alt={preview.item.title}
                className="max-h-[75vh] mx-auto object-contain rounded-2xl"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
