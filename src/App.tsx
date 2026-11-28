import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import { db, usePortraitUrlMap } from './db/database';
import { prepareInitialDatabaseState } from './db/seedData';
import { resolveAllKinships } from './utils/kinshipEngine';
import { ConstellationBackground } from './components/ConstellationBackground';
import { LegacyLogo } from './components/LegacyLogo';
import { TopNavigationBar } from './components/Navigation';
import { FamilyMapView } from './components/FamilyMapView';
import { PeopleView } from './components/PeopleView';
import { TimelineView } from './components/TimelineView';
import { ArchivesView } from './components/ArchivesView';
import { ProfileDrawer } from './components/ProfileDrawer';
import { AddRelativeModal } from './components/AddRelativeModal';
import { OnboardingSelfView } from './components/OnboardingSelfView';
import type { NavSection } from './types/family';

export const App: React.FC = () => {
  const [ready, setReady] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('map');
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [drawerExpanded, setDrawerExpanded] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ personId: string; nonce: number } | null>(null);
  const [shimmerActive, setShimmerActive] = useState(false);

  const [addRelativeAnchorId, setAddRelativeAnchorId] = useState<string | undefined>(undefined);
  const [isAddRelativeOpen, setIsAddRelativeOpen] = useState(false);

  useEffect(() => {
    prepareInitialDatabaseState()
      .catch(console.error)
      .finally(() => setReady(true));
  }, []);

  const people = useLiveQuery(() => db.people.toArray(), []);
  const relationships = useLiveQuery(() => db.relationships.toArray(), [], []);

  const safePeople = people || [];

  // Clear selectedPersonId automatically if that profile was deleted
  useEffect(() => {
    if (selectedPersonId && safePeople.length > 0 && !safePeople.some((p) => p.id === selectedPersonId)) {
      setSelectedPersonId(null);
    } else if (safePeople.length === 0 && selectedPersonId) {
      setSelectedPersonId(null);
    }
  }, [safePeople, selectedPersonId]);

  const rootPerson = useMemo(() => {
    const explicit = safePeople.find((p) => p.isRoot);
    if (explicit) return explicit;
    if (relationships.length > 0) {
      const connectedIds = new Set<string>();
      relationships.forEach((r) => {
        connectedIds.add(r.fromId);
        connectedIds.add(r.toId);
      });
      const firstConnected = safePeople.find((p) => connectedIds.has(p.id));
      if (firstConnected) return firstConnected;
    }
    return safePeople[0];
  }, [safePeople, relationships]);

  const kinships = useMemo(
    () => resolveAllKinships(rootPerson?.id, safePeople, relationships),
    [rootPerson?.id, safePeople, relationships]
  );

  const portraitMediaIds = useMemo(
    () => safePeople.map((p) => p.portraitMediaId),
    [safePeople]
  );
  const portraitUrls = usePortraitUrlMap(portraitMediaIds);

  const handleLocateOnMap = (personId: string) => {
    setActiveSection('map');
    setSelectedPersonId(personId);
    setFocusRequest({ personId, nonce: Date.now() });
  };

  const handleOpenAddRelative = (anchorPersonId?: string) => {
    setAddRelativeAnchorId(anchorPersonId || selectedPersonId || rootPerson?.id);
    setIsAddRelativeOpen(true);
  };

  if (!ready || people === undefined) {
    return (
      <div className="relative h-screen w-screen bg-[#08090D] flex flex-col items-center justify-center gap-4">
        <ConstellationBackground />
        <LegacyLogo size={56} className="z-10 animate-pulse" />
        <div className="relative z-10 font-serif text-2xl tracking-[0.22em] text-[#F0DDA9]">
          LEGACY
        </div>
      </div>
    );
  }

  // Empty State: Centered "Başla" Button with 2-second Sparkle & Background Constellation Shimmer
  if (safePeople.length === 0) {
    return (
      <div className="relative h-screen w-screen overflow-hidden bg-[#08090D] text-[#F5F5F5]">
        <ConstellationBackground shimmerActive={shimmerActive} />
        <div className="relative z-10 h-full w-full">
          <OnboardingSelfView
            onShimmerChange={setShimmerActive}
            onCreatedRoot={(newRootId) => {
              setShimmerActive(false);
              setActiveSection('map');
              window.setTimeout(() => {
                setFocusRequest({ personId: newRootId, nonce: Date.now() });
              }, 150);
            }}
          />
        </div>
      </div>
    );
  }

  const isDrawerOpen = Boolean(selectedPersonId);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#08090D] text-[#F5F5F5]">
      {/* Subtle Ambient Gold Constellation Network */}
      <ConstellationBackground shimmerActive={shimmerActive} />

      {/* Top Navigation Bar compacts leftward when ProfileDrawer opens; Main canvas stays full-width so helper dock stays centered at 50vw */}
      <div className="relative z-10 h-full flex flex-col">
        <div
          className={`transition-[margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isDrawerOpen
              ? drawerExpanded
                ? 'sm:mr-[460px] lg:mr-[68vw]'
                : 'sm:mr-[460px] lg:mr-[520px]'
              : 'mr-0'
          }`}
        >
          <TopNavigationBar
            activeSection={activeSection}
            onChangeSection={setActiveSection}
            peopleCount={safePeople.length}
            compact={isDrawerOpen}
          />
        </div>

        <main className="relative flex-1 min-h-0 w-full overflow-hidden">
          <AnimatePresence mode="wait">
            {activeSection === 'map' && (
              <motion.div
                key="sec-map"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="w-full h-full"
              >
                <FamilyMapView
                  people={safePeople}
                  relationships={relationships}
                  kinships={kinships}
                  portraitUrls={portraitUrls}
                  rootPersonId={rootPerson?.id}
                  selectedPersonId={selectedPersonId}
                  drawerExpanded={drawerExpanded}
                  focusRequest={focusRequest}
                  onSelectPerson={(id) => {
                    setDrawerExpanded(false);
                    setSelectedPersonId(id);
                  }}
                  onOpenAddRelative={handleOpenAddRelative}
                />
              </motion.div>
            )}

            {activeSection === 'people' && (
              <motion.div
                key="sec-people"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="w-full h-full"
              >
                <PeopleView
                  people={safePeople}
                  kinships={kinships}
                  portraitUrls={portraitUrls}
                  onSelectPerson={(id) => {
                    setDrawerExpanded(false);
                    setSelectedPersonId(id);
                  }}
                  onLocateOnMap={handleLocateOnMap}
                  onOpenAddRelative={handleOpenAddRelative}
                />
              </motion.div>
            )}

            {activeSection === 'timeline' && (
              <motion.div
                key="sec-timeline"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="w-full h-full"
              >
                <TimelineView
                  people={safePeople}
                  kinships={kinships}
                  portraitUrls={portraitUrls}
                  onSelectPerson={(id) => {
                    setDrawerExpanded(false);
                    setSelectedPersonId(id);
                  }}
                />
              </motion.div>
            )}

            {activeSection === 'archives' && (
              <motion.div
                key="sec-archives"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="w-full h-full"
              >
                <ArchivesView
                  people={safePeople}
                  onSelectPerson={(id) => {
                    setDrawerExpanded(false);
                    setSelectedPersonId(id);
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Right Full-Height Profile Drawer (stays intact top-to-bottom, flush right, rounded left) */}
      {selectedPersonId && (
        <ProfileDrawer
          personId={selectedPersonId}
          people={safePeople}
          relationships={relationships}
          kinships={kinships}
          portraitUrls={portraitUrls}
          expanded={drawerExpanded}
          onToggleExpanded={() => setDrawerExpanded((v) => !v)}
          onClose={() => {
            setDrawerExpanded(false);
            setSelectedPersonId(null);
          }}
          onSelectPerson={(id) => setSelectedPersonId(id)}
          onFocusOnMap={(id) => {
            setActiveSection('map');
            window.setTimeout(() => {
              setFocusRequest({ personId: id, nonce: Date.now() });
            }, 80);
          }}
          onOpenAddRelative={(anchorId) => handleOpenAddRelative(anchorId)}
        />
      )}

      {/* Add / Link Relative Modal */}
      <AddRelativeModal
        open={isAddRelativeOpen}
        initialAnchorId={addRelativeAnchorId}
        people={safePeople}
        relationships={relationships}
        onClose={() => setIsAddRelativeOpen(false)}
        onCreatedOrLinked={(newPersonId) => {
          setActiveSection('map');
          setSelectedPersonId(newPersonId);
          window.setTimeout(() => {
            setFocusRequest({ personId: newPersonId, nonce: Date.now() });
          }, 120);
        }}
      />
    </div>
  );
};

export default App;
