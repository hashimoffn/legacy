import React from 'react';
import { getInitials } from '../utils/avatarGenerator';
import type { LineageSide, Person } from '../types/family';

interface PersonAvatarProps {
  person: Person;
  portraitUrl?: string | null;
  size?: number;
  isRoot?: boolean;
  isSelected?: boolean;
  side?: LineageSide;
  className?: string;
}

export const PersonAvatar: React.FC<PersonAvatarProps> = ({
  person,
  portraitUrl,
  size = 72,
  isRoot = false,
  isSelected = false,
  side = 'center',
  className = ''
}) => {
  const initials = getInitials(person.firstName, person.lastName);

  const ringBorderColor = isRoot
    ? '#F0DDA9'
    : isSelected
      ? '#F0DDA9'
      : side === 'maternal'
        ? '#E3CFA3'
        : '#D6B66D';

  return (
    <div
      style={{
        width: size,
        height: size,
        borderColor: ringBorderColor
      }}
      className={`relative rounded-full overflow-hidden bg-[#111319] select-none shrink-0 transition-transform duration-300 ${
        isRoot
          ? 'gold-ring-root border-2'
          : isSelected
            ? 'gold-ring-glow border-2 scale-105'
            : 'border-[1.5px] shadow-[0_8px_24px_rgba(0,0,0,0.75)]'
      } ${className}`}
    >
      {portraitUrl ? (
        <img
          src={portraitUrl}
          alt={`${person.firstName} ${person.lastName}`}
          className="w-full h-full object-cover rounded-full"
          draggable={false}
        />
      ) : (
        <div
          className="w-full h-full flex flex-col items-center justify-center relative"
          style={{
            background:
              'radial-gradient(circle at 50% 32%, rgba(214, 182, 109, 0.16) 0%, rgba(17, 19, 25, 0.98) 76%)'
          }}
        >
          <span
            style={{ fontSize: Math.max(14, Math.round(size * 0.32)) }}
            className="font-serif font-semibold tracking-wider text-[#F0DDA9]"
          >
            {initials}
          </span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/10" />
    </div>
  );
};
