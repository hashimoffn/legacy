import React from 'react';

interface LegacyLogoProps {
  size?: number;
  className?: string;
}

/**
 * Custom Heritage Tree & Lineage Seal emblem for LEGACY.
 */
export const LegacyLogo: React.FC<LegacyLogoProps> = ({ size = 40, className = '' }) => {
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative rounded-2xl liquid-glass border border-[#D6B66D]/45 flex items-center justify-center shrink-0 shadow-gold-sm overflow-hidden ${className}`}
    >
      <svg
        viewBox="0 0 64 64"
        width={Math.round(size * 0.78)}
        height={Math.round(size * 0.78)}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="legacyCrestGold" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F7E7BE" />
            <stop offset="50%" stopColor="#D6B66D" />
            <stop offset="100%" stopColor="#9E7E38" />
          </linearGradient>
        </defs>

        {/* Outer delicate halo arc */}
        <circle
          cx="32"
          cy="32"
          r="26"
          stroke="url(#legacyCrestGold)"
          strokeOpacity="0.28"
          strokeWidth="1.2"
        />

        {/* Central trunk & ancestral roots */}
        <path
          d="M32 48V24"
          stroke="url(#legacyCrestGold)"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M32 45C28 49 23 51 19 51M32 45C36 49 41 51 45 51M32 48V53"
          stroke="url(#legacyCrestGold)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />

        {/* Graceful symmetrical family branches */}
        <path
          d="M32 35C25 34 20 29 19 22M32 35C39 34 44 29 45 22"
          stroke="url(#legacyCrestGold)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M32 28C28 25 25 20 25 15M32 28C36 25 39 20 39 15"
          stroke="url(#legacyCrestGold)"
          strokeWidth="1.65"
          strokeLinecap="round"
        />

        {/* Luminous generation nodes */}
        <circle cx="32" cy="13" r="3" fill="#F0DDA9" />
        <circle cx="25" cy="15" r="2.2" fill="#D6B66D" />
        <circle cx="39" cy="15" r="2.2" fill="#D6B66D" />
        <circle cx="19" cy="22" r="2.3" fill="#F0DDA9" />
        <circle cx="45" cy="22" r="2.3" fill="#F0DDA9" />
        <circle cx="32" cy="35" r="2.4" fill="#F7E7BE" />
      </svg>
    </div>
  );
};
