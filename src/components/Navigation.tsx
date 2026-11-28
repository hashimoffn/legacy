import React from 'react';
import { motion } from 'framer-motion';
import { Archive, Clock, Network, Users } from 'lucide-react';
import { LegacyLogo } from './LegacyLogo';
import type { NavSection } from '../types/family';

interface NavigationProps {
  activeSection: NavSection;
  onChangeSection: (sec: NavSection) => void;
  peopleCount: number;
  compact?: boolean;
}

const NAV_ITEMS: { id: NavSection; label: string; shortLabel: string; icon: React.ElementType }[] = [
  { id: 'map', label: 'Ailə Xəritəsi', shortLabel: 'Xəritə', icon: Network },
  { id: 'people', label: 'Ailə Üzvləri', shortLabel: 'Üzvlər', icon: Users },
  { id: 'timeline', label: 'Zaman Xətti', shortLabel: 'Xronologiya', icon: Clock },
  { id: 'archives', label: 'Rəqəmsal Arxiv', shortLabel: 'Arxiv', icon: Archive }
];

export const TopNavigationBar: React.FC<NavigationProps> = ({
  activeSection,
  onChangeSection,
  peopleCount,
  compact = false
}) => {
  return (
    <header className="relative z-40 px-3 sm:px-5 pt-3 select-none shrink-0">
      <div className="w-full rounded-[26px] liquid-glass px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3">
        {/* Brand Logo & Name */}
        <button
          type="button"
          onClick={() => onChangeSection('map')}
          className="flex items-center gap-3 text-left group focus:outline-none shrink-0 cursor-pointer"
        >
          <LegacyLogo size={38} className="group-hover:scale-105 transition-transform duration-300" />
          <div>
            <span className="block font-serif text-xl font-bold tracking-[0.18em] text-[#F5F5F5] leading-none">
              LEGACY
            </span>
            <span
              className={`${
                compact ? 'hidden 2xl:block' : 'hidden sm:block'
              } text-[10px] tracking-[0.16em] uppercase text-[#D6B66D] mt-1`}
            >
              Rəqəmsal Nəsil Arxivi
            </span>
          </div>
        </button>

        {/* Horizontal Rounded Navigation Pills */}
        <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeSection(item.id)}
                className={`relative ${
                  compact ? 'px-2.5 sm:px-3 py-2 text-xs' : 'px-3 sm:px-4 py-2 text-xs sm:text-sm'
                } rounded-2xl flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'text-[#F0DDA9] font-medium'
                    : 'text-[#999BA3] hover:text-[#F5F5F5]'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="topNavLiquidActive"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-2xl bg-[#D6B66D]/16 border border-[#D6B66D]/45 shadow-gold-sm"
                  />
                )}

                <Icon className={`relative z-10 w-4 h-4 shrink-0 ${active ? 'text-[#D6B66D]' : 'text-[#999BA3]'}`} />
                <span className={`relative z-10 ${compact ? 'hidden xl:inline' : 'hidden md:inline'}`}>
                  {item.label}
                </span>
                <span className={`relative z-10 ${compact ? 'xl:hidden' : 'md:hidden'}`}>
                  {item.shortLabel}
                </span>

                {item.id === 'people' && peopleCount > 0 && (
                  <span className="relative z-10 text-[10px] px-2 py-0.5 rounded-full bg-white/8 border border-white/10 text-[#F0DDA9]">
                    {peopleCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
