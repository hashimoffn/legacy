import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Compass,
  Crosshair,
  Layers,
  Maximize2,
  Minus,
  Plus,
  Search,
  Sparkles,
  UserPlus,
  X
} from 'lucide-react';
import { computeFamilyMapLayout } from '../utils/layoutEngine';
import { PersonAvatar } from './PersonAvatar';
import type { Person, Relationship, ResolvedKinship } from '../types/family';

interface FamilyMapViewProps {
  people: Person[];
  relationships: Relationship[];
  kinships: Map<string, ResolvedKinship>;
  portraitUrls: Record<string, string>;
  rootPersonId?: string;
  selectedPersonId: string | null;
  drawerExpanded?: boolean;
  focusRequest: { personId: string; nonce: number } | null;
  onSelectPerson: (personId: string) => void;
  onOpenAddRelative: (anchorPersonId?: string) => void;
}

export const FamilyMapView: React.FC<FamilyMapViewProps> = ({
  people,
  relationships,
  kinships,
  portraitUrls,
  rootPersonId,
  selectedPersonId,
  drawerExpanded = false,
  focusRequest,
  onSelectPerson,
  onOpenAddRelative
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const zoomBehaviorRef = useRef<ZoomBehavior<HTMLDivElement, unknown> | null>(null);

  const [transform, setTransform] = useState<ZoomTransform>(() => zoomIdentity.translate(500, 360).scale(0.85));
  const [showBands, setShowBands] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [hoveredPersonId, setHoveredPersonId] = useState<string | null>(null);
  const hasCenteredInitially = useRef(false);

  const layout = useMemo(
    () => computeFamilyMapLayout(people, relationships, kinships, rootPersonId),
    [people, relationships, kinships, rootPersonId]
  );

  // Initialize D3 Zoom & Pan (desktop wheel/drag + mobile 2-finger pinch-to-zoom)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const zb = zoom<HTMLDivElement, unknown>()
      .scaleExtent([0.22, 2.4])
      .filter((event) => {
        // Prevent canvas drag/dblclick when interacting with UI buttons/inputs or clicking portrait buttons directly
        const target = event.target as HTMLElement | null;
        if (target?.closest('[data-ui-overlay="true"]')) return false;
        if (event.type === 'dblclick' && target?.closest('[data-person-node="true"]')) return false;
        return !event.ctrlKey || event.type === 'wheel';
      })
      .on('zoom', (event) => {
        setTransform(event.transform);
      });

    zoomBehaviorRef.current = zb;
    const selection = select(el);
    selection.call(zb);

    return () => {
      selection.on('.zoom', null);
    };
  }, []);

  const flyToCoordinates = useCallback((worldX: number, worldY: number, targetScale = 1.0, duration = 680) => {
    const el = containerRef.current;
    const zb = zoomBehaviorRef.current;
    if (!el || !zb) return;

    const rect = el.getBoundingClientRect();
    const tx = rect.width / 2 - worldX * targetScale;
    const ty = rect.height / 2 - worldY * targetScale;
    const nextTransform = zoomIdentity.translate(tx, ty).scale(targetScale);

    select(el)
      .transition()
      .duration(duration)
      .call(zb.transform, nextTransform);
  }, []);

  const fitFullFamily = useCallback(
    (duration = 720) => {
      const el = containerRef.current;
      const zb = zoomBehaviorRef.current;
      if (!el || !zb || layout.nodes.length === 0) return;

      const rect = el.getBoundingClientRect();
      const { minX, maxX, minY, maxY } = layout.bounds;
      const contentW = Math.max(360, maxX - minX + 140);
      const contentH = Math.max(320, maxY - minY + 180);

      const scaleX = (rect.width - 80) / contentW;
      const scaleY = (rect.height - 120) / contentH;
      const scale = Math.max(0.28, Math.min(1.05, Math.min(scaleX, scaleY)));

      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;
      const tx = rect.width / 2 - centerX * scale;
      const ty = rect.height / 2 - centerY * scale;

      select(el)
        .transition()
        .duration(duration)
        .call(zb.transform, zoomIdentity.translate(tx, ty).scale(scale));
    },
    [layout]
  );

  // Center nicely on first load
  useEffect(() => {
    if (!hasCenteredInitially.current && layout.nodes.length > 0) {
      hasCenteredInitially.current = true;
      const timer = window.setTimeout(() => {
        fitFullFamily(850);
      }, 80);
      return () => window.clearTimeout(timer);
    }
  }, [layout.nodes.length, fitFullFamily]);

  // Respond to external focus requests (e.g. from Search, People list, or Profile connections)
  useEffect(() => {
    if (!focusRequest) return;
    const node = layout.nodes.find((n) => n.id === focusRequest.personId);
    if (node) {
      flyToCoordinates(node.x, node.y, Math.max(transform.k, 1.02), 680);
    }
  }, [focusRequest, layout.nodes, flyToCoordinates]);

  const handleZoomStep = (factor: number) => {
    const el = containerRef.current;
    const zb = zoomBehaviorRef.current;
    if (!el || !zb) return;
    select(el).transition().duration(280).call(zb.scaleBy, factor);
  };

  const handleCenterRoot = () => {
    const rootNode = layout.nodes.find((n) => n.isRoot) || layout.nodes[0];
    if (rootNode) {
      flyToCoordinates(rootNode.x, rootNode.y, 0.98, 650);
    }
  };

  const handleFocusSelected = () => {
    const targetId = selectedPersonId || rootPersonId;
    const node = layout.nodes.find((n) => n.id === targetId) || layout.nodes[0];
    if (node) {
      flyToCoordinates(node.x, node.y, 1.18, 650);
    }
  };

  // Live Search across Ad, Soyad, Ata adı, Doğum ili, Qohumluq əlaqəsi, Nəsil
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return layout.nodes
      .filter(({ person, kinship }) => {
        const birthYear = person.birthDate ? person.birthDate.slice(0, 4) : '';
        const haystack = [
          person.firstName,
          person.lastName,
          `${person.firstName} ${person.lastName}`,
          person.patronymic || '',
          birthYear,
          kinship.label,
          kinship.generationLabel,
          person.birthPlace || ''
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .slice(0, 8);
  }, [searchQuery, layout.nodes]);

  const generationCount = layout.bands.length;

  const extractLifeYears = (p: Person) => {
    const b = p.birthDate ? p.birthDate.slice(0, 4) : '';
    const d = p.deathDate ? p.deathDate.slice(0, 4) : p.isDeceased ? 'vəfat' : '';
    if (!b && !d) return '';
    if (b && d) return `${b} – ${d}`;
    return b;
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden archival-canvas-bg cursor-grab active:cursor-grabbing touch-none select-none"
    >
      {/* Transformed World Layer */}
      <div
        style={{
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.k})`,
          transformOrigin: '0 0'
        }}
        className="absolute top-0 left-0 w-0 h-0 will-change-transform"
      >
        {/* Subtle Generation Horizon Bands */}
        {showBands &&
          layout.bands.map((band) => (
            <div
              key={`band_${band.generation}`}
              style={{
                top: band.y,
                left: layout.bounds.minX - 60,
                width: Math.max(1100, layout.bounds.maxX - layout.bounds.minX + 160)
              }}
              className="pointer-events-none absolute -translate-y-1/2 flex items-center"
            >
              <div className="w-full border-t border-dashed border-[#292B31]/65 relative">
                <span className="absolute -top-3 left-4 px-2.5 py-0.5 rounded-full bg-[#08090D]/90 border border-[#292B31] text-[10px] tracking-[0.16em] uppercase text-[#999BA3]/80">
                  {band.label}
                </span>
              </div>
            </div>
          ))}

        {/* Curved Golden SVG Edges (starting strictly from portrait centers behind portrait medallions) */}
        <svg
          className="pointer-events-none overflow-visible absolute top-0 left-0"
          width="1"
          height="1"
          style={{ zIndex: 1 }}
        >
          <defs>
            <linearGradient id="goldLineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#F0DDA9" stopOpacity="0.62" />
              <stop offset="50%" stopColor="#D6B66D" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#D6B66D" stopOpacity="0.38" />
            </linearGradient>
            <linearGradient id="goldHighlightGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#F0DDA9" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#D6B66D" stopOpacity="0.9" />
            </linearGradient>
          </defs>

          {layout.edges.map((edge, idx) => {
            const isHighlighted =
              hoveredPersonId !== null &&
              (edge.fromIds.includes(hoveredPersonId) || edge.toId === hoveredPersonId);
            const isSelectedEdge =
              selectedPersonId !== null &&
              (edge.fromIds.includes(selectedPersonId) || edge.toId === selectedPersonId);

            const active = isHighlighted || isSelectedEdge;

            const strokeDasharray =
              edge.parentSubtype === 'step'
                ? '5 5'
                : edge.parentSubtype === 'adoptive'
                  ? '8 4'
                  : edge.kind === 'sibling' || edge.kind === 'custom'
                    ? '3 4'
                    : undefined;

            return (
              <g key={edge.id}>
                {active && (
                  <path
                    d={edge.d}
                    fill="none"
                    stroke="#D6B66D"
                    strokeOpacity={0.22}
                    strokeWidth={5}
                    strokeLinecap="round"
                  />
                )}
                <motion.path
                  d={edge.d}
                  fill="none"
                  pathLength={strokeDasharray ? undefined : 1}
                  className={strokeDasharray ? undefined : 'animate-golden-curve'}
                  style={
                    strokeDasharray
                      ? undefined
                      : { animationDelay: `${Math.min(0.45, idx * 0.03)}s` }
                  }
                  stroke={
                    active
                      ? 'url(#goldHighlightGrad)'
                      : edge.kind === 'spouse'
                        ? '#F0DDA9'
                        : 'url(#goldLineGrad)'
                  }
                  strokeOpacity={active ? 0.95 : edge.kind === 'spouse' ? 0.62 : 0.55}
                  strokeWidth={active ? 2.1 : edge.kind === 'spouse' ? 1.45 : 1.5}
                  strokeDasharray={strokeDasharray}
                  strokeLinecap="round"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{
                    duration: 0.65,
                    delay: Math.min(0.45, idx * 0.03)
                  }}
                />
                {/* Delicate golden diamond at couple union midpoint */}
                {edge.kind === 'spouse' && edge.unionPoint && (
                  <g transform={`translate(${edge.unionPoint.x}, ${edge.unionPoint.y})`}>
                    <circle r="7" fill="#08090D" />
                    <rect
                      x="-3.5"
                      y="-3.5"
                      width="7"
                      height="7"
                      transform="rotate(45)"
                      fill="#111319"
                      stroke="#D6B66D"
                      strokeWidth="1.2"
                    />
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* Circular Portrait Nodes */}
        {layout.nodes.map((node, index) => {
          const { person, kinship, x, y, radius, isRoot } = node;
          const diameter = radius * 2;
          const isSelected = selectedPersonId === person.id;
          const portraitUrl = person.portraitMediaId ? portraitUrls[person.portraitMediaId] : null;
          const years = extractLifeYears(person);

          return (
            <motion.div
              key={person.id}
              data-person-node="true"
              style={{
                left: x - radius,
                top: y - radius,
                width: diameter,
                height: diameter,
                zIndex: isSelected || isRoot ? 20 : 10
              }}
              initial={{ opacity: 0, scale: 0.72 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                duration: 0.55,
                delay: Math.min(0.4, index * 0.035),
                ease: [0.22, 1, 0.36, 1]
              }}
              onMouseEnter={() => setHoveredPersonId(person.id)}
              onMouseLeave={() => setHoveredPersonId(null)}
              className="absolute flex flex-col items-center group"
            >
              {/* Soft radial halo for root user */}
              {isRoot && (
                <div className="pointer-events-none absolute -inset-5 rounded-full bg-[#D6B66D]/14 blur-xl" />
              )}

              {/* Circular Portrait Medallion (exact center aligns with node x,y!) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPerson(person.id);
                }}
                className="relative rounded-full focus:outline-none group-hover:scale-105 transition-transform duration-300 cursor-pointer"
                aria-label={`${person.firstName} ${person.lastName} — ${kinship.label}`}
              >
                <PersonAvatar
                  person={person}
                  portraitUrl={portraitUrl}
                  size={diameter}
                  isRoot={isRoot}
                  isSelected={isSelected}
                  side={kinship.side}
                />

                {/* Quick '+' add relative micro-button on hover */}
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenAddRelative(person.id);
                  }}
                  title={`${person.firstName} üçün qohum əlavə et`}
                  className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute -right-1 -bottom-1 w-6 h-6 rounded-full bg-[#17191F] border border-[#D6B66D] text-[#F0DDA9] flex items-center justify-center hover:bg-[#D6B66D] hover:text-[#08090D] shadow-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                </span>
              </button>

              {/* Name & Kinship Label Plate positioned cleanly below portrait ring */}
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPerson(person.id);
                }}
                style={{ top: diameter + 8 }}
                className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center text-center w-44 cursor-pointer"
              >
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium tracking-wide border mb-1 ${
                    isRoot
                      ? 'bg-[#D6B66D]/20 border-[#D6B66D]/60 text-[#F0DDA9]'
                      : kinship.side === 'maternal'
                        ? 'bg-[#17191F]/92 border-[#E3CFA3]/30 text-[#E8D8B5]'
                        : 'bg-[#17191F]/92 border-[#D6B66D]/25 text-[#D6B66D]'
                  }`}
                >
                  {kinship.label}
                </span>

                <span className="font-serif text-[15px] font-semibold leading-tight text-[#F5F5F5] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] group-hover:text-[#F0DDA9] transition-colors">
                  {person.firstName} {person.lastName}
                </span>

                {years && (
                  <span className="text-[11px] text-[#999BA3] mt-0.5 tracking-wider">
                    {years}
                  </span>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Action Bar right below the Top Navigation Bar: Search + Stats + Add Relative */}
      <div
        data-ui-overlay="true"
        className={`absolute top-3 left-3 sm:left-5 z-30 flex flex-wrap items-start justify-between gap-3 pointer-events-none transition-[right] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          selectedPersonId
            ? drawerExpanded
              ? 'right-3 sm:right-[472px] lg:right-[calc(68vw+16px)]'
              : 'right-3 sm:right-[472px] lg:right-[536px]'
            : 'right-3 sm:right-5'
        }`}
      >
        {/* Search Box */}
        <div className="pointer-events-auto relative w-full sm:w-72 md:w-80">
          <div className="liquid-glass focus-within:border-[#D6B66D]/70 rounded-[22px] px-4 py-2.5 flex items-center gap-2.5 transition-colors">
            <Search className="w-4 h-4 text-[#D6B66D] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ad, soyad, ata adı, il və ya qohumluq axtar..."
              className="w-full bg-transparent text-sm text-[#F5F5F5] placeholder-[#999BA3]/75 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[#999BA3] hover:text-[#F5F5F5]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Search Results Dropdown */}
          <AnimatePresence>
            {searchQuery.trim() && (searchFocused || searchResults.length > 0) && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mt-2 glass-panel border border-[#292B31] rounded-2xl shadow-luxury overflow-hidden max-h-80 overflow-y-auto"
              >
                {searchResults.length === 0 ? (
                  <div className="px-4 py-5 text-center text-xs text-[#999BA3]">
                    Uyğun ailə üzvü tapılmadı.
                  </div>
                ) : (
                  searchResults.map(({ person, kinship, x, y }) => {
                    const url = person.portraitMediaId ? portraitUrls[person.portraitMediaId] : null;
                    return (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => {
                          onSelectPerson(person.id);
                          flyToCoordinates(x, y, 1.15, 680);
                          setSearchQuery('');
                        }}
                        className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-[#1E212A]/90 transition-colors text-left border-b border-[#292B31]/60 last:border-b-0"
                      >
                        <PersonAvatar
                          person={person}
                          portraitUrl={url}
                          size={38}
                          side={kinship.side}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-[#F5F5F5] truncate">
                            {person.firstName} {person.lastName}{' '}
                            {person.patronymic && (
                              <span className="text-xs text-[#999BA3] font-normal">
                                ({person.patronymic})
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#D6B66D] flex items-center gap-2">
                            <span>{kinship.label}</span>
                            {person.birthDate && (
                              <span className="text-[#999BA3]">• {person.birthDate.slice(0, 4)}</span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Top Action Cluster */}
        <div className="pointer-events-auto flex items-center gap-2.5 ml-auto">
          <div className="hidden lg:flex items-center gap-2 liquid-glass rounded-full px-4 py-2 text-xs text-[#999BA3]">
            <span className="w-2 h-2 rounded-full bg-[#D6B66D] shadow-[0_0_8px_#D6B66D]" />
            <span className="text-[#F5F5F5] font-medium">{people.length}</span> ailə üzvü
            <span>•</span>
            <span className="text-[#F5F5F5] font-medium">{generationCount}</span> nəsil
          </div>

          <button
            type="button"
            onClick={() => onOpenAddRelative(selectedPersonId || rootPersonId)}
            className="liquid-gold-btn font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-2xl flex items-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Qohum Əlavə Et</span>
          </button>
        </div>
      </div>

      {/* Bottom Centered Helper Panel: stays at exact screen center (50vw) by default, never overlapping drawer */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        data-ui-overlay="true"
        style={{
          left: selectedPersonId
            ? drawerExpanded
              ? 'min(50vw, calc(100vw - 68vw - 145px))'
              : 'min(50vw, calc(100vw - 520px - 145px))'
            : '50vw'
        }}
        className="fixed bottom-5 -translate-x-1/2 z-40 liquid-glass rounded-[22px] p-1.5 flex items-center gap-1 whitespace-nowrap transition-[left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      >
        <button
          type="button"
          onClick={() => handleZoomStep(1.25)}
          title="Yaxınlaşdır"
          className="p-2.5 rounded-2xl text-[#F5F5F5] hover:bg-white/10 hover:text-[#F0DDA9] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => handleZoomStep(0.8)}
          title="Uzaqlaşdır"
          className="p-2.5 rounded-2xl text-[#F5F5F5] hover:bg-white/10 hover:text-[#F0DDA9] transition-colors cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>

        <div className="w-[1px] h-5 bg-white/10 mx-0.5" />

        <button
          type="button"
          onClick={handleFocusSelected}
          title="Seçilmiş şəxsi fokusla"
          className="px-3.5 py-2 rounded-2xl text-xs font-medium text-[#F5F5F5] hover:bg-white/10 hover:text-[#F0DDA9] flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Crosshair className="w-4 h-4 text-[#D6B66D]" />
          <span>Fokus</span>
        </button>

        <button
          type="button"
          onClick={() => setShowBands((v) => !v)}
          title="Təbəqə xətlərini göstər və ya gizlət"
          className={`px-3.5 py-2 rounded-2xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
            showBands
              ? 'text-[#F0DDA9] bg-[#D6B66D]/16 border border-[#D6B66D]/35'
              : 'text-[#999BA3] hover:text-[#F5F5F5] hover:bg-white/10'
          }`}
        >
          <Layers className="w-4 h-4 text-[#D6B66D]" />
          <span>Təbəqə</span>
        </button>
      </motion.div>
    </div>
  );
};
