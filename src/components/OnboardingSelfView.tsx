import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Camera, X } from 'lucide-react';
import { resetAndStartFreshArchive } from '../db/seedData';
import { LegacyLogo } from './LegacyLogo';
import type { Gender } from '../types/family';

interface OnboardingSelfViewProps {
  onShimmerChange: (active: boolean) => void;
  onCreatedRoot: (rootId: string) => void;
}

export const OnboardingSelfView: React.FC<OnboardingSelfViewProps> = ({
  onShimmerChange,
  onCreatedRoot
}) => {
  const [phase, setPhase] = useState<'idle' | 'sparkling' | 'form'>('idle');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [patronymic, setPatronymic] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [birthDate, setBirthDate] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [residence, setResidence] = useState('');
  const [shortBio, setShortBio] = useState('');
  const [portraitFile, setPortraitFile] = useState<File | null>(null);
  const [portraitPreview, setPortraitPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!portraitFile) {
      setPortraitPreview(null);
      return;
    }
    const url = URL.createObjectURL(portraitFile);
    setPortraitPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [portraitFile]);

  const handleStartClick = () => {
    if (phase !== 'idle') return;
    setPhase('sparkling');
    onShimmerChange(true);

    window.setTimeout(() => {
      onShimmerChange(false);
      setPhase('form');
    }, 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || busy) return;
    setBusy(true);
    try {
      const rootId = await resetAndStartFreshArchive({
        firstName,
        lastName,
        patronymic,
        gender,
        birthDate,
        birthPlace,
        residence,
        shortBio,
        portraitFile
      });
      onCreatedRoot(rootId);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative h-full w-full overflow-y-auto archival-canvas-bg flex items-center justify-center p-4 sm:p-8 select-none">
      <AnimatePresence mode="wait">
        {phase !== 'form' ? (
          <motion.div
            key="start-center"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.06, filter: 'blur(6px)' }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex flex-col items-center justify-center"
          >
            {/* Pure soft champagne-gold glow during 2-second shimmer (no star shapes) */}
            <AnimatePresence>
              {phase === 'sparkling' && (
                <>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{
                      opacity: [0, 0.65, 0.4, 0.72, 0],
                      scale: [0.9, 1.35, 1.2, 1.45, 1.55]
                    }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 2, ease: 'easeInOut' }}
                    className="pointer-events-none absolute w-64 h-28 rounded-full bg-[#D6B66D]/32 blur-3xl"
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{
                      opacity: [0, 0.85, 0.5, 0.9, 0],
                      scale: [0.95, 1.16, 1.08, 1.22, 1.28]
                    }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 2, ease: 'easeInOut' }}
                    className="pointer-events-none absolute w-44 h-16 rounded-full bg-[#F0DDA9]/35 blur-xl"
                  />
                </>
              )}
            </AnimatePresence>

            {/* Centered "Başla" Button with pure specular shimmer sweep */}
            <motion.button
              type="button"
              onClick={handleStartClick}
              whileHover={phase === 'idle' ? { scale: 1.04 } : undefined}
              whileTap={phase === 'idle' ? { scale: 0.97 } : undefined}
              animate={
                phase === 'sparkling'
                  ? {
                      boxShadow: [
                        '0 0 24px rgba(214,182,109,0.32), inset 0 1px 0 rgba(255,255,255,0.6)',
                        '0 0 54px rgba(240,221,169,0.82), 0 0 18px rgba(255,255,255,0.38), inset 0 1px 0 rgba(255,255,255,0.95)',
                        '0 0 34px rgba(214,182,109,0.48), inset 0 1px 0 rgba(255,255,255,0.75)'
                      ]
                    }
                  : undefined
              }
              transition={{ duration: 2, ease: 'easeInOut' }}
              className="relative z-10 overflow-hidden px-12 py-4 rounded-full liquid-gold-btn font-serif text-2xl font-semibold tracking-[0.16em] cursor-pointer"
            >
              {phase === 'sparkling' && (
                <motion.span
                  initial={{ x: '-140%' }}
                  animate={{ x: '220%' }}
                  transition={{ duration: 1.15, repeat: 1, ease: 'easeInOut' }}
                  className="pointer-events-none absolute inset-y-0 w-20 -skew-x-20 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                />
              )}
              <span className="relative z-10">Başla</span>
            </motion.button>
          </motion.div>
        ) : (
          <motion.div
            key="create-first-person"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-xl rounded-[30px] liquid-glass p-6 sm:p-9 my-auto relative select-text"
          >
            <button
              type="button"
              onClick={() => setPhase('idle')}
              title="Geri qayıt"
              className="absolute top-5 right-5 p-2 rounded-2xl text-[#999BA3] hover:text-[#F5F5F5] hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center space-y-2 mb-6 flex flex-col items-center">
              <LegacyLogo size={50} />
              <div className="font-serif text-xl font-bold tracking-[0.22em] text-[#F0DDA9] pt-1">
                LEGACY
              </div>
              <h1 className="font-serif text-3xl font-semibold text-[#F5F5F5]">
                İlk Profili Yaradın
              </h1>
              <p className="text-xs sm:text-sm text-[#999BA3] max-w-md mx-auto leading-relaxed">
                Öz profilinizi yaradaraq nəsil xəritəsinə başlayın və istədiyiniz zaman yeni qohumlar əlavə edin.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex flex-col items-center">
                <label className="group relative w-24 h-24 rounded-full liquid-glass-card border-2 border-dashed border-[#D6B66D]/55 hover:border-[#F0DDA9] flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-all gold-ring-glow">
                  {portraitPreview ? (
                    <img
                      src={portraitPreview}
                      alt="Profil şəkli"
                      className="w-full h-full object-cover rounded-full"
                    />
                  ) : (
                    <>
                      <Camera className="w-5 h-5 text-[#D6B66D] mb-1 group-hover:scale-110 transition-transform" />
                      <span className="text-[10px] text-[#F0DDA9] text-center px-2">
                        Şəkil seçin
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs text-[#999BA3] mb-1.5">Ad *</label>
                  <input
                    required
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Məs: Nurlan"
                    className="w-full rounded-2xl bg-black/35 border border-white/10 focus:border-[#D6B66D] px-4 py-2.5 text-sm text-[#F5F5F5] placeholder-[#999BA3]/50 focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#999BA3] mb-1.5">Soyad *</label>
                  <input
                    required
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Məs: Həşimov"
                    className="w-full rounded-2xl bg-black/35 border border-white/10 focus:border-[#D6B66D] px-4 py-2.5 text-sm text-[#F5F5F5] placeholder-[#999BA3]/50 focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#999BA3] mb-1.5">Ata adı</label>
                  <input
                    type="text"
                    value={patronymic}
                    onChange={(e) => setPatronymic(e.target.value)}
                    placeholder="Məs: Murad oğlu"
                    className="w-full rounded-2xl bg-black/35 border border-white/10 focus:border-[#D6B66D] px-4 py-2.5 text-sm text-[#F5F5F5] placeholder-[#999BA3]/50 focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#999BA3] mb-1.5">Cins</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                    className="w-full rounded-2xl bg-black/35 border border-white/10 focus:border-[#D6B66D] px-4 py-2.5 text-sm text-[#F5F5F5] focus:outline-none"
                  >
                    <option value="male" className="bg-[#111319]">Kişi</option>
                    <option value="female" className="bg-[#111319]">Qadın</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs text-[#999BA3] mb-1.5">Doğum tarixi</label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full rounded-2xl bg-black/35 border border-white/10 focus:border-[#D6B66D] px-3.5 py-2.5 text-xs text-[#F5F5F5] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#999BA3] mb-1.5">Doğulduğu yer</label>
                  <input
                    type="text"
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                    placeholder="Məs: Bakı"
                    className="w-full rounded-2xl bg-black/35 border border-white/10 focus:border-[#D6B66D] px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder-[#999BA3]/50 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#999BA3] mb-1.5">Yaşadığı yer</label>
                  <input
                    type="text"
                    value={residence}
                    onChange={(e) => setResidence(e.target.value)}
                    placeholder="Məs: Bakı"
                    className="w-full rounded-2xl bg-black/35 border border-white/10 focus:border-[#D6B66D] px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder-[#999BA3]/50 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#999BA3] mb-1.5">Qısa bioqrafiya (istəyə bağlı)</label>
                <textarea
                  rows={2}
                  value={shortBio}
                  onChange={(e) => setShortBio(e.target.value)}
                  placeholder="Qısa qeyd..."
                  className="w-full rounded-2xl bg-black/35 border border-white/10 focus:border-[#D6B66D] px-4 py-2.5 text-sm text-[#F5F5F5] placeholder-[#999BA3]/50 focus:outline-none resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3.5 px-6 rounded-2xl liquid-gold-btn font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Yarat və Xəritəyə Keç</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
