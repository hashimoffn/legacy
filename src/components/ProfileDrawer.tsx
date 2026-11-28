import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  Calendar,
  Camera,
  Check,
  Compass,
  Crosshair,
  Edit3,
  Expand,
  Film,
  Image as ImageIcon,
  Link2Off,
  Mail,
  MapPin,
  Mic,
  Minimize2,
  Plus,
  Square,
  Trash2,
  Upload,
  UserPlus,
  X
} from 'lucide-react';
import {
  db,
  deletePersonSafely,
  generateId,
  savePortraitBlob,
  setRootPerson,
  useMediaUrl
} from '../db/database';
import { buildGraphLookup } from '../utils/kinshipEngine';
import { PersonAvatar } from './PersonAvatar';
import { ConfirmDialog } from './ConfirmDialog';
import {
  ALBUM_CATEGORIES,
  LIFE_STORY_SECTIONS,
  type AlbumCategory,
  type FutureLetter,
  type LifeStoryChapters,
  type MediaItem,
  type ParentSubtype,
  type Person,
  type Relationship,
  type ResolvedKinship,
  type TimelineCategory,
  type TimelineEvent
} from '../types/family';

interface ProfileDrawerProps {
  personId: string | null;
  people: Person[];
  relationships: Relationship[];
  kinships: Map<string, ResolvedKinship>;
  portraitUrls: Record<string, string>;
  expanded: boolean;
  onToggleExpanded: () => void;
  onClose: () => void;
  onSelectPerson: (personId: string) => void;
  onFocusOnMap: (personId: string) => void;
  onOpenAddRelative: (anchorPersonId: string) => void;
}

type ProfileTab = 'story' | 'timeline' | 'media' | 'voice' | 'letters';

const MediaCardPreview: React.FC<{
  item: MediaItem;
  onOpenLightbox: (item: MediaItem, url: string) => void;
  onDelete: (id: string) => void;
}> = ({ item, onOpenLightbox, onDelete }) => {
  const url = useMediaUrl(item.id);
  if (!url) return null;

  return (
    <div className="group relative rounded-2xl overflow-hidden bg-[#111319] border border-[#292B31] hover:border-[#D6B66D]/50 transition-all">
      <div
        onClick={() => onOpenLightbox(item, url)}
        className="aspect-[16/11] w-full bg-[#08090D] overflow-hidden cursor-pointer relative"
      >
        {item.type === 'video' ? (
          <>
            <video src={url} className="w-full h-full object-cover" muted preload="metadata" />
            <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
              <div className="w-10 h-10 rounded-full bg-[#D6B66D]/90 text-[#08090D] flex items-center justify-center">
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
          <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#08090D]/85 border border-[#D6B66D]/30 text-[10px] text-[#F0DDA9]">
            {item.album}
          </span>
        )}
      </div>

      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-sm font-medium text-[#F5F5F5] truncate">{item.title}</h4>
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            title="Sil"
            className="opacity-0 group-hover:opacity-100 text-[#999BA3] hover:text-red-400 transition-opacity"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
        {item.date && <div className="text-[11px] text-[#D6B66D] mt-0.5">{item.date}</div>}
        {item.description && (
          <p className="text-xs text-[#999BA3] mt-1 line-clamp-2">{item.description}</p>
        )}
      </div>
    </div>
  );
};

const AudioMemoryRow: React.FC<{
  item: MediaItem;
  onDelete: (id: string) => void;
}> = ({ item, onDelete }) => {
  const url = useMediaUrl(item.id);
  return (
    <div className="p-4 rounded-2xl bg-[#111319] border border-[#292B31] space-y-2.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-[#F5F5F5]">{item.title}</h4>
          <div className="text-xs text-[#999BA3] flex items-center gap-2 mt-0.5">
            {item.date && <span className="text-[#D6B66D]">{item.date}</span>}
            {item.durationSeconds ? <span>• {item.durationSeconds} san.</span> : null}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onDelete(item.id)}
          className="text-[#999BA3] hover:text-red-400 p-1"
          title="Səs yazısını sil"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      {item.description && <p className="text-xs text-[#999BA3]">{item.description}</p>}
      {url && (
        <audio controls src={url} className="w-full h-9 rounded-lg opacity-90" />
      )}
    </div>
  );
};

const TimelineEventMediaThumb: React.FC<{ mediaId?: string }> = ({ mediaId }) => {
  const url = useMediaUrl(mediaId);
  if (!url) return null;
  return (
    <img
      src={url}
      alt="Hadisə şəkli"
      className="mt-2.5 w-full max-h-48 object-cover rounded-xl border border-[#292B31]"
    />
  );
};

export const ProfileDrawer: React.FC<ProfileDrawerProps> = ({
  personId,
  people,
  relationships,
  kinships,
  portraitUrls,
  expanded,
  onToggleExpanded,
  onClose,
  onSelectPerson,
  onFocusOnMap,
  onOpenAddRelative
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('story');
  const [editingVital, setEditingVital] = useState(false);
  const [editingStoryKey, setEditingStoryKey] = useState<keyof LifeStoryChapters | null>(null);
  const [storyDraft, setStoryDraft] = useState('');
  const [managingEdges, setManagingEdges] = useState(false);

  // Vital edit states
  const [vFirstName, setVFirstName] = useState('');
  const [vLastName, setVLastName] = useState('');
  const [vPatronymic, setVPatronymic] = useState('');
  const [vBirthDate, setVBirthDate] = useState('');
  const [vBirthPlace, setVBirthPlace] = useState('');
  const [vResidence, setVResidence] = useState('');
  const [vIsDeceased, setVIsDeceased] = useState(false);
  const [vDeathDate, setVDeathDate] = useState('');
  const [vShortBio, setVShortBio] = useState('');

  // Timeline form states
  const [showAddTimeline, setShowAddTimeline] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [tlYear, setTlYear] = useState('');
  const [tlFullDate, setTlFullDate] = useState('');
  const [tlTitle, setTlTitle] = useState('');
  const [tlDesc, setTlDesc] = useState('');
  const [tlCat, setTlCat] = useState<TimelineCategory>('memory');
  const [tlPhotoFile, setTlPhotoFile] = useState<File | null>(null);

  // Media upload states
  const [selectedAlbumFilter, setSelectedAlbumFilter] = useState<string>('Hamısı');
  const [showMediaUpload, setShowMediaUpload] = useState(false);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaDesc, setMediaDesc] = useState('');
  const [mediaDate, setMediaDate] = useState('');
  const [mediaAlbum, setMediaAlbum] = useState<AlbumCategory>('Ailə');
  const [lightboxData, setLightboxData] = useState<{ item: MediaItem; url: string } | null>(null);

  // Voice recording states
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceTitle, setVoiceTitle] = useState('');
  const [voiceNote, setVoiceNote] = useState('');
  const [recorderError, setRecorderError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  // Future letter form states
  const [showLetterForm, setShowLetterForm] = useState(false);
  const [letterTitle, setLetterTitle] = useState('');
  const [letterRecipientId, setLetterRecipientId] = useState('');
  const [letterTargetDate, setLetterTargetDate] = useState('');
  const [letterOccasion, setLetterOccasion] = useState('');
  const [letterContent, setLetterContent] = useState('');

  // Confirmations
  const [confirmDeletePerson, setConfirmDeletePerson] = useState(false);
  const [edgeToDelete, setEdgeToDelete] = useState<Relationship | null>(null);

  const person = useMemo(
    () => (personId ? people.find((p) => p.id === personId) || null : null),
    [personId, people]
  );

  useEffect(() => {
    if (!person) return;
    setEditingVital(false);
    setEditingStoryKey(null);
    setVFirstName(person.firstName);
    setVLastName(person.lastName);
    setVPatronymic(person.patronymic || '');
    setVBirthDate(person.birthDate || '');
    setVBirthPlace(person.birthPlace || '');
    setVResidence(person.residence || '');
    setVIsDeceased(Boolean(person.isDeceased));
    setVDeathDate(person.deathDate || '');
    setVShortBio(person.shortBio || '');
  }, [person]);

  const personEvents = useLiveQuery(
    async () => {
      if (!personId) return [];
      const items = await db.timelineEvents.where('personId').equals(personId).toArray();
      return items.sort((a, b) => a.year - b.year);
    },
    [personId]
  ) || [];

  const personMedia = useLiveQuery(
    async () => {
      if (!personId) return [];
      const items = await db.media.where('personId').equals(personId).toArray();
      return items
        .filter((m) => m.type === 'photo' || m.type === 'video')
        .sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt));
    },
    [personId]
  ) || [];

  const personAudio = useLiveQuery(
    async () => {
      if (!personId) return [];
      const items = await db.media.where('personId').equals(personId).toArray();
      return items.filter((m) => m.type === 'audio');
    },
    [personId]
  ) || [];

  const personLetters = useLiveQuery(
    async () => {
      if (!personId) return [];
      const written = await db.letters.where('authorPersonId').equals(personId).toArray();
      const addressed = await db.letters.where('recipientPersonId').equals(personId).toArray();
      const map = new Map<string, FutureLetter>();
      [...written, ...addressed].forEach((l) => map.set(l.id, l));
      return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    [personId]
  ) || [];

  const graph = useMemo(() => buildGraphLookup(people, relationships), [people, relationships]);

  // Stop voice recorder if drawer closes
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  if (!person) return null;

  const kinship = kinships.get(person.id);
  const portraitUrl = person.portraitMediaId ? portraitUrls[person.portraitMediaId] : null;

  const parents = graph.parentsOf(person.id);
  const spouses = graph.spousesOf(person.id);
  const children = graph.childrenOf(person.id);
  const siblings = graph.siblingsOf(person.id);
  const incidentEdges = relationships.filter(
    (r) => r.fromId === person.id || r.toId === person.id
  );

  const handleSaveVital = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vFirstName.trim()) return;
    await db.people.update(person.id, {
      firstName: vFirstName.trim(),
      lastName: vLastName.trim(),
      patronymic: vPatronymic.trim() || undefined,
      birthDate: vBirthDate || undefined,
      birthPlace: vBirthPlace.trim() || undefined,
      residence: vResidence.trim() || undefined,
      isDeceased: vIsDeceased,
      deathDate: vIsDeceased && vDeathDate ? vDeathDate : undefined,
      shortBio: vShortBio.trim() || undefined,
      updatedAt: new Date().toISOString()
    });
    setEditingVital(false);
  };

  const handleSaveStoryChapter = async (key: keyof LifeStoryChapters) => {
    await db.people.update(person.id, {
      lifeStory: {
        ...person.lifeStory,
        [key]: storyDraft
      },
      updatedAt: new Date().toISOString()
    });
    setEditingStoryKey(null);
  };

  const handlePortraitChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await savePortraitBlob(person.id, file, file.name);
  };

  const handleSaveTimelineEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const yr = parseInt(tlYear, 10);
    if (Number.isNaN(yr) || !tlTitle.trim()) return;
    const now = new Date().toISOString();
    let mediaId: string | undefined;

    if (tlPhotoFile) {
      mediaId = generateId('media');
      await db.media.add({
        id: mediaId,
        personId: person.id,
        type: 'photo',
        album: 'Xüsusi günlər',
        title: tlTitle.trim(),
        date: tlFullDate || String(yr),
        mimeType: tlPhotoFile.type || 'image/jpeg',
        fileName: tlPhotoFile.name,
        size: tlPhotoFile.size,
        blob: tlPhotoFile,
        createdAt: now
      });
    }

    if (editingEventId) {
      const updates: Partial<TimelineEvent> = {
        year: yr,
        fullDate: tlFullDate || undefined,
        title: tlTitle.trim(),
        description: tlDesc.trim() || undefined,
        category: tlCat
      };
      if (mediaId) updates.mediaId = mediaId;
      await db.timelineEvents.update(editingEventId, updates);
    } else {
      await db.timelineEvents.add({
        id: generateId('tl'),
        personId: person.id,
        year: yr,
        fullDate: tlFullDate || undefined,
        title: tlTitle.trim(),
        description: tlDesc.trim() || undefined,
        category: tlCat,
        mediaId,
        createdAt: now
      });
    }

    setShowAddTimeline(false);
    setEditingEventId(null);
    setTlYear('');
    setTlFullDate('');
    setTlTitle('');
    setTlDesc('');
    setTlPhotoFile(null);
  };

  const handleUploadMediaItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaFile) return;
    const isVideo = mediaFile.type.startsWith('video/');
    const now = new Date().toISOString();
    await db.media.add({
      id: generateId('media'),
      personId: person.id,
      type: isVideo ? 'video' : 'photo',
      album: mediaAlbum,
      title: mediaTitle.trim() || mediaFile.name,
      description: mediaDesc.trim() || undefined,
      date: mediaDate || undefined,
      mimeType: mediaFile.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
      fileName: mediaFile.name,
      size: mediaFile.size,
      blob: mediaFile,
      createdAt: now
    });
    setShowMediaUpload(false);
    setMediaFile(null);
    setMediaTitle('');
    setMediaDesc('');
    setMediaDate('');
  };

  const startRecordingVoice = async () => {
    setRecorderError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const blob = new Blob(audioChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        if (blob.size > 0) {
          const now = new Date().toISOString();
          await db.media.add({
            id: generateId('audio'),
            personId: person.id,
            type: 'audio',
            title: voiceTitle.trim() || `${person.firstName} — Səs xatirəsi`,
            description: voiceNote.trim() || undefined,
            date: now.slice(0, 10),
            mimeType: blob.type || 'audio/webm',
            fileName: `ses-xatiresi-${Date.now()}.webm`,
            size: blob.size,
            durationSeconds: recordSeconds,
            blob,
            createdAt: now
          });
          setVoiceTitle('');
          setVoiceNote('');
        }
        setIsRecording(false);
        setRecordSeconds(0);
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setRecorderError(
        'Mikrofona icazə verilmədi və ya cihaz tapılmadı. Əvəzində hazır səs faylı yükləyə bilərsiniz.'
      );
    }
  };

  const stopRecordingVoice = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleUploadAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const now = new Date().toISOString();
    await db.media.add({
      id: generateId('audio'),
      personId: person.id,
      type: 'audio',
      title: voiceTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
      description: voiceNote.trim() || undefined,
      date: now.slice(0, 10),
      mimeType: file.type || 'audio/mpeg',
      fileName: file.name,
      size: file.size,
      blob: file,
      createdAt: now
    });
    setVoiceTitle('');
    setVoiceNote('');
  };

  const handleSaveLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!letterTitle.trim() || !letterContent.trim()) return;
    await db.letters.add({
      id: generateId('letter'),
      authorPersonId: person.id,
      recipientPersonId: letterRecipientId || undefined,
      targetDate: letterTargetDate || undefined,
      occasion: letterOccasion.trim() || undefined,
      title: letterTitle.trim(),
      content: letterContent.trim(),
      createdAt: new Date().toISOString()
    });
    setShowLetterForm(false);
    setLetterTitle('');
    setLetterRecipientId('');
    setLetterTargetDate('');
    setLetterOccasion('');
    setLetterContent('');
  };

  const filteredMedia =
    selectedAlbumFilter === 'Hamısı'
      ? personMedia
      : personMedia.filter((m) => m.album === selectedAlbumFilter);

  return (
    <>
      <AnimatePresence>
        <motion.div
          key="profile-drawer"
          initial={{ x: '100%', opacity: 0.6 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '100%', opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className={`fixed top-0 right-0 bottom-0 z-50 liquid-glass sm:rounded-l-[30px] rounded-r-none overflow-hidden border-l border-[#F0DDA9]/25 flex flex-col transition-all duration-300 ${
            expanded ? 'w-full lg:w-[68vw]' : 'w-full sm:w-[460px] lg:w-[520px]'
          }`}
        >
          {/* Top Bar */}
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#D6B66D]/15 border border-[#D6B66D]/40 text-[11px] font-medium text-[#F0DDA9]">
                {kinship?.label || 'Ailə üzvü'}
              </span>
              <span className="text-xs text-[#999BA3] hidden sm:inline">
                {kinship?.generationLabel}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleExpanded}
                title={expanded ? 'Paneli daralt' : 'Geniş oxu rejimi'}
                className="hidden sm:flex p-2 rounded-xl text-[#999BA3] hover:text-[#F5F5F5] hover:bg-white/10 transition-colors"
              >
                {expanded ? <Minimize2 className="w-4 h-4" /> : <Expand className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-[#999BA3] hover:text-[#F5F5F5] hover:bg-[#1E212A] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto">
            {/* Hero Profile Identity Section */}
            <div className="p-6 border-b border-[#292B31] bg-gradient-to-b from-[#17191F] to-[#0D0F15]">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                <div className="relative group shrink-0">
                  <PersonAvatar
                    person={person}
                    portraitUrl={portraitUrl}
                    size={96}
                    isRoot={person.isRoot}
                    side={kinship?.side}
                  />
                  <label
                    title="Profil şəklini dəyiş"
                    className="absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center cursor-pointer transition-opacity text-[#F0DDA9]"
                  >
                    <Camera className="w-5 h-5" />
                    <span className="text-[10px] mt-0.5">Şəkil yüklə</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePortraitChange}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex-1 text-center sm:text-left min-w-0">
                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F5F5F5] leading-tight">
                    {person.firstName} {person.lastName}
                  </h2>
                  {person.patronymic && (
                    <div className="text-sm text-[#D6B66D] mt-0.5">{person.patronymic}</div>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1.5 text-xs text-[#999BA3]">
                    {(person.birthDate || person.deathDate) && (
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#D6B66D]" />
                        {person.birthDate || '?'}
                        {person.isDeceased || person.deathDate
                          ? ` — ${person.deathDate || 'vəfat edib'}`
                          : ''}
                      </span>
                    )}
                    {(person.birthPlace || person.residence) && (
                      <span className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#D6B66D]" />
                        {person.birthPlace}
                        {person.residence && person.residence !== person.birthPlace
                          ? ` → ${person.residence}`
                          : ''}
                      </span>
                    )}
                  </div>

                  {person.shortBio && !editingVital && (
                    <p className="mt-3 text-sm text-[#F5F5F5]/85 leading-relaxed">
                      {person.shortBio}
                    </p>
                  )}
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenAddRelative(person.id)}
                  className="px-3 py-2 rounded-xl bg-[#D6B66D] hover:bg-[#F0DDA9] text-[#08090D] font-semibold text-xs flex items-center gap-1.5 transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Qohum əlavə et
                </button>

                <button
                  type="button"
                  onClick={() => onFocusOnMap(person.id)}
                  className="px-3 py-2 rounded-xl bg-[#111319] border border-[#292B31] hover:border-[#D6B66D]/50 text-xs text-[#F5F5F5] flex items-center gap-1.5 transition-colors"
                >
                  <Crosshair className="w-3.5 h-3.5 text-[#D6B66D]" />
                  Xəritədə fokusla
                </button>

                {!person.isRoot && (
                  <button
                    type="button"
                    onClick={() => setRootPerson(person.id)}
                    className="px-3 py-2 rounded-xl bg-[#111319] border border-[#292B31] hover:border-[#D6B66D]/50 text-xs text-[#F5F5F5] flex items-center gap-1.5 transition-colors"
                  >
                    <Compass className="w-3.5 h-3.5 text-[#D6B66D]" />
                    Mərkəz profil et
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setEditingVital((v) => !v)}
                  className="px-3 py-2 rounded-xl bg-[#111319] border border-[#292B31] hover:border-[#D6B66D]/50 text-xs text-[#F5F5F5] flex items-center gap-1.5 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#D6B66D]" />
                  Redaktə
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmDeletePerson(true)}
                  title="Profili sil"
                  className="ml-auto p-2 rounded-xl bg-black/30 border border-white/10 hover:border-red-500/50 text-[#999BA3] hover:text-red-400 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Inline Vital Info Editor */}
              {editingVital && (
                <form
                  onSubmit={handleSaveVital}
                  className="mt-5 p-4 rounded-2xl bg-[#111319] border border-[#D6B66D]/40 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#999BA3] mb-1">Ad</label>
                      <input
                        required
                        value={vFirstName}
                        onChange={(e) => setVFirstName(e.target.value)}
                        className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#999BA3] mb-1">Soyad</label>
                      <input
                        required
                        value={vLastName}
                        onChange={(e) => setVLastName(e.target.value)}
                        className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#999BA3] mb-1">Ata adı</label>
                      <input
                        value={vPatronymic}
                        onChange={(e) => setVPatronymic(e.target.value)}
                        className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#999BA3] mb-1">Doğum tarixi</label>
                      <input
                        type="date"
                        value={vBirthDate}
                        onChange={(e) => setVBirthDate(e.target.value)}
                        className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#999BA3] mb-1">Doğulduğu yer</label>
                      <input
                        value={vBirthPlace}
                        onChange={(e) => setVBirthPlace(e.target.value)}
                        className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#999BA3] mb-1">Yaşadığı yer</label>
                      <input
                        value={vResidence}
                        onChange={(e) => setVResidence(e.target.value)}
                        className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-xs text-[#999BA3]">
                      <input
                        type="checkbox"
                        checked={vIsDeceased}
                        onChange={(e) => setVIsDeceased(e.target.checked)}
                        className="accent-[#D6B66D]"
                      />
                      Vəfat edib
                    </label>
                    {vIsDeceased && (
                      <input
                        type="date"
                        value={vDeathDate}
                        onChange={(e) => setVDeathDate(e.target.value)}
                        className="rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-1.5 text-xs text-[#F5F5F5]"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#999BA3] mb-1">Qısa bioqrafiya</label>
                    <textarea
                      rows={2}
                      value={vShortBio}
                      onChange={(e) => setVShortBio(e.target.value)}
                      className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingVital(false)}
                      className="px-3 py-1.5 rounded-xl border border-[#292B31] text-xs text-[#999BA3]"
                    >
                      Ləğv et
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-xl bg-[#D6B66D] text-[#08090D] text-xs font-semibold flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Yadda saxla
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Navigation Tabs */}
            <div className="sticky top-0 z-20 bg-[#111319]/95 backdrop-blur-md border-b border-[#292B31] px-4 flex items-center gap-1 overflow-x-auto">
              {(
                [
                  { id: 'story', label: 'Həyat Hekayəsi', icon: BookOpen },
                  { id: 'timeline', label: `Xronologiya (${personEvents.length})`, icon: Calendar },
                  { id: 'media', label: `Foto və Video (${personMedia.length})`, icon: ImageIcon },
                  { id: 'voice', label: `Səs (${personAudio.length})`, icon: Mic },
                  { id: 'letters', label: `Məktublar (${personLetters.length})`, icon: Mail }
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-3 px-3 text-xs font-medium flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
                      active
                        ? 'border-[#D6B66D] text-[#F0DDA9]'
                        : 'border-transparent text-[#999BA3] hover:text-[#F5F5F5]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="p-6 space-y-6">
              {/* TAB 1: LIFE STORY & FAMILY CONNECTIONS */}
              {activeTab === 'story' && (
                <>
                  {/* Direct Family Connections & Edge Manager */}
                  <div className="rounded-2xl bg-[#17191F] border border-[#292B31] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs uppercase tracking-[0.18em] text-[#D6B66D] font-semibold">
                        Yaxın Qohumluq Əlaqələri
                      </h3>
                      <button
                        type="button"
                        onClick={() => setManagingEdges((v) => !v)}
                        className="text-[11px] text-[#999BA3] hover:text-[#F0DDA9] underline"
                      >
                        {managingEdges ? 'Bağla' : 'Əlaqələri idarə et'}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {parents.map(({ parent, edge }) => (
                        <button
                          key={`p_${edge.id}`}
                          type="button"
                          onClick={() => onSelectPerson(parent.id)}
                          className="px-3 py-1.5 rounded-xl bg-[#111319] border border-[#292B31] hover:border-[#D6B66D]/50 text-xs flex items-center gap-2"
                        >
                          <span className="text-[#D6B66D]">
                            {parent.gender === 'female' ? 'Ana' : 'Ata'}
                            {edge.parentSubtype === 'adoptive'
                              ? ' (övladlığa)'
                              : edge.parentSubtype === 'step'
                                ? ' (ögey)'
                                : ''}
                            :
                          </span>
                          <span className="text-[#F5F5F5] font-medium">
                            {parent.firstName} {parent.lastName}
                          </span>
                        </button>
                      ))}

                      {spouses.map(({ spouse, edge }) => (
                        <button
                          key={`s_${edge.id}`}
                          type="button"
                          onClick={() => onSelectPerson(spouse.id)}
                          className="px-3 py-1.5 rounded-xl bg-[#111319] border border-[#292B31] hover:border-[#D6B66D]/50 text-xs flex items-center gap-2"
                        >
                          <span className="text-[#F0DDA9]">Həyat yoldaşı:</span>
                          <span className="text-[#F5F5F5] font-medium">
                            {spouse.firstName} {spouse.lastName}
                          </span>
                        </button>
                      ))}

                      {siblings.map((sib) => (
                        <button
                          key={`sib_${sib.id}`}
                          type="button"
                          onClick={() => onSelectPerson(sib.id)}
                          className="px-3 py-1.5 rounded-xl bg-[#111319] border border-[#292B31] hover:border-[#D6B66D]/50 text-xs flex items-center gap-2"
                        >
                          <span className="text-[#999BA3]">
                            {sib.gender === 'female' ? 'Bacı:' : 'Qardaş:'}
                          </span>
                          <span className="text-[#F5F5F5] font-medium">
                            {sib.firstName} {sib.lastName}
                          </span>
                        </button>
                      ))}

                      {children.map(({ child, edge }) => (
                        <button
                          key={`c_${edge.id}`}
                          type="button"
                          onClick={() => onSelectPerson(child.id)}
                          className="px-3 py-1.5 rounded-xl bg-[#111319] border border-[#292B31] hover:border-[#D6B66D]/50 text-xs flex items-center gap-2"
                        >
                          <span className="text-[#D6B66D]">
                            {child.gender === 'female' ? 'Qız:' : 'Oğul:'}
                          </span>
                          <span className="text-[#F5F5F5] font-medium">
                            {child.firstName} {child.lastName}
                          </span>
                        </button>
                      ))}

                      {parents.length === 0 &&
                        spouses.length === 0 &&
                        siblings.length === 0 &&
                        children.length === 0 && (
                          <span className="text-xs text-[#999BA3]">
                            Hələlik birbaşa əlaqə yoxdur. “Qohum əlavə et” düyməsi ilə əlavə edin.
                          </span>
                        )}
                    </div>

                    {/* Edge Editor: Change subtype or delete wrong link without deleting profiles */}
                    {managingEdges && incidentEdges.length > 0 && (
                      <div className="pt-3 border-t border-[#292B31] space-y-2">
                        <div className="text-[11px] text-[#999BA3]">
                          Yanlış yaradılmış əlaqə xəttini silə və ya valideynlik növünü dəyişə bilərsiniz (profillər silinmir):
                        </div>
                        {incidentEdges.map((edge) => {
                          const otherId = edge.fromId === person.id ? edge.toId : edge.fromId;
                          const other = graph.personMap.get(otherId);
                          if (!other) return null;
                          const desc =
                            edge.type === 'spouse'
                              ? `Evlilik əlaqəsi ↔ ${other.firstName} ${other.lastName}`
                              : edge.type === 'parent-child'
                                ? edge.fromId === person.id
                                  ? `Valideyn → ${other.firstName} ${other.lastName}`
                                  : `Övlad ← ${other.firstName} ${other.lastName}`
                                : `Qohumluq əlaqəsi ↔ ${other.firstName} ${other.lastName}`;

                          return (
                            <div
                              key={edge.id}
                              className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#08090D] border border-[#292B31]"
                            >
                              <span className="text-xs text-[#F5F5F5]">{desc}</span>
                              <div className="flex items-center gap-2">
                                {edge.type === 'parent-child' && (
                                  <select
                                    value={edge.parentSubtype || 'biological'}
                                    onChange={(ev) =>
                                      db.relationships.update(edge.id, {
                                        parentSubtype: ev.target.value as ParentSubtype
                                      })
                                    }
                                    className="rounded-lg bg-[#17191F] border border-[#292B31] px-2 py-1 text-[11px] text-[#F0DDA9]"
                                  >
                                    <option value="biological">Bioloji</option>
                                    <option value="adoptive">Övladlığa götürən</option>
                                    <option value="step">Ögey</option>
                                  </select>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setEdgeToDelete(edge)}
                                  title="Əlaqəni sil"
                                  className="px-2 py-1 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 text-[11px] flex items-center gap-1"
                                >
                                  <Link2Off className="w-3 h-3" />
                                  Əlaqəni sil
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 8 Structured Life Story Chapters */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif text-xl font-semibold text-[#F5F5F5]">
                        Həyat Hekayəsi Fəsilləri
                      </h3>
                      <span className="text-xs text-[#999BA3]">
                         İstənilən bölməyə toxunaraq yazın
                      </span>
                    </div>

                    {LIFE_STORY_SECTIONS.map((sec) => {
                      const val = person.lifeStory?.[sec.key] || '';
                      const isEditing = editingStoryKey === sec.key;

                      return (
                        <div
                          key={sec.key}
                          className="rounded-2xl bg-[#17191F] border border-[#292B31] p-4 transition-colors hover:border-[#D6B66D]/30"
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <h4 className="font-serif text-lg font-medium text-[#F0DDA9]">
                              {sec.title}
                            </h4>
                            {!isEditing && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStoryKey(sec.key);
                                  setStoryDraft(val);
                                }}
                                className="text-xs text-[#999BA3] hover:text-[#D6B66D] flex items-center gap-1"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                {val ? 'Düzəliş et' : 'Əlavə et'}
                              </button>
                            )}
                          </div>

                          {isEditing ? (
                            <div className="space-y-2.5">
                              <textarea
                                rows={4}
                                value={storyDraft}
                                onChange={(e) => setStoryDraft(e.target.value)}
                                placeholder={sec.placeholder}
                                className="w-full rounded-xl bg-[#08090D] border border-[#D6B66D]/50 p-3 text-sm text-[#F5F5F5] focus:outline-none leading-relaxed"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingStoryKey(null)}
                                  className="px-3 py-1.5 rounded-xl border border-[#292B31] text-xs text-[#999BA3]"
                                >
                                  Ləğv et
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveStoryChapter(sec.key)}
                                  className="px-4 py-1.5 rounded-xl bg-[#D6B66D] text-[#08090D] text-xs font-semibold"
                                >
                                  Yadda saxla
                                </button>
                              </div>
                            </div>
                          ) : val ? (
                            <p className="text-sm text-[#F5F5F5]/90 leading-relaxed whitespace-pre-line">
                              {val}
                            </p>
                          ) : (
                            <p
                              onClick={() => {
                                setEditingStoryKey(sec.key);
                                setStoryDraft('');
                              }}
                              className="text-xs text-[#999BA3]/65 italic cursor-pointer"
                            >
                              {sec.placeholder}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* TAB 2: PERSONAL TIMELINE */}
              {activeTab === 'timeline' && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-serif text-xl font-semibold text-[#F5F5F5]">
                        Həyat Xronologiyası
                      </h3>
                      <p className="text-xs text-[#999BA3]">
                        İllər üzrə mühüm mərhələlər, nailiyyətlər və xatirələr
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEventId(null);
                        setTlYear('');
                        setTlFullDate('');
                        setTlTitle('');
                        setTlDesc('');
                        setShowAddTimeline((v) => !v);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#D6B66D] text-[#08090D] text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Hadisə əlavə et
                    </button>
                  </div>

                  {showAddTimeline && (
                    <form
                      onSubmit={handleSaveTimelineEvent}
                      className="p-4 rounded-2xl bg-[#17191F] border border-[#D6B66D]/40 space-y-3"
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] text-[#999BA3] mb-1">İl *</label>
                          <input
                            required
                            type="number"
                            value={tlYear}
                            onChange={(e) => setTlYear(e.target.value)}
                            placeholder="2015"
                            className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#999BA3] mb-1">Tam tarix</label>
                          <input
                            type="date"
                            value={tlFullDate}
                            onChange={(e) => setTlFullDate(e.target.value)}
                            className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-[11px] text-[#999BA3] mb-1">Kateqoriya</label>
                          <select
                            value={tlCat}
                            onChange={(e) => setTlCat(e.target.value as TimelineCategory)}
                            className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                          >
                            <option value="birth">Doğum</option>
                            <option value="education">Təhsil</option>
                            <option value="career">Peşə fəaliyyəti</option>
                            <option value="family">Ailə hadisəsi</option>
                            <option value="achievement">Nailiyyət</option>
                            <option value="migration">Köç / Səfər</option>
                            <option value="memory">Xatirə</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#999BA3] mb-1">Hadisənin adı *</label>
                        <input
                          required
                          value={tlTitle}
                          onChange={(e) => setTlTitle(e.target.value)}
                          placeholder="Məs: Universitetə qəbul oldu"
                          className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#999BA3] mb-1">Açıqlama</label>
                        <textarea
                          rows={2}
                          value={tlDesc}
                          onChange={(e) => setTlDesc(e.target.value)}
                          className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#999BA3] mb-1">
                          Fotoşəkil əlavə et (istəyə bağlı)
                        </label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => setTlPhotoFile(e.target.files?.[0] || null)}
                          className="text-xs text-[#999BA3]"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddTimeline(false)}
                          className="px-3 py-1.5 rounded-xl border border-[#292B31] text-xs text-[#999BA3]"
                        >
                          Ləğv et
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded-xl bg-[#D6B66D] text-[#08090D] text-xs font-semibold"
                        >
                          {editingEventId ? 'Yenilə' : 'Əlavə et'}
                        </button>
                      </div>
                    </form>
                  )}

                  {personEvents.length === 0 ? (
                    <div className="p-8 text-center rounded-2xl bg-[#17191F] border border-[#292B31] text-xs text-[#999BA3]">
                      Bu profil üçün hələ xronoloji hadisə əlavə edilməyib.
                    </div>
                  ) : (
                    <div className="relative pl-6 border-l border-[#D6B66D]/35 space-y-5">
                      {personEvents.map((ev) => (
                        <div key={ev.id} className="relative group">
                          <span className="absolute -left-[29px] top-1.5 w-3 h-3 rounded-full bg-[#08090D] border-2 border-[#D6B66D]" />
                          <div className="p-4 rounded-2xl bg-[#17191F] border border-[#292B31] hover:border-[#D6B66D]/35 transition-colors">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="font-serif text-lg font-bold text-[#D6B66D]">
                                  {ev.year}
                                </span>
                                {ev.fullDate && (
                                  <span className="ml-2 text-[11px] text-[#999BA3]">
                                    ({ev.fullDate})
                                  </span>
                                )}
                                <h4 className="text-sm font-semibold text-[#F5F5F5] mt-0.5">
                                  {ev.title}
                                </h4>
                              </div>
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingEventId(ev.id);
                                    setTlYear(String(ev.year));
                                    setTlFullDate(ev.fullDate || '');
                                    setTlTitle(ev.title);
                                    setTlDesc(ev.description || '');
                                    setTlCat(ev.category);
                                    setShowAddTimeline(true);
                                  }}
                                  className="p-1 text-[#999BA3] hover:text-[#F0DDA9]"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => db.timelineEvents.delete(ev.id)}
                                  className="p-1 text-[#999BA3] hover:text-red-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            {ev.description && (
                              <p className="mt-1.5 text-xs text-[#999BA3] leading-relaxed">
                                {ev.description}
                              </p>
                            )}
                            <TimelineEventMediaThumb mediaId={ev.mediaId} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: PHOTO & VIDEO ARCHIVE */}
              {activeTab === 'media' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-xl font-semibold text-[#F5F5F5]">
                        Foto və Video Albomlar
                      </h3>
                      <p className="text-xs text-[#999BA3]">
                        Orijinal keyfiyyətdə IndexedDB Blob yaddaşında saxlanılır
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowMediaUpload((v) => !v)}
                      className="px-3.5 py-2 rounded-xl bg-[#D6B66D] text-[#08090D] text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Foto / Video yüklə
                    </button>
                  </div>

                  {/* Album Filter Chips */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {['Hamısı', ...ALBUM_CATEGORIES].map((alb) => (
                      <button
                        key={alb}
                        type="button"
                        onClick={() => setSelectedAlbumFilter(alb)}
                        className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap border transition-colors ${
                          selectedAlbumFilter === alb
                            ? 'bg-[#D6B66D]/20 border-[#D6B66D] text-[#F0DDA9]'
                            : 'bg-[#17191F] border-[#292B31] text-[#999BA3] hover:text-[#F5F5F5]'
                        }`}
                      >
                        {alb}
                      </button>
                    ))}
                  </div>

                  {showMediaUpload && (
                    <form
                      onSubmit={handleUploadMediaItem}
                      className="p-4 rounded-2xl bg-[#17191F] border border-[#D6B66D]/40 space-y-3"
                    >
                      <div>
                        <label className="block text-[11px] text-[#999BA3] mb-1">
                          Fotoşəkil və ya Video faylı seçin *
                        </label>
                        <input
                          required
                          type="file"
                          accept="image/*,video/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            setMediaFile(f);
                            if (f && !mediaTitle) {
                              setMediaTitle(f.name.replace(/\.[^.]+$/, ''));
                            }
                          }}
                          className="text-xs text-[#F5F5F5]"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] text-[#999BA3] mb-1">Başlıq</label>
                          <input
                            value={mediaTitle}
                            onChange={(e) => setMediaTitle(e.target.value)}
                            placeholder="Məs: Məzuniyyət günü"
                            className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#999BA3] mb-1">Albom</label>
                          <select
                            value={mediaAlbum}
                            onChange={(e) => setMediaAlbum(e.target.value as AlbumCategory)}
                            className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                          >
                            {ALBUM_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#999BA3] mb-1">Tarix</label>
                          <input
                            type="date"
                            value={mediaDate}
                            onChange={(e) => setMediaDate(e.target.value)}
                            className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#999BA3] mb-1">Açıqlama</label>
                        <textarea
                          rows={2}
                          value={mediaDesc}
                          onChange={(e) => setMediaDesc(e.target.value)}
                          placeholder="Şəklin tarixçəsi, çəkildiyi məkan və xatirə..."
                          className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowMediaUpload(false)}
                          className="px-3 py-1.5 rounded-xl border border-[#292B31] text-xs text-[#999BA3]"
                        >
                          Ləğv et
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded-xl bg-[#D6B66D] text-[#08090D] text-xs font-semibold"
                        >
                          Arxivə əlavə et
                        </button>
                      </div>
                    </form>
                  )}

                  {filteredMedia.length === 0 ? (
                    <div className="p-8 text-center rounded-2xl bg-[#17191F] border border-[#292B31] text-xs text-[#999BA3]">
                      Seçilmiş albomda hələ foto və ya video yoxdur.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {filteredMedia.map((item) => (
                        <MediaCardPreview
                          key={item.id}
                          item={item}
                          onOpenLightbox={(it, url) => setLightboxData({ item: it, url })}
                          onDelete={(id) => db.media.delete(id)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: VOICE RECORDINGS */}
              {activeTab === 'voice' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-[#F5F5F5]">
                      Səs Yaddaşı
                    </h3>
                    <p className="text-xs text-[#999BA3]">
                      Gələcək nəsillərin bu insanın doğma səsini eşitməsi üçün səs yazın və ya yükləyin
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#17191F] border border-[#292B31] space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        value={voiceTitle}
                        onChange={(e) => setVoiceTitle(e.target.value)}
                        placeholder="Səs yazısının başlığı (məs: Uşaqlıq xatirəsi)"
                        className="rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                      />
                      <input
                        value={voiceNote}
                        onChange={(e) => setVoiceNote(e.target.value)}
                        placeholder="Qısa qeyd (istəyə bağlı)"
                        className="rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {!isRecording ? (
                        <button
                          type="button"
                          onClick={startRecordingVoice}
                          className="px-4 py-2.5 rounded-xl bg-[#D6B66D] hover:bg-[#F0DDA9] text-[#08090D] text-xs font-semibold flex items-center gap-2"
                        >
                          <Mic className="w-4 h-4" />
                          Mikrofonla Səs Yaz
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={stopRecordingVoice}
                          className="px-4 py-2.5 rounded-xl bg-red-500 text-white text-xs font-semibold flex items-center gap-2 animate-pulse"
                        >
                          <Square className="w-3.5 h-3.5 fill-current" />
                          Dayandır və Saxla ({recordSeconds} san.)
                        </button>
                      )}

                      <label className="px-4 py-2.5 rounded-xl bg-[#111319] border border-[#292B31] hover:border-[#D6B66D]/50 text-xs text-[#F5F5F5] flex items-center gap-2 cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#D6B66D]" />
                        Səs faylı yüklə
                        <input
                          type="file"
                          accept="audio/*"
                          onChange={handleUploadAudioFile}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {recorderError && (
                      <p className="text-xs text-amber-300/90">{recorderError}</p>
                    )}
                  </div>

                  {personAudio.length === 0 ? (
                    <div className="p-8 text-center rounded-2xl bg-[#17191F] border border-[#292B31] text-xs text-[#999BA3]">
                      Hələ səs yazısı əlavə edilməyib.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {personAudio.map((item) => (
                        <AudioMemoryRow
                          key={item.id}
                          item={item}
                          onDelete={(id) => db.media.delete(id)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: LETTERS TO FUTURE GENERATIONS */}
              {activeTab === 'letters' && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-xl font-semibold text-[#F5F5F5]">
                        Gələcəyə Məktublar və Qeydlər
                      </h3>
                      <p className="text-xs text-[#999BA3]">
                        Müəyyən tarixə, hadisəyə və ya konkret ailə üzvünə ünvanlanan əмаnət sözlər
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowLetterForm((v) => !v)}
                      className="px-3.5 py-2 rounded-xl bg-[#D6B66D] text-[#08090D] text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Məktub yaz
                    </button>
                  </div>

                  {showLetterForm && (
                    <form
                      onSubmit={handleSaveLetter}
                      className="p-4 rounded-2xl bg-[#17191F] border border-[#D6B66D]/40 space-y-3"
                    >
                      <div>
                        <label className="block text-[11px] text-[#999BA3] mb-1">Məktubun başlığı *</label>
                        <input
                          required
                          value={letterTitle}
                          onChange={(e) => setLetterTitle(e.target.value)}
                          placeholder="Məs: Nəvələrimə həyat dərsləri"
                          className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] text-[#999BA3] mb-1">
                            Ünvanlanan ailə üzvü
                          </label>
                          <select
                            value={letterRecipientId}
                            onChange={(e) => setLetterRecipientId(e.target.value)}
                            className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                          >
                            <option value="">Bütün gələcək nəsillərə</option>
                            {people
                              .filter((p) => p.id !== person.id)
                              .map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.firstName} {p.lastName}
                                </option>
                              ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#999BA3] mb-1">
                            Oxunma tarixi
                          </label>
                          <input
                            type="date"
                            value={letterTargetDate}
                            onChange={(e) => setLetterTargetDate(e.target.value)}
                            className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#999BA3] mb-1">
                            Aid olduğu hadisə
                          </label>
                          <input
                            value={letterOccasion}
                            onChange={(e) => setLetterOccasion(e.target.value)}
                            placeholder="Məs: Toy günü, 18 yaş"
                            className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#999BA3] mb-1">Məktubun mətni *</label>
                        <textarea
                          required
                          rows={5}
                          value={letterContent}
                          onChange={(e) => setLetterContent(e.target.value)}
                          placeholder="Gələcəkdə bu sətirləri oxuyacaq doğmalarınıza ürək sözləriniz..."
                          className="w-full rounded-xl bg-[#08090D] border border-[#292B31] p-3 text-sm text-[#F5F5F5] leading-relaxed"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowLetterForm(false)}
                          className="px-3 py-1.5 rounded-xl border border-[#292B31] text-xs text-[#999BA3]"
                        >
                          Ləğv et
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded-xl bg-[#D6B66D] text-[#08090D] text-xs font-semibold"
                        >
                          Məktubu qoru
                        </button>
                      </div>
                    </form>
                  )}

                  {personLetters.length === 0 ? (
                    <div className="p-8 text-center rounded-2xl bg-[#17191F] border border-[#292B31] text-xs text-[#999BA3]">
                      Bu profil üzrə hələ məktub və ya xüsusi qeyd yazılmayıb.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {personLetters.map((lt) => {
                        const author = graph.personMap.get(lt.authorPersonId);
                        const recipient = lt.recipientPersonId
                          ? graph.personMap.get(lt.recipientPersonId)
                          : undefined;

                        return (
                          <div
                            key={lt.id}
                            className="p-5 rounded-2xl bg-gradient-to-br from-[#191B22] to-[#111319] border border-[#D6B66D]/30 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#D6B66D]">
                                  {lt.occasion && (
                                    <span className="px-2 py-0.5 rounded-full bg-[#D6B66D]/15">
                                      {lt.occasion}
                                    </span>
                                  )}
                                  {lt.targetDate && <span>Tarix: {lt.targetDate}</span>}
                                </div>
                                <h4 className="font-serif text-xl font-semibold text-[#F5F5F5] mt-1">
                                  {lt.title}
                                </h4>
                              </div>
                              <button
                                type="button"
                                onClick={() => db.letters.delete(lt.id)}
                                className="text-[#999BA3] hover:text-red-400 p-1"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <p className="text-sm text-[#F5F5F5]/90 leading-relaxed whitespace-pre-line font-serif text-[16px]">
                              {lt.content}
                            </p>

                            <div className="pt-2 border-t border-[#292B31] flex flex-wrap items-center justify-between text-xs text-[#999BA3]">
                              <span>
                                Müəllif:{' '}
                                <strong className="text-[#F0DDA9] font-medium">
                                  {author ? `${author.firstName} ${author.lastName}` : 'Naməlum'}
                                </strong>
                              </span>
                              <span>
                                Ünvan:{' '}
                                <strong className="text-[#F5F5F5] font-medium">
                                  {recipient
                                    ? `${recipient.firstName} ${recipient.lastName}`
                                    : 'Gələcək nəsillər'}
                                </strong>
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Fullscreen Media Lightbox */}
      {lightboxData && (
        <div
          onClick={() => setLightboxData(null)}
          className="fixed inset-0 z-[90] bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full flex flex-col items-center gap-4"
          >
            <div className="w-full flex items-center justify-between text-[#F5F5F5]">
              <div>
                <h4 className="font-serif text-xl font-semibold">{lightboxData.item.title}</h4>
                {lightboxData.item.date && (
                  <span className="text-xs text-[#D6B66D]">{lightboxData.item.date}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightboxData(null)}
                className="p-2 rounded-full bg-[#17191F] text-[#F5F5F5]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {lightboxData.item.type === 'video' ? (
              <video
                controls
                autoPlay
                src={lightboxData.url}
                className="max-h-[75vh] w-auto rounded-2xl border border-[#292B31]"
              />
            ) : (
              <img
                src={lightboxData.url}
                alt={lightboxData.item.title}
                className="max-h-[75vh] w-auto object-contain rounded-2xl border border-[#292B31]"
              />
            )}

            {lightboxData.item.description && (
              <p className="text-sm text-[#999BA3] text-center max-w-2xl">
                {lightboxData.item.description}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Safe Confirm Delete Person */}
      <ConfirmDialog
        open={confirmDeletePerson}
        title={`${person.firstName} ${person.lastName} profilini silmək istəyirsiniz?`}
        description="Bu əməliyyat yalnız seçilmiş şəxsin profilini və birbaşa əlaqə xətlərini siləcək. Digər ailə üzvlərinin profilləri avtomatik silinməyəcək və olduğu kimi qorunacaq."
        confirmLabel="Profili Sil"
        onCancel={() => setConfirmDeletePerson(false)}
        onConfirm={async () => {
          const idToDelete = person.id;
          setConfirmDeletePerson(false);
          onClose();
          await deletePersonSafely(idToDelete);
        }}
      />

      {/* Safe Confirm Delete Relationship Edge */}
      <ConfirmDialog
        open={Boolean(edgeToDelete)}
        title="Qohumluq əlaqəsini silmək istəyirsiniz?"
        description="Hər iki insanın profili və xatirələri qorunacaq; yalnız onlar arasındakı bu əlaqə xətti silinəcək."
        confirmLabel="Əlaqəni Sil"
        onCancel={() => setEdgeToDelete(null)}
        onConfirm={async () => {
          if (edgeToDelete) {
            await db.relationships.delete(edgeToDelete.id);
          }
          setEdgeToDelete(null);
        }}
      />
    </>
  );
};
