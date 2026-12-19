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
  getStorageKeyForUser,
  loadOrbitState,
  migrateAndValidateState,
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
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [recoveryUserId, setRecoveryUserId] = useState<string | null>(null);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const scrollRef = useRef(0);
  const latestStateRef = useRef(state);
  const syncedUserIdRef = useRef<string | null>(null);
  const activeUserIdRef = useRef<string | null>(null);
  const storageScopeRef = useRef<string | null>(null);
  const syncGenerationRef = useRef(0);
  const suppressAutoPushRef = useRef(false);
  const suppressNextLocalSaveRef = useRef(false);

  useEffect(() => {
    latestStateRef.current = state;
  }, [state]);

  // Detect invalid/expired auth or password recovery link errors returned in the URL
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const searchParams = new URLSearchParams(window.location.search);
    const errorCode = hashParams.get('error_code') || searchParams.get('error_code');
    const errorParam = hashParams.get('error') || searchParams.get('error');
    const errorDesc =
      hashParams.get('error_description') || searchParams.get('error_description');

    if (errorCode || errorParam) {
      const friendly =
        errorCode === 'otp_expired' || /expired|invalid/i.test(errorDesc ?? '')
          ? 'This verification or password reset link is invalid or has expired. Request a new link below.'
          : 'Unable to complete authentication from that link. Please try again.';
      setRecoveryError(friendly);
      setIsPasswordRecovery(true);
      setAuthModalOpen(true);

      // Remove error query/hash parameters so refreshes do not re-trigger the alert.
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState(null, '', cleanUrl);
    }
  }, []);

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

  // Persist every state change to the strictly scoped localStorage key for the active account (or guest)
  useEffect(() => {
    if (suppressNextLocalSaveRef.current) {
      suppressNextLocalSaveRef.current = false;
      return;
    }
    saveOrbitState(state, storageScopeRef.current);
  }, [state]);

  // Multi-tab sync strictly scoped to the currently active user (or guest)
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      const activeKey = getStorageKeyForUser(activeUserIdRef.current);
      if (event.key !== activeKey || !event.newValue) return;
      try {
        const parsed = migrateAndValidateState(JSON.parse(event.newValue));
        if (!parsed) return;
        suppressAutoPushRef.current = true;
        suppressNextLocalSaveRef.current = true;
        setState(parsed);
        setActiveExamId(parsed.preferences.lastExamId || 'JEE_MAIN');
      } catch {
        // Ignore malformed external storage writes.
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const clearAuthenticatedContext = useCallback(() => {
    syncGenerationRef.current += 1;
    syncedUserIdRef.current = null;
    activeUserIdRef.current = null;
    storageScopeRef.current = null;
    suppressAutoPushRef.current = true;
    suppressNextLocalSaveRef.current = true;
    const guestState = loadOrbitState(null);
    setState(guestState);
    setActiveExamId(guestState.preferences.lastExamId || 'JEE_MAIN');
    setPendingReset(null);
    setSyncStatus('idle');
    setSyncError(null);
    setLastSyncedAt(null);
  }, []);

  const hydrateFromCloud = useCallback(async (userId: string, generation: number) => {
    if (!supabase) return;
    const isStale = () =>
      syncGenerationRef.current !== generation || activeUserIdRef.current !== userId;

    setSyncStatus('syncing');
    setSyncError(null);
    try {
      // Snapshot ONLY this user's scoped local storage (never guest or prior user state).
      const scopedLocalSnapshot = loadOrbitState(userId);
      const cloudRow = await fetchCloudTrackerState(userId);
      if (isStale()) return;

      if (cloudRow) {
        const merged = mergeTrackerStates(scopedLocalSnapshot, cloudRow.state);
        storageScopeRef.current = userId;
        suppressAutoPushRef.current = true;
        setState(merged);
        setActiveExamId(merged.preferences.lastExamId || 'JEE_MAIN');
        const ts = await pushCloudTrackerState(userId, merged);
        if (isStale()) return;
        setLastSyncedAt(ts);
      } else if (hasAnyProgress(scopedLocalSnapshot)) {
        storageScopeRef.current = userId;
        suppressAutoPushRef.current = true;
        setState(scopedLocalSnapshot);
        setActiveExamId(scopedLocalSnapshot.preferences.lastExamId || 'JEE_MAIN');
        const ts = await pushCloudTrackerState(userId, scopedLocalSnapshot);
        if (isStale()) return;
        setLastSyncedAt(ts);
      } else {
        storageScopeRef.current = userId;
        suppressAutoPushRef.current = true;
        setState(scopedLocalSnapshot);
        setActiveExamId(scopedLocalSnapshot.preferences.lastExamId || 'JEE_MAIN');
        setLastSyncedAt(new Date().toISOString());
      }
      syncedUserIdRef.current = userId;
      setSyncStatus('synced');
    } catch (err) {
      if (isStale()) return;
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Unable to sync with Supabase.');
    }
  }, []);

  const activateAccountScope = useCallback(
    (nextUser: User) => {
      const generation = ++syncGenerationRef.current;
      activeUserIdRef.current = nextUser.id;
      storageScopeRef.current = nextUser.id;
      syncedUserIdRef.current = null;
      setPendingReset(null);

      // Immediately isolate in-memory state to the newly authenticated user's own local bucket
      // so the previous account's chapters are never displayed or merged.
      const userLocalState = loadOrbitState(nextUser.id);
      suppressAutoPushRef.current = true;
      suppressNextLocalSaveRef.current = true;
      setState(userLocalState);
      setActiveExamId(userLocalState.preferences.lastExamId || 'JEE_MAIN');

      void hydrateFromCloud(nextUser.id, generation);
    },
    [hydrateFromCloud]
  );

  // Listen to Supabase Auth session changes
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const nextUser = data.session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        if (window.location.hash.includes('type=recovery')) {
          setIsPasswordRecovery(true);
          setRecoveryUserId(nextUser.id);
          setRecoveryError(null);
          setAuthModalOpen(true);
        } else if (activeUserIdRef.current !== nextUser.id) {
          activateAccountScope(nextUser);
        }
      } else {
        clearAuthenticatedContext();
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
        setRecoveryUserId(nextUser?.id ?? null);
        setRecoveryError(null);
        setAuthModalOpen(true);
        return;
      }

      if (event === 'SIGNED_OUT' || !nextUser) {
        setIsPasswordRecovery(false);
        setRecoveryUserId(null);
        clearAuthenticatedContext();
        return;
      }

      if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        // Keep current scope if same account; switch strictly if user ID changed.
        if (activeUserIdRef.current !== nextUser.id) {
          activateAccountScope(nextUser);
        }
        return;
      }

      if (activeUserIdRef.current !== nextUser.id) {
        activateAccountScope(nextUser);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [activateAccountScope, clearAuthenticatedContext]);

  // Debounced cloud sync whenever progress changes while signed in
  useEffect(() => {
    if (!supabase || !user || isPasswordRecovery) return;
    if (syncedUserIdRef.current !== user.id || activeUserIdRef.current !== user.id) return;
    if (suppressAutoPushRef.current) {
      suppressAutoPushRef.current = false;
      return;
    }

    const targetUserId = user.id;
    const generation = syncGenerationRef.current;
    const snapshot = state;
    const timer = window.setTimeout(() => {
      if (syncGenerationRef.current !== generation || activeUserIdRef.current !== targetUserId) {
        return;
      }
      setSyncStatus('syncing');
      setSyncError(null);
      void pushCloudTrackerState(targetUserId, snapshot)
        .then((ts) => {
          if (
            syncGenerationRef.current !== generation ||
            activeUserIdRef.current !== targetUserId
          ) {
            return;
          }
          setLastSyncedAt(ts);
          setSyncStatus('synced');
        })
        .catch((err) => {
          if (
            syncGenerationRef.current !== generation ||
            activeUserIdRef.current !== targetUserId
          ) {
            return;
          }
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : 'Cloud sync failed.');
        });
    }, 800);

    return () => window.clearTimeout(timer);
  }, [state, user, isPasswordRecovery]);

  const handleSyncNow = useCallback(() => {
    if (!user || isPasswordRecovery) return;
    const generation = ++syncGenerationRef.current;
    void hydrateFromCloud(user.id, generation);
  }, [user, isPasswordRecovery, hydrateFromCloud]);

  const handleSignOut = useCallback(async () => {
    // Clear local in-memory account state immediately even if network sign-out fails.
    setIsPasswordRecovery(false);
    setRecoveryUserId(null);
    setRecoveryError(null);
    setUser(null);
    clearAuthenticatedContext();
    if (!supabase) return;
    await supabase.auth.signOut();
  }, [clearAuthenticatedContext]);

  const handleRecoveryComplete = useCallback(() => {
    setIsPasswordRecovery(false);
    setRecoveryUserId(null);
    setRecoveryError(null);
    if (user && activeUserIdRef.current !== user.id) {
      activateAccountScope(user);
    }
  }, [user, activateAccountScope]);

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
        isPasswordRecovery={isPasswordRecovery}
        recoveryUserId={recoveryUserId}
        recoveryError={recoveryError}
        onRecoveryComplete={handleRecoveryComplete}
        onSyncNow={handleSyncNow}
        onSignOut={handleSignOut}
        onClose={() => {
          setAuthModalOpen(false);
          if (recoveryError) {
            setRecoveryError(null);
            setIsPasswordRecovery(false);
          }
        }}
      />
    </div>
  );
}
