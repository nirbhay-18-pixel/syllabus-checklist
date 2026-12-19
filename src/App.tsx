import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CommonSection } from './components/CommonSection';
import type { CommonFocusRequest } from './components/CommonStream';
import { ExamsSection } from './components/ExamsSection';
import { Footer } from './components/Footer';
import { MissionBrief } from './components/MissionBrief';
import { Nav } from './components/Nav';
import { ProgressSection } from './components/ProgressSection';
import { SettingsSection } from './components/SettingsSection';
import { SpaceHero } from './components/SpaceHero';
import { TrackerSection, type TrackerFocusRequest } from './components/TrackerSection';
import { detectWebGL, scrollToSection, usePrefersReducedMotion } from './hooks/useEnvironment';
import { useOrbit } from './hooks/useOrbit';
import { orbitData, totalChapters } from './lib/data';
import { getAllChapterStats, getUpcomingTargets } from './lib/stats';
import type { ExamCode, FlatChapter, OrbitState } from './lib/types';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const { state, storageOk, actions } = useOrbit();
  const { updateChapter, updateCommonTopic, resetExam, setSettings, replaceState } = actions;
  const reducedMotion = usePrefersReducedMotion();
  const [webglOk] = useState<boolean>(() => detectWebGL());

  const selectedExam = state.meta.settings.lastExam;
  const [trackerFocus, setTrackerFocus] = useState<TrackerFocusRequest | null>(null);
  const [commonFocus, setCommonFocus] = useState<CommonFocusRequest | null>(null);
  const focusCounter = useRef(0);

  const overall = useMemo(() => getAllChapterStats(state.legacy), [state.legacy]);
  const targets = useMemo(() => getUpcomingTargets(state.legacy, 3), [state.legacy]);

  // Scroll-triggered section reveals. Elements stay fully visible when motion is reduced.
  useEffect(() => {
    if (reducedMotion) return;
    const ctx = gsap.context(() => {
      const elements = gsap.utils.toArray<HTMLElement>('[data-reveal]');
      elements.forEach((element) => {
        gsap.fromTo(
          element,
          { y: 28, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.85,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: element,
              start: 'top 91%',
              once: true,
            },
          },
        );
      });
    });

    let refreshTimer = 0;
    const scheduleRefresh = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 180);
    };
    const main = document.getElementById('main-content');
    let observer: ResizeObserver | null = null;
    if (main && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(scheduleRefresh);
      observer.observe(main);
    }
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener('load', onLoad);
    const initialRefresh = window.setTimeout(onLoad, 700);

    return () => {
      observer?.disconnect();
      window.clearTimeout(refreshTimer);
      window.clearTimeout(initialRefresh);
      window.removeEventListener('load', onLoad);
      ctx.revert();
    };
  }, [reducedMotion]);

  const selectExam = useCallback(
    (exam: ExamCode) => {
      setTrackerFocus(null);
      setSettings({ lastExam: exam });
    },
    [setSettings],
  );

  const openExam = useCallback(
    (exam: ExamCode) => {
      setTrackerFocus(null);
      setSettings({ lastExam: exam });
      scrollToSection('tracker');
    },
    [setSettings],
  );

  const openChapter = useCallback(
    (chapter: FlatChapter) => {
      focusCounter.current += 1;
      if (chapter.exam !== selectedExam) setSettings({ lastExam: chapter.exam });
      setTrackerFocus({ exam: chapter.exam, key: chapter.key, nonce: focusCounter.current });
      scrollToSection('tracker');
    },
    [selectedExam, setSettings],
  );

  const openTopic = useCallback((topicId: string) => {
    focusCounter.current += 1;
    setCommonFocus({ topicId, nonce: focusCounter.current });
    scrollToSection('common');
  }, []);

  const handleImportState = useCallback(
    (next: OrbitState) => {
      setTrackerFocus(null);
      setCommonFocus(null);
      replaceState(next);
    },
    [replaceState],
  );

  const handleResetExam = useCallback(
    (exam: ExamCode) => {
      setTrackerFocus(null);
      resetExam(exam);
    },
    [resetExam],
  );

  const handleSetGraphics = useCallback(
    (graphics: 'auto' | 'static') => {
      setSettings({ graphics });
    },
    [setSettings],
  );

  const enterUniverse = useCallback(() => scrollToSection('tracker'), []);
  const exploreExams = useCallback(() => scrollToSection('exams'), []);
  const openCommon = useCallback(() => scrollToSection('common'), []);

  return (
    <div className="site-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <div className="space-backdrop" aria-hidden="true">
        <div className="space-backdrop__stars space-backdrop__stars--a" />
        <div className="space-backdrop__stars space-backdrop__stars--b" />
        <div className="space-backdrop__nebula space-backdrop__nebula--one" />
        <div className="space-backdrop__nebula space-backdrop__nebula--two" />
        <div className="space-backdrop__grid" />
      </div>

      <Nav reducedMotion={reducedMotion} />

      <main id="main-content">
        <SpaceHero
          overall={overall}
          targets={targets}
          examCount={orbitData.meta.legacyExamCount}
          totalChapters={totalChapters}
          graphics={state.meta.settings.graphics}
          reducedMotion={reducedMotion}
          onEnter={enterUniverse}
          onExploreExams={exploreExams}
          onOpenTarget={openChapter}
        />

        <MissionBrief legacy={state.legacy} meta={state.meta} onOpenChapter={openChapter} onOpenTopic={openTopic} />

        <ExamsSection legacy={state.legacy} selectedExam={selectedExam} onOpenExam={openExam} />

        <TrackerSection
          legacy={state.legacy}
          selectedExam={selectedExam}
          lastStudied={state.meta.lastStudied}
          focusRequest={trackerFocus}
          onSelectExam={selectExam}
          onUpdateChapter={updateChapter}
        />

        <CommonSection common={state.common} focusRequest={commonFocus} onUpdateTopic={updateCommonTopic} />

        <ProgressSection
          legacy={state.legacy}
          common={state.common}
          meta={state.meta}
          onOpenExam={openExam}
          onOpenChapter={openChapter}
          onOpenCommon={openCommon}
        />

        <SettingsSection
          state={state}
          storageOk={storageOk}
          reducedMotion={reducedMotion}
          webglOk={webglOk}
          onImportState={handleImportState}
          onResetExam={handleResetExam}
          onSetGraphics={handleSetGraphics}
        />
      </main>

      <Footer />
    </div>
  );
}
