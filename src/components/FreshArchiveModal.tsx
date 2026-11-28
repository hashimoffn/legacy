import React, { useState } from 'react';
import { Camera, Sparkles, X } from 'lucide-react';
import { resetAndStartFreshArchive } from '../db/seedData';
import type { Gender } from '../types/family';

interface FreshArchiveModalProps {
  open: boolean;
  onClose: () => void;
  onInitialized: (newRootId: string) => void;
}

export const FreshArchiveModal: React.FC<FreshArchiveModalProps> = ({
  open,
  onClose,
  onInitialized
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [patronymic, setPatronymic] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [birthDate, setBirthDate] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [residence, setResidence] = useState('');
  const [portraitFile, setPortraitFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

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
        portraitFile
      });
      onInitialized(rootId);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
      <div className="w-full max-w-lg rounded-3xl liquid-glass overflow-hidden">
        <div className="px-6 py-5 bg-white/[0.03] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#D6B66D]" />
            <h3 className="font-serif text-2xl font-semibold text-[#F5F5F5]">
              Öz Ailə Arxivini Sıfırdan Başlat
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-[#999BA3] hover:text-[#F5F5F5]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-[#999BA3] leading-relaxed">
            Hazırkı nümunə ailə xəritəsi təmizlənəcək və mərkəzdə sizin öz profiliniz yerləşən yeni ailə arxivi yaradılacaq.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#999BA3] mb-1">Adınız *</label>
              <input
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Məs: Nurlan"
                className="w-full rounded-xl bg-[#17191F] border border-[#292B31] focus:border-[#D6B66D] px-3.5 py-2.5 text-sm text-[#F5F5F5] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#999BA3] mb-1">Soyadınız *</label>
              <input
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Məs: Həşimov"
                className="w-full rounded-xl bg-[#17191F] border border-[#292B31] focus:border-[#D6B66D] px-3.5 py-2.5 text-sm text-[#F5F5F5] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#999BA3] mb-1">Ata adı</label>
              <input
                value={patronymic}
                onChange={(e) => setPatronymic(e.target.value)}
                placeholder="Məs: Rövşən oğlu"
                className="w-full rounded-xl bg-[#17191F] border border-[#292B31] px-3.5 py-2.5 text-sm text-[#F5F5F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#999BA3] mb-1">Cins</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full rounded-xl bg-[#17191F] border border-[#292B31] px-3.5 py-2.5 text-sm text-[#F5F5F5]"
              >
                <option value="male">Kişi</option>
                <option value="female">Qadın</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-[#999BA3] mb-1">Doğum tarixi</label>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full rounded-xl bg-[#17191F] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#999BA3] mb-1">Doğulduğu yer</label>
              <input
                value={birthPlace}
                onChange={(e) => setBirthPlace(e.target.value)}
                placeholder="Bakı"
                className="w-full rounded-xl bg-[#17191F] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#999BA3] mb-1">Yaşadığı yer</label>
              <input
                value={residence}
                onChange={(e) => setResidence(e.target.value)}
                placeholder="Bakı"
                className="w-full rounded-xl bg-[#17191F] border border-[#292B31] px-3 py-2 text-xs text-[#F5F5F5]"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 p-3 rounded-2xl bg-[#17191F] border border-dashed border-[#D6B66D]/40 cursor-pointer">
            <Camera className="w-5 h-5 text-[#D6B66D]" />
            <span className="text-xs text-[#F5F5F5]">
              {portraitFile ? portraitFile.name : 'Profil şəkli seçin (istəyə bağlı)'}
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setPortraitFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>

          <div className="pt-3 border-t border-[#292B31] flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#292B31] text-xs text-[#999BA3]"
            >
              Ləğv et
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-xl bg-[#D6B66D] hover:bg-[#F0DDA9] text-[#08090D] font-semibold text-xs"
            >
              Yeni Arxivi Başlat
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
