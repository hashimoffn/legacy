export type Gender = 'male' | 'female' | 'other';

export type LineageSide = 'center' | 'paternal' | 'maternal' | 'descendant' | 'affinal';

export type ParentSubtype = 'biological' | 'adoptive' | 'step';

export type SpouseStatus = 'married' | 'late-spouse' | 'divorced';

export type AlbumCategory =
  | 'Uşaqlıq'
  | 'Məktəb illəri'
  | 'Universitet'
  | 'Ailə'
  | 'Səyahətlər'
  | 'İş həyatı'
  | 'Xüsusi günlər'
  | 'Digər';

export const ALBUM_CATEGORIES: AlbumCategory[] = [
  'Uşaqlıq',
  'Məktəb illəri',
  'Universitet',
  'Ailə',
  'Səyahətlər',
  'İş həyatı',
  'Xüsusi günlər',
  'Digər'
];

export interface LifeStoryChapters {
  childhood: string;       // Uşaqlıq illəri
  education: string;       // Təhsil həyatı
  career: string;          // İş və peşə fəaliyyəti
  familyLife: string;      // Ailə həyatı
  milestoneEvents: string; // Əhəmiyyətli hadisələr
  achievements: string;    // Nailiyyətlər
  reflections: string;     // Şəxsi düşüncələr
  hobbies: string;         // Maraqlar və hobbilər
}

export const LIFE_STORY_SECTIONS: {
  key: keyof LifeStoryChapters;
  title: string;
  placeholder: string;
}[] = [
  {
    key: 'childhood',
    title: 'Uşaqlıq illəri',
    placeholder: 'Doğulduğu ev, uşaqlıq xatirələri, ilk dostluqlar və böyüdüyü mühit...'
  },
  {
    key: 'education',
    title: 'Təhsil həyatı',
    placeholder: 'Oxuduğu məktəb, universitet illəri, müəllimləri və sevimli sahələri...'
  },
  {
    key: 'career',
    title: 'İş və peşə fəaliyyəti',
    placeholder: 'Seçdiyi sənət, çalışdığı yerlər, peşəkar yolu və zəhməti...'
  },
  {
    key: 'familyLife',
    title: 'Ailə həyatı',
    placeholder: 'Evlilik hekayəsi, övladları, ailə ənənələri və ev ocağı...'
  },
  {
    key: 'milestoneEvents',
    title: 'Əhəmiyyətli hadisələr',
    placeholder: 'Həyatını dəyişən dönüş nöqtələri, tarixi anlar və səfərlər...'
  },
  {
    key: 'achievements',
    title: 'Nailiyyətlər',
    placeholder: 'Qazandığı uğurlar, yaratdığı əsərlər və qürur duyduğu işlər...'
  },
  {
    key: 'reflections',
    title: 'Şəxsi düşüncələr və həyat fəlsəfəsi',
    placeholder: 'Həyata baxışı, gələcək nəsillərə ötürmək istədiyi dəyərlər...'
  },
  {
    key: 'hobbies',
    title: 'Maraqlar və hobbilər',
    placeholder: 'Musiqi, ədəbiyyat, bağçılıq, sənətkarlıq, səyahət və digər maraqları...'
  }
];

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  patronymic?: string; // Ata adı
  gender: Gender;
  birthDate?: string;  // YYYY-MM-DD or YYYY
  birthPlace?: string;
  residence?: string;
  deathDate?: string;
  isDeceased?: boolean;
  shortBio?: string;
  lifeStory: LifeStoryChapters;
  portraitMediaId?: string;
  isRoot?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type RelationshipEdgeType = 'parent-child' | 'spouse' | 'sibling' | 'custom';

export interface Relationship {
  id: string;
  type: RelationshipEdgeType;
  /**
   * For 'parent-child': fromId = parent, toId = child
   * For 'spouse': partner1 <-> partner2
   * For 'sibling': sibling1 <-> sibling2
   * For 'custom': anchor <-> target with custom labels & generation offset
   */
  fromId: string;
  toId: string;
  parentSubtype?: ParentSubtype;
  spouseStatus?: SpouseStatus;
  marriageDate?: string;
  customLabelFromTo?: string; // How toId relates to fromId (e.g. "Əmi")
  customLabelToFrom?: string; // How fromId relates to toId (e.g. "Qardaşoğlu")
  sideHint?: 'paternal' | 'maternal';
  generationOffset?: number;  // toId generation minus fromId generation
  note?: string;
  createdAt: string;
}

export type MediaType = 'portrait' | 'photo' | 'video' | 'audio';

export interface MediaItem {
  id: string;
  personId: string;
  type: MediaType;
  album?: AlbumCategory;
  title: string;
  description?: string;
  date?: string;
  mimeType: string;
  fileName: string;
  size: number;
  durationSeconds?: number;
  blob: Blob;
  createdAt: string;
}

export type TimelineCategory =
  | 'birth'
  | 'education'
  | 'career'
  | 'family'
  | 'achievement'
  | 'migration'
  | 'memory'
  | 'other';

export interface TimelineEvent {
  id: string;
  personId: string;
  year: number;
  fullDate?: string;
  title: string;
  description?: string;
  category: TimelineCategory;
  mediaId?: string;
  createdAt: string;
}

export interface FutureLetter {
  id: string;
  authorPersonId: string;
  recipientPersonId?: string;
  targetDate?: string;
  occasion?: string;
  title: string;
  content: string;
  createdAt: string;
}

export interface HistoryChapter {
  id: string;
  title: string;
  period?: string;
  content: string;
  relatedPersonIds: string[];
}

export interface MigrationRecord {
  id: string;
  yearRange: string;
  fromPlace: string;
  toPlace: string;
  description: string;
}

export interface FamilyHistoryDoc {
  id: 'main';
  familyName: string;
  subtitle: string;
  motto: string;
  oldestAncestorSummary: string;
  firstGenerationSummary: string;
  settlements: string[];
  migrations: MigrationRecord[];
  chapters: HistoryChapter[];
  updatedAt: string;
}

export interface ResolvedKinship {
  personId: string;
  label: string;          // e.g. "Ata babası", "Əmioğlu", "Özü"
  categoryGroup: string;  // e.g. "Birinci dərəcəli", "Ata tərəfi", "Ana tərəfi", "Gələcək nəsillər"
  side: LineageSide;
  generation: number;     // 0 = root generation, -1 = parents, -2 = grandparents, +1 = children...
  generationLabel: string;
  isPrimary: boolean;
  distance: number;
}

export type KinshipCode =
  | 'mother'
  | 'father'
  | 'son'
  | 'daughter'
  | 'brother'
  | 'sister'
  | 'spouse'
  | 'paternal_grandfather'
  | 'paternal_grandmother'
  | 'emi'
  | 'bibi'
  | 'emioglu'
  | 'emiqizi'
  | 'bibioglu'
  | 'bibiqizi'
  | 'maternal_grandfather'
  | 'maternal_grandmother'
  | 'dayi'
  | 'xala'
  | 'dayioglu'
  | 'dayiqizi'
  | 'xalaoglu'
  | 'xalaqizi'
  | 'grandson'
  | 'granddaughter'
  | 'distant_relative';

export type NavSection = 'map' | 'people' | 'timeline' | 'archives';
