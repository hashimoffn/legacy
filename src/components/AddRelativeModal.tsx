import React, { useEffect, useMemo, useState } from 'react';
import { Camera, Link2, UserPlus, X } from 'lucide-react';
import { createEmptyLifeStory, db, generateId, savePortraitBlob } from '../db/database';
import {
  buildGraphLookup,
  connectRelativeInGraph,
  KINSHIP_OPTIONS
} from '../utils/kinshipEngine';
import type {
  Gender,
  KinshipCode,
  ParentSubtype,
  Person,
  Relationship,
  SpouseStatus
} from '../types/family';

interface AddRelativeModalProps {
  open: boolean;
  initialAnchorId?: string;
  people: Person[];
  relationships: Relationship[];
  onClose: () => void;
  onCreatedOrLinked: (personId: string) => void;
}

export const AddRelativeModal: React.FC<AddRelativeModalProps> = ({
  open,
  initialAnchorId,
  people,
  relationships,
  onClose,
  onCreatedOrLinked
}) => {
  const [mode, setMode] = useState<'create' | 'link_existing'>('create');
  const [anchorId, setAnchorId] = useState<string>('');
  const [kinshipCode, setKinshipCode] = useState<KinshipCode>('son');
  const [existingTargetId, setExistingTargetId] = useState<string>('');

  // Form fields for new person
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [patronymic, setPatronymic] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [birthDate, setBirthDate] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [residence, setResidence] = useState('');
  const [isDeceased, setIsDeceased] = useState(false);
  const [deathDate, setDeathDate] = useState('');
  const [shortBio, setShortBio] = useState('');
  const [portraitFile, setPortraitFile] = useState<File | null>(null);
  const [portraitPreview, setPortraitPreview] = useState<string | null>(null);

  // Relationship options
  const [parentSubtype, setParentSubtype] = useState<ParentSubtype>('biological');
  const [spouseStatus, setSpouseStatus] = useState<SpouseStatus>('married');
  const [spouseChildrenMode, setSpouseChildrenMode] = useState<'biological' | 'step' | 'none'>('biological');
  const [marriageDate, setMarriageDate] = useState('');
  const [alsoLinkCoParent, setAlsoLinkCoParent] = useState(true);
  const [selectedIntermediateId, setSelectedIntermediateId] = useState<string>('');
  const [customLabel, setCustomLabel] = useState('Uzaq qohum');
  const [customSide, setCustomSide] = useState<'paternal' | 'maternal'>('paternal');
  const [customGenOffset, setCustomGenOffset] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const defaultAnchor =
      (initialAnchorId && people.find((p) => p.id === initialAnchorId)?.id) ||
      people.find((p) => p.isRoot)?.id ||
      people[0]?.id ||
      '';
    setAnchorId(defaultAnchor);
    const anchorPerson = people.find((p) => p.id === defaultAnchor);
    setLastName(anchorPerson?.lastName || '');
    setMode('create');
    setFirstName('');
    setPatronymic('');
    setBirthDate('');
    setBirthPlace('');
    setResidence('');
    setIsDeceased(false);
    setDeathDate('');
    setShortBio('');
    setPortraitFile(null);
    setPortraitPreview(null);
    setParentSubtype('biological');
    setSpouseStatus('married');
    setSpouseChildrenMode('biological');
    setMarriageDate('');
    setAlsoLinkCoParent(true);
  }, [open, initialAnchorId, people]);

  const selectedMeta = useMemo(
    () => KINSHIP_OPTIONS.find((o) => o.code === kinshipCode) || KINSHIP_OPTIONS[0],
    [kinshipCode]
  );

  // Sync default gender when kinshipCode changes
  useEffect(() => {
    if (kinshipCode === 'spouse') {
      const anchor = people.find((p) => p.id === anchorId);
      setGender(anchor?.gender === 'female' ? 'male' : 'female');
    } else {
      setGender(selectedMeta.defaultGender);
    }
  }, [kinshipCode, anchorId, people, selectedMeta.defaultGender]);

  // Portrait preview cleanup
  useEffect(() => {
    if (!portraitFile) {
      setPortraitPreview(null);
      return;
    }
    const url = URL.createObjectURL(portraitFile);
    setPortraitPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [portraitFile]);

  const graph = useMemo(() => buildGraphLookup(people, relationships), [people, relationships]);

  // Detect optional biological co-parent (strictly for biological parenthood!)
  const suggestedCoParent = useMemo(() => {
    if (!anchorId || parentSubtype !== 'biological') return undefined;
    if (kinshipCode === 'son' || kinshipCode === 'daughter') {
      const spouses = graph.spousesOf(anchorId).filter((s) => s.edge.spouseStatus !== 'divorced');
      return spouses[0]?.spouse;
    }
    if (kinshipCode === 'father') {
      return graph
        .parentsOf(anchorId)
        .find((x) => (!x.edge.parentSubtype || x.edge.parentSubtype === 'biological') && x.parent.gender === 'female')
        ?.parent;
    }
    if (kinshipCode === 'mother') {
      return graph
        .parentsOf(anchorId)
        .find((x) => (!x.edge.parentSubtype || x.edge.parentSubtype === 'biological') && x.parent.gender !== 'female')
        ?.parent;
    }
    return undefined;
  }, [anchorId, kinshipCode, parentSubtype, graph]);

  // Detect if anchor already has biological children lacking a second biological parent (when adding Həyat yoldaşı)
  const anchorSingleBioChildren = useMemo(() => {
    if (!anchorId || kinshipCode !== 'spouse') return [];
    return graph
      .childrenOf(anchorId)
      .filter(({ child, edge }) => {
        if (edge.parentSubtype && edge.parentSubtype !== 'biological') return false;
        const bioParents = graph
          .parentsOf(child.id)
          .filter((p) => !p.edge.parentSubtype || p.edge.parentSubtype === 'biological');
        return bioParents.length < 2;
      })
      .map((c) => c.child);
  }, [anchorId, kinshipCode, graph]);

  // Detect candidate intermediate relatives for cousins & grandchildren
  const intermediateCandidates = useMemo(() => {
    if (!anchorId || !selectedMeta.needsIntermediateRole) return [];
    const anchorParents = graph.parentsOf(anchorId);
    const father = anchorParents.find((p) => p.parent.gender !== 'female')?.parent;
    const mother = anchorParents.find((p) => p.parent.gender === 'female')?.parent;

    if (selectedMeta.needsIntermediateRole === 'father_uncle') {
      return father ? graph.siblingsOf(father.id).filter((s) => s.gender !== 'female') : [];
    }
    if (selectedMeta.needsIntermediateRole === 'father_aunt') {
      return father ? graph.siblingsOf(father.id).filter((s) => s.gender === 'female') : [];
    }
    if (selectedMeta.needsIntermediateRole === 'mother_uncle') {
      return mother ? graph.siblingsOf(mother.id).filter((s) => s.gender !== 'female') : [];
    }
    if (selectedMeta.needsIntermediateRole === 'mother_aunt') {
      return mother ? graph.siblingsOf(mother.id).filter((s) => s.gender === 'female') : [];
    }
    if (selectedMeta.needsIntermediateRole === 'child') {
      return graph.childrenOf(anchorId).map((c) => c.child);
    }
    return [];
  }, [anchorId, selectedMeta.needsIntermediateRole, graph]);

  useEffect(() => {
    setSelectedIntermediateId(intermediateCandidates[0]?.id || '');
  }, [intermediateCandidates]);

  if (!open) return null;

  const groupedOptions = [
    'Birinci dərəcəli ailə üzvləri',
    'Ata tərəfi',
    'Ana tərəfi',
    'Digər qohumluq əlaqələri'
  ] as const;

  const linkablePeople = people.filter((p) => p.id !== anchorId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!anchorId || submitting) return;

    setSubmitting(true);
    try {
      let targetPersonId = existingTargetId;

      if (mode === 'create') {
        if (!firstName.trim()) {
          setSubmitting(false);
          return;
        }
        const now = new Date().toISOString();
        targetPersonId = generateId('person');
        const newPerson: Person = {
          id: targetPersonId,
          firstName: firstName.trim(),
          lastName: lastName.trim() || 'Ailə üzvü',
          patronymic: patronymic.trim() || undefined,
          gender,
          birthDate: birthDate || undefined,
          birthPlace: birthPlace.trim() || undefined,
          residence: residence.trim() || undefined,
          isDeceased,
          deathDate: isDeceased && deathDate ? deathDate : undefined,
          shortBio: shortBio.trim() || undefined,
          lifeStory: createEmptyLifeStory(),
          createdAt: now,
          updatedAt: now
        };

        await db.people.add(newPerson);

        if (portraitFile) {
          await savePortraitBlob(targetPersonId, portraitFile, portraitFile.name);
        }

        // Also create an automatic birth timeline milestone if birthDate has a valid year
        if (birthDate && /^\d{4}/.test(birthDate)) {
          const year = parseInt(birthDate.slice(0, 4), 10);
          if (!Number.isNaN(year)) {
            await db.timelineEvents.add({
              id: generateId('tl'),
              personId: targetPersonId,
              year,
              fullDate: birthDate,
              title: 'Doğum',
              description: birthPlace.trim()
                ? `${birthPlace.trim()} şəhərində/kəndində dünyaya gəlmişdir.`
                : 'Dünyaya gəlmişdir.',
              category: 'birth',
              createdAt: now
            });
          }
        }
      } else {
        if (!targetPersonId) {
          setSubmitting(false);
          return;
        }
      }

      await connectRelativeInGraph({
        anchorPersonId: anchorId,
        targetPersonId,
        kinshipCode,
        parentSubtype,
        spouseStatus,
        spouseChildrenMode,
        marriageDate: marriageDate || undefined,
        alsoLinkCoParentId:
          parentSubtype === 'biological' && alsoLinkCoParent && suggestedCoParent
            ? suggestedCoParent.id
            : undefined,
        selectedIntermediateId: selectedIntermediateId || undefined,
        customLabel,
        customSide,
        customGenerationOffset: customGenOffset
      });

      onCreatedOrLinked(targetPersonId);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 bg-black/65 backdrop-blur-md overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl liquid-glass overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between bg-white/[0.03]">
          <div>
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#D6B66D]">
              Qohumluq Sistemi
            </span>
            <h2 className="font-serif text-2xl font-semibold text-[#F5F5F5]">
              Qohum Əlavə Et və ya Əlaqələndir
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#999BA3] hover:text-[#F5F5F5] hover:bg-[#292B31]/50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Mode Switcher: New Person vs Link Existing Person without duplicating */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#08090D] border border-[#292B31]">
            <button
              type="button"
              onClick={() => setMode('create')}
              className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-center gap-2 transition-all ${
                mode === 'create'
                  ? 'bg-[#D6B66D] text-[#08090D] shadow-sm'
                  : 'text-[#999BA3] hover:text-[#F5F5F5]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              Yeni Şəxs Yarat
            </button>
            <button
              type="button"
              onClick={() => setMode('link_existing')}
              className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-center gap-2 transition-all ${
                mode === 'link_existing'
                  ? 'bg-[#D6B66D] text-[#08090D] shadow-sm'
                  : 'text-[#999BA3] hover:text-[#F5F5F5]'
              }`}
            >
              <Link2 className="w-4 h-4" />
              Mövcud Profili Əlaqələndir
            </button>
          </div>

          {/* Anchor Person & Kinship Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#17191F] p-4 rounded-2xl border border-[#292B31]">
            <div>
              <label className="block text-xs text-[#999BA3] mb-1.5">
                Kimə nisbətən əlavə edilir?
              </label>
              <select
                value={anchorId}
                onChange={(e) => setAnchorId(e.target.value)}
                className="w-full rounded-xl bg-[#08090D] border border-[#292B31] focus:border-[#D6B66D] px-3 py-2.5 text-sm text-[#F5F5F5] focus:outline-none"
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.firstName} {p.lastName} {p.isRoot ? '(Mərkəz)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#999BA3] mb-1.5">
                Qohumluq əlaqəsi növü
              </label>
              <select
                value={kinshipCode}
                onChange={(e) => setKinshipCode(e.target.value as KinshipCode)}
                className="w-full rounded-xl bg-[#08090D] border border-[#D6B66D]/50 focus:border-[#D6B66D] px-3 py-2.5 text-sm text-[#F0DDA9] font-medium focus:outline-none"
              >
                {groupedOptions.map((grp) => (
                  <optgroup key={grp} label={grp}>
                    {KINSHIP_OPTIONS.filter((o) => o.group === grp).map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 text-xs text-[#999BA3] flex items-center justify-between">
              <span>{selectedMeta.description}</span>
            </div>

            {/* Parent subtype selector (Biological / Adoptive / Step) */}
            {(kinshipCode === 'father' ||
              kinshipCode === 'mother' ||
              kinshipCode === 'son' ||
              kinshipCode === 'daughter') && (
              <div className="sm:col-span-2 pt-2 border-t border-[#292B31]">
                <label className="block text-xs text-[#999BA3] mb-1.5">
                  Valideynlik əlaqəsinin növü
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'biological', label: 'Bioloji valideyn' },
                      { id: 'adoptive', label: 'Övladlığa götürən' },
                      { id: 'step', label: 'Ögey valideyn' }
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setParentSubtype(st.id)}
                      className={`py-2 px-2.5 rounded-xl text-xs border transition-colors ${
                        parentSubtype === st.id
                          ? 'bg-[#D6B66D]/15 border-[#D6B66D] text-[#F0DDA9]'
                          : 'bg-[#08090D] border-[#292B31] text-[#999BA3]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Marriage details when adding spouse */}
            {kinshipCode === 'spouse' && (
              <div className="sm:col-span-2 pt-2 border-t border-[#292B31] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#999BA3] mb-1">Evlilik statusu</label>
                    <select
                      value={spouseStatus}
                      onChange={(e) => setSpouseStatus(e.target.value as SpouseStatus)}
                      className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                    >
                      <option value="married">Evli</option>
                      <option value="late-spouse">Mərhum həyat yoldaşı</option>
                      <option value="divorced">Ayrılmış</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#999BA3] mb-1">Evlilik tarixi (istəyə bağlı)</label>
                    <input
                      type="text"
                      value={marriageDate}
                      onChange={(e) => setMarriageDate(e.target.value)}
                      placeholder="Məs: 1992-09-12 və ya 1992"
                      className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                    />
                  </div>
                </div>

                {anchorSingleBioChildren.length > 0 && (
                  <div className="pt-2 border-t border-[#292B31]/70">
                    <label className="block text-xs text-[#999BA3] mb-1.5">
                      Mövcud övladlar ({anchorSingleBioChildren.map((c) => c.firstName).join(', ')}) üçün valideynlik əlaqəsi:
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'biological', label: 'Bioloji valideyn' },
                          { id: 'step', label: 'Ögey valideyn' },
                          { id: 'none', label: 'Əlaqələndirmə' }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSpouseChildrenMode(opt.id)}
                          className={`py-2 px-2.5 rounded-xl text-xs border transition-colors ${
                            spouseChildrenMode === opt.id
                              ? 'bg-[#D6B66D]/15 border-[#D6B66D] text-[#F0DDA9]'
                              : 'bg-[#08090D] border-[#292B31] text-[#999BA3]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Co-parent smart toggle */}
            {suggestedCoParent && (
              <label className="sm:col-span-2 flex items-center gap-2.5 pt-2 border-t border-[#292B31] cursor-pointer">
                <input
                  type="checkbox"
                  checked={alsoLinkCoParent}
                  onChange={(e) => setAlsoLinkCoParent(e.target.checked)}
                  className="accent-[#D6B66D] w-4 h-4 rounded"
                />
                <span className="text-xs text-[#F5F5F5]">
                  {kinshipCode === 'son' || kinshipCode === 'daughter'
                    ? `Həyat yoldaşı (${suggestedCoParent.firstName} ${suggestedCoParent.lastName}) də ikinci valideyn kimi əlaqələndirilsin`
                    : `Mövcud valideyn (${suggestedCoParent.firstName} ${suggestedCoParent.lastName}) ilə evlilik əlaqəsi də yaradılsın`}
                </span>
              </label>
            )}

            {/* Intermediate relative selector (e.g. which Əmi / Dayı / Övlad) */}
            {intermediateCandidates.length > 0 && (
              <div className="sm:col-span-2 pt-2 border-t border-[#292B31]">
                <label className="block text-xs text-[#999BA3] mb-1.5">
                  Hansı ailə üzvünün övladıdır?
                </label>
                <select
                  value={selectedIntermediateId}
                  onChange={(e) => setSelectedIntermediateId(e.target.value)}
                  className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-sm text-[#F5F5F5]"
                >
                  {intermediateCandidates.map((cand) => (
                    <option key={cand.id} value={cand.id}>
                      {cand.firstName} {cand.lastName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Custom distant relative fields */}
            {kinshipCode === 'distant_relative' && (
              <div className="sm:col-span-2 pt-2 border-t border-[#292B31] grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#999BA3] mb-1">Qohumluq adı</label>
                  <input
                    type="text"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder="Məs: Ulu əmi, Xalanəvəsi"
                    className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#999BA3] mb-1">Tərəf</label>
                  <select
                    value={customSide}
                    onChange={(e) => setCustomSide(e.target.value as 'paternal' | 'maternal')}
                    className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                  >
                    <option value="paternal">Ata tərəfi</option>
                    <option value="maternal">Ana tərəfi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#999BA3] mb-1">Nəsil fərqi</label>
                  <select
                    value={customGenOffset}
                    onChange={(e) => setCustomGenOffset(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#08090D] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
                  >
                    <option value={-3}>3 nəsil əvvəl (Ulu əcdad)</option>
                    <option value={-2}>2 nəsil əvvəl (Baba/Nənə nəsli)</option>
                    <option value={-1}>1 nəsil əvvəl (Valideyn nəsli)</option>
                    <option value={0}>Eyni nəsil</option>
                    <option value={1}>1 nəsil sonra (Övlad nəsli)</option>
                    <option value={2}>2 nəsil sonra (Nəvə nəsli)</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {mode === 'link_existing' ? (
            <div className="bg-[#17191F] p-4 rounded-2xl border border-[#292B31] space-y-2">
              <label className="block text-xs text-[#999BA3]">
                Əlaqələndiriləcək mövcud ailə üzvünü seçin (təkrar profil yaratmadan):
              </label>
              <select
                required
                value={existingTargetId}
                onChange={(e) => setExistingTargetId(e.target.value)}
                className="w-full rounded-xl bg-[#08090D] border border-[#292B31] focus:border-[#D6B66D] px-3 py-2.5 text-sm text-[#F5F5F5] focus:outline-none"
              >
                <option value="">— Siyahıdan şəxs seçin —</option>
                {linkablePeople.map((lp) => (
                  <option key={lp.id} value={lp.id}>
                    {lp.firstName} {lp.lastName} {lp.birthDate ? `(${lp.birthDate.slice(0, 4)})` : ''}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Portrait Upload + Core Name Fields */}
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                <label className="group relative w-24 h-24 rounded-full bg-[#17191F] border-2 border-dashed border-[#D6B66D]/50 hover:border-[#D6B66D] flex flex-col items-center justify-center cursor-pointer overflow-hidden shrink-0 transition-colors">
                  {portraitPreview ? (
                    <img
                      src={portraitPreview}
                      alt="Önbaxış"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <Camera className="w-5 h-5 text-[#D6B66D] mb-1" />
                      <span className="text-[10px] text-[#999BA3] text-center px-2">
                        Şəkil seç
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setPortraitFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                  <div>
                    <label className="block text-xs text-[#999BA3] mb-1">Ad *</label>
                    <input
                      required
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Məs: Kərim"
                      className="w-full rounded-xl bg-[#17191F] border border-[#292B31] focus:border-[#D6B66D] px-3.5 py-2.5 text-sm text-[#F5F5F5] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#999BA3] mb-1">Soyad *</label>
                    <input
                      required
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Məs: Həşimov"
                      className="w-full rounded-xl bg-[#17191F] border border-[#292B31] focus:border-[#D6B66D] px-3.5 py-2.5 text-sm text-[#F5F5F5] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#999BA3] mb-1">Ata adı</label>
                    <input
                      type="text"
                      value={patronymic}
                      onChange={(e) => setPatronymic(e.target.value)}
                      placeholder="Məs: İsmayıl oğlu"
                      className="w-full rounded-xl bg-[#17191F] border border-[#292B31] focus:border-[#D6B66D] px-3.5 py-2.5 text-sm text-[#F5F5F5] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#999BA3] mb-1">Cins</label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as Gender)}
                      className="w-full rounded-xl bg-[#17191F] border border-[#292B31] focus:border-[#D6B66D] px-3.5 py-2.5 text-sm text-[#F5F5F5] focus:outline-none"
                    >
                      <option value="male">Kişi</option>
                      <option value="female">Qadın</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Dates & Places */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#999BA3] mb-1">Doğum tarixi</label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full rounded-xl bg-[#17191F] border border-[#292B31] focus:border-[#D6B66D] px-3.5 py-2 text-sm text-[#F5F5F5] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#999BA3] mb-1">Doğulduğu yer</label>
                  <input
                    type="text"
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                    placeholder="Məs: Şuşa, Bakı, Şəki"
                    className="w-full rounded-xl bg-[#17191F] border border-[#292B31] focus:border-[#D6B66D] px-3.5 py-2 text-sm text-[#F5F5F5] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#999BA3] mb-1">Yaşadığı yer</label>
                  <input
                    type="text"
                    value={residence}
                    onChange={(e) => setResidence(e.target.value)}
                    placeholder="Məs: Bakı"
                    className="w-full rounded-xl bg-[#17191F] border border-[#292B31] focus:border-[#D6B66D] px-3.5 py-2 text-sm text-[#F5F5F5] focus:outline-none"
                  />
                </div>
              </div>

              {/* Deceased checkbox + date */}
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-[#999BA3]">
                  <input
                    type="checkbox"
                    checked={isDeceased}
                    onChange={(e) => setIsDeceased(e.target.checked)}
                    className="accent-[#D6B66D] w-4 h-4 rounded"
                  />
                  <span>Vəfat edib</span>
                </label>
                {isDeceased && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#999BA3]">Vəfat tarixi:</span>
                    <input
                      type="date"
                      value={deathDate}
                      onChange={(e) => setDeathDate(e.target.value)}
                      className="rounded-xl bg-[#17191F] border border-[#292B31] px-3 py-1.5 text-xs text-[#F5F5F5]"
                    />
                  </div>
                )}
              </div>

              {/* Short Bio */}
              <div>
                <label className="block text-xs text-[#999BA3] mb-1">Qısa bioqrafiya və xatirə qeydi</label>
                <textarea
                  rows={2}
                  value={shortBio}
                  onChange={(e) => setShortBio(e.target.value)}
                  placeholder="Bu şəxs haqqında əsas təəssürat, peşəsi və ya ailədəki rolu..."
                  className="w-full rounded-xl bg-[#17191F] border border-[#292B31] focus:border-[#D6B66D] px-3.5 py-2.5 text-sm text-[#F5F5F5] focus:outline-none resize-none"
                />
              </div>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-[#292B31] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#292B31] text-sm text-[#999BA3] hover:text-[#F5F5F5] transition-colors"
            >
              Ləğv et
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-[#D6B66D] hover:bg-[#F0DDA9] text-[#08090D] font-semibold text-sm transition-colors shadow-gold-sm"
            >
              {mode === 'create' ? 'Xəritəyə Əlavə Et' : 'Əlaqəni Yarat'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
