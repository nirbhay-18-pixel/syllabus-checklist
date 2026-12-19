import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SpaceScene } from './three/SpaceScene';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { MissionControl } from './components/MissionControl';
import { ChapterTracker } from './components/ChapterTracker';
import { CommonCoreSection } from './components/CommonCoreSection';
import { ProgressDashboard } from './components/ProgressDashboard';
import { SettingsView } from './components/SettingsView';
import { ConfirmModal } from './components/ConfirmModal';
import { AuthModal } from './components/AuthModal';
import { SolarSystemDock } from './components/SolarSystemDock';
import { CelestialInfoPanel } from './components/CelestialInfoPanel';
import { CelestialSelection } from './three/solarSystemData';
import type { User } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import {
  CloudSyncStatus,
  fetchCloudTrackerState,
  hasAnyProgress,
  mergeTrackerStates,
  pushCloudTrackerState,
} from './utils/supabaseSync';
import { COMMON_PCM_CHAPTERS, EXAM_CHAPTERS, EXAM_DISPLAY_NAMES, EXAMS } from './data/syllabus';
import {
  ChapterDefinition,
  ChapterProgress,
  CommonChapterDefinition,
  ExamId,
  NavSection,
  OrbitStorageState,
  StudyPreferences,
} from './types/orbit';
import {
  computeStudyStreak,
  createEmptyChapterProgress,
  loadOrbitState,
  recordActivity,
  saveOrbitState,
} from './utils/storage';
import {
  computeAllExamsAggregateStats,
  computeCommonPcmStats,
  getChapterCompletionState,
  getChapterProgress,
} from './utils/analytics';

export default function App() {
  const [state, setState] = useState<OrbitStorageState>(() => loadOrbitState());
  const [activeSection, setActiveSection] = useState<NavSection>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'tracker';
    }
    return 'overview';
  });
  const [activeExamId, setActiveExamId] = useState<ExamId>(
    () => loadOrbitState().preferences.lastExamId || 'JEE_MAIN'
  );
  const [pendingReset, setPendingReset] = useState<
    { kind: 'exam'; examId: ExamId } | { kind: 'common' } | null
  >(null);
  const [observatoryMode, setObservatoryMode] = useState(false);
  const [solarSpeed, setSolarSpeed] = useState(1);
  const [solarPaused, setSolarPaused] = useState(false);
  const [selectedBody, setSelectedBody] = useState<CelestialSelection | null>(null);
  const [resetCameraSignal, setResetCameraSignal] = useState(0);

  // Supabase Auth & Cloud Sync state
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const scrollRef = useRef(0);
  const latestStateRef = useRef(state);
  const syncedUserIdRef = useRef<string | null>(null);
  const suppressAutoPushRef = useRef(false);

  useEffect(() => {
    latestStateRef.current = state;
  }, [state]);

  // Sync scroll fraction to 3D scene smoothly without re-rendering React
  useEffect(() => {
    const onScroll = () => {
      const maxScroll = Math.max(window.innerHeight, 1);
      scrollRef.current = Math.min(1.6, window.scrollY / maxScroll);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Persist every state change immediately to localStorage
  useEffect(() => {
    saveOrbitState(state);
  }, [state]);

  const hydrateFromCloud = useCallback(async (userId: string) => {
    if (!supabase) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const cloudRow = await fetchCloudTrackerState(userId);
      const localSnapshot = latestStateRef.current;

      if (cloudRow) {
        const merged = mergeTrackerStates(localSnapshot, cloudRow.state);
        suppressAutoPushRef.current = true;
        setState(merged);
        setActiveExamId(merged.preferences.lastExamId || 'JEE_MAIN');
        const ts = await pushCloudTrackerState(userId, merged);
        setLastSyncedAt(ts);
      } else if (hasAnyProgress(localSnapshot)) {
        const ts = await pushCloudTrackerState(userId, localSnapshot);
        setLastSyncedAt(ts);
      } else {
        setLastSyncedAt(new Date().toISOString());
      }
      syncedUserIdRef.current = userId;
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Unable to sync with Supabase.');
    }
  }, []);

  // Listen to Supabase Auth session changes
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const nextUser = data.session?.user ?? null;
      setUser(nextUser);
      if (nextUser && syncedUserIdRef.current !== nextUser.id) {
        void hydrateFromCloud(nextUser.id);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (!nextUser) {
        syncedUserIdRef.current = null;
        setSyncStatus('idle');
        setSyncError(null);
        setLastSyncedAt(null);
      } else if (syncedUserIdRef.current !== nextUser.id) {
        void hydrateFromCloud(nextUser.id);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [hydrateFromCloud]);

  // Debounced cloud sync whenever progress changes while signed in
  useEffect(() => {
    if (!supabase || !user || syncedUserIdRef.current !== user.id) return;
    if (suppressAutoPushRef.current) {
      suppressAutoPushRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      setSyncStatus('syncing');
      setSyncError(null);
      void pushCloudTrackerState(user.id, state)
        .then((ts) => {
          setLastSyncedAt(ts);
          setSyncStatus('synced');
        })
        .catch((err) => {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : 'Cloud sync failed.');
        });
    }, 800);

    return () => window.clearTimeout(timer);
  }, [state, user]);

  const handleSyncNow = useCallback(() => {
    if (!user) return;
    void hydrateFromCloud(user.id);
  }, [user, hydrateFromCloud]);

  const handleSignOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    syncedUserIdRef.current = null;
    setUser(null);
    setSyncStatus('idle');
    setSyncError(null);
    setLastSyncedAt(null);
  }, []);

  const navigateTo = useCallback((section: NavSection) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectExam = useCallback((examId: ExamId) => {
    setActiveExamId(examId);
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, lastExamId: examId },
    }));
    setActiveSection('tracker');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleUpdateExamChapter = useCallback(
    (
      examId: ExamId,
      chapter: ChapterDefinition,
      patch: Partial<ChapterProgress>,
      actionLabel: string
    ) => {
      setState((prev) => {
        const current = prev.examProgress[examId][chapter.id] ?? createEmptyChapterProgress();
        const updated: ChapterProgress = {
          ...current,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        const withProgress: OrbitStorageState = {
          ...prev,
          examProgress: {
            ...prev.examProgress,
            [examId]: {
              ...prev.examProgress[examId],
              [chapter.id]: updated,
            },
          },
        };
        return recordActivity(withProgress, {
          scope: 'exam',
          examId,
          chapterId: chapter.id,
          chapterTitle: chapter.title,
          subject: chapter.subject,
          classLevel: chapter.classLevel,
          action: actionLabel,
        });
      });
    },
    []
  );

  const handleUpdateCommonChapter = useCallback(
    (
      chapter: CommonChapterDefinition,
      patch: Partial<ChapterProgress>,
      actionLabel: string
    ) => {
      setState((prev) => {
        const current = prev.commonProgress[chapter.id] ?? createEmptyChapterProgress();
        const updated: ChapterProgress = {
          ...current,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        const withProgress: OrbitStorageState = {
          ...prev,
          commonProgress: {
            ...prev.commonProgress,
            [chapter.id]: updated,
          },
        };
        return recordActivity(withProgress, {
          scope: 'common',
          chapterId: chapter.id,
          chapterTitle: chapter.title,
          subject: chapter.subject,
          classLevel: chapter.classLevel,
          action: actionLabel,
        });
      });
    },
    []
  );

  const handleConfirmReset = useCallback(() => {
    if (!pendingReset) return;
    if (pendingReset.kind === 'exam') {
      const targetId = pendingReset.examId;
      setState((prev) => ({
        ...prev,
        examProgress: {
          ...prev.examProgress,
          [targetId]: {},
        },
        recentActivity: prev.recentActivity.filter((a) => a.examId !== targetId),
      }));
    } else {
      setState((prev) => ({
        ...prev,
        commonProgress: {},
        recentActivity: prev.recentActivity.filter((a) => a.scope !== 'common'),
      }));
    }
    setPendingReset(null);
  }, [pendingReset]);

  const handleUpdatePreferences = useCallback((patch: Partial<StudyPreferences>) => {
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  }, []);

  const overallStats = useMemo(() => computeAllExamsAggregateStats(state), [state]);
  const commonStats = useMemo(() => computeCommonPcmStats(state), [state]);
  const studyStreak = useMemo(() => computeStudyStreak(state.studyDates), [state.studyDates]);

  const upcomingTargets = useMemo(() => {
    const targets: Array<{
      title: string;
      context: string;
      priority: string;
      onClick: () => void;
    }> = [];

    const firstIncompleteCommon = COMMON_PCM_CHAPTERS.find(
      (ch) =>
        ch.priority === 'high' &&
        getChapterCompletionState(getChapterProgress(state.commonProgress, ch.id)) !== 'completed'
    );
    if (firstIncompleteCommon) {
      targets.push({
        title: firstIncompleteCommon.title,
        context: `Common Core · ${firstIncompleteCommon.subject}`,
        priority: 'high',
        onClick: () => navigateTo('common'),
      });
    }

    for (const examId of [activeExamId, 'JEE_MAIN', 'MET'] as ExamId[]) {
      const match = EXAM_CHAPTERS[examId].find(
        (ch) =>
          ch.priority === 'high' &&
          getChapterCompletionState(getChapterProgress(state.examProgress[examId], ch.id)) !==
            'completed'
      );
      if (match && targets.length < 3 && !targets.some((t) => t.title === match.title)) {
        targets.push({
          title: match.title,
          context: `${EXAM_DISPLAY_NAMES[examId]} · ${match.classLevel}`,
          priority: 'high',
          onClick: () => handleSelectExam(examId),
        });
      }
    }

    return targets.slice(0, 3);
  }, [state, activeExamId, handleSelectExam, navigateTo]);

  const reducedMotion = state.preferences.reducedMotion;
  const ambientMode = activeSection !== 'overview';

  return (
    <div
      className="relative min-h-screen bg-[#04060d] text-slate-100"
      data-active-section={activeSection}
      data-active-exam={activeExamId}
    >
      {/* 3D Keplerian Solar System Scene (or static fallback when disabled in Settings) */}
      {state.preferences.enable3D ? (
        <SpaceScene
          scrollRef={scrollRef}
          reducedMotion={reducedMotion}
          ambientMode={ambientMode}
          observatoryMode={observatoryMode}
          speedMultiplier={solarSpeed}
          paused={solarPaused}
          selectedBody={selectedBody}
          onSelectBody={(sel) => setSelectedBody(sel)}
          resetCameraSignal={resetCameraSignal}
        />
      ) : (
        <div
          className="orbit-fallback-sky pointer-events-none fixed inset-0 z-0"
          aria-hidden="true"
        />
      )}

      {observatoryMode && state.preferences.enable3D && (
        <SolarSystemDock
          speedMultiplier={solarSpeed}
          paused={solarPaused}
          selectedBody={selectedBody}
          onChangeSpeed={setSolarSpeed}
          onTogglePause={() => setSolarPaused((p) => !p)}
          onSelectBody={setSelectedBody}
          onResetView={() => setResetCameraSignal((n) => n + 1)}
          onExit={() => {
            setObservatoryMode(false);
            setSelectedBody(null);
          }}
        />
      )}

      {/* Floating celestial details when user clicks a planet, moon, or Sun right from the front Hero screen */}
      {!observatoryMode && activeSection === 'overview' && selectedBody && state.preferences.enable3D && (
        <CelestialInfoPanel
          selection={selectedBody}
          variant="hero"
          onSelectBody={(next) => setSelectedBody(next)}
          onClose={() => setSelectedBody(null)}
          onOpenObservatory={() => setObservatoryMode(true)}
        />
      )}

      {!observatoryMode && (
        <>
          <Navbar
            activeSection={activeSection}
            onNavigate={navigateTo}
            onOpenTracker={() => navigateTo('tracker')}
            user={user}
            onOpenAuth={() => setAuthModalOpen(true)}
          />

          <main className="relative z-10 min-h-screen">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSection}
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeSection === 'overview' && (
                  <>
                    <HeroSection
                      overallStats={overallStats}
                      commonStats={commonStats}
                      studyStreak={studyStreak}
                      upcomingTargets={upcomingTargets}
                      onEnterUniverse={() => navigateTo('exams')}
                      onOpenCommonCore={() => navigateTo('common')}
                      onExploreSolarSystem={
                        state.preferences.enable3D ? () => setObservatoryMode(true) : undefined
                      }
                      onSelectExam={handleSelectExam}
                      reducedMotion={reducedMotion}
                    />
                    <MissionControl
                      state={state}
                      activeExamId={activeExamId}
                      onSelectExam={handleSelectExam}
                    />
                  </>
                )}

            {activeSection === 'exams' && (
              <div className="pt-14">
                <MissionControl
                  state={state}
                  activeExamId={activeExamId}
                  onSelectExam={handleSelectExam}
                />
              </div>
            )}

            {activeSection === 'tracker' && (
              <ChapterTracker
                state={state}
                activeExamId={activeExamId}
                onSelectExam={handleSelectExam}
                onUpdateChapter={handleUpdateExamChapter}
                onResetExamRequest={(examId) => setPendingReset({ kind: 'exam', examId })}
              />
            )}

            {activeSection === 'common' && (
              <CommonCoreSection
                state={state}
                onUpdateCommon={handleUpdateCommonChapter}
              />
            )}

            {activeSection === 'progress' && (
              <ProgressDashboard
                state={state}
                onOpenExam={handleSelectExam}
                onOpenCommonCore={() => navigateTo('common')}
              />
            )}

            {activeSection === 'settings' && (
              <SettingsView
                state={state}
                user={user}
                syncStatus={syncStatus}
                lastSyncedAt={lastSyncedAt}
                syncError={syncError}
                onOpenAuth={() => setAuthModalOpen(true)}
                onSyncNow={handleSyncNow}
                onSignOut={handleSignOut}
                onImportState={(next) => setState(next)}
                onResetExamRequest={(examId) => setPendingReset({ kind: 'exam', examId })}
                onResetCommonRequest={() => setPendingReset({ kind: 'common' })}
                onUpdatePreferences={handleUpdatePreferences}
              />
            )}
          </motion.div>
            </AnimatePresence>
          </main>

          <footer className="relative z-10 border-t border-slate-400/12 bg-[#04060d]/90 px-4 py-8 sm:px-6 lg:px-10">
            <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-4 text-xs text-slate-500 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="font-display font-semibold tracking-[0.02em] text-slate-300">
                  Syllabus Checklist
                </span>
                <span aria-hidden="true">·</span>
                <span>Engineering Entrance Preparation Tracker 2027</span>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                {EXAMS.map((exam) => (
                  <button
                    key={exam.id}
                    type="button"
                    onClick={() => handleSelectExam(exam.id)}
                    className="transition-colors hover:text-sky-200"
                  >
                    {exam.name}
                  </button>
                ))}
              </div>
            </div>
          </footer>
        </>
      )}

      <ConfirmModal
        open={pendingReset !== null}
        title={
          pendingReset?.kind === 'exam'
            ? `Reset ${EXAM_DISPLAY_NAMES[pendingReset.examId]} progress?`
            : 'Reset Common Core progress?'
        }
        description={
          pendingReset?.kind === 'exam'
            ? `All theory, PYQ counts, and revision checkmarks for ${EXAM_DISPLAY_NAMES[pendingReset.examId]} will be cleared. Your other exams and Common Core progress will remain untouched.`
            : 'All theory, PYQ counts, and revision checkmarks inside Common Core (PCM and English/Aptitude) will be cleared. Exam-specific trackers will remain untouched.'
        }
        confirmLabel={
          pendingReset?.kind === 'exam'
            ? `Reset ${EXAM_DISPLAY_NAMES[pendingReset.examId]}`
            : 'Reset Common Core'
        }
        onConfirm={handleConfirmReset}
        onCancel={() => setPendingReset(null)}
      />

      <AuthModal
        open={authModalOpen}
        user={user}
        syncStatus={syncStatus}
        lastSyncedAt={lastSyncedAt}
        syncError={syncError}
        onSyncNow={handleSyncNow}
        onSignOut={handleSignOut}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}
