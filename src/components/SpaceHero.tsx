import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AnimatedNumber } from './AnimatedNumber';
import { FallbackPlanet } from './FallbackPlanet';
import { SceneBoundary } from './SceneBoundary';
import { ArrowDown, ArrowRight } from './Icons';
import { detectWebGL, prefersSaveData } from '../hooks/useEnvironment';
import { formatPercent, percentValue } from '../lib/stats';
import type { FlatChapter, ProgressStats, TargetItem } from '../lib/types';

gsap.registerPlugin(ScrollTrigger);

const EarthScene = lazy(() => import('./EarthScene'));

interface SpaceHeroProps {
  overall: ProgressStats;
  targets: TargetItem[];
  examCount: number;
  totalChapters: number;
  graphics: 'auto' | 'static';
  reducedMotion: boolean;
  onEnter: () => void;
  onExploreExams: () => void;
  onOpenTarget: (chapter: FlatChapter) => void;
}

export function SpaceHero({
  overall,
  targets,
  examCount,
  totalChapters,
  graphics,
  reducedMotion,
  onEnter,
  onExploreExams,
  onOpenTarget,
}: SpaceHeroProps) {
  const heroRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [webglOk] = useState<boolean>(() => detectWebGL());
  const [saveData] = useState<boolean>(() => prefersSaveData());
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(() => (typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'));
  const [shouldLoad3D, setShouldLoad3D] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);

  const canUse3D = graphics === 'auto' && webglOk && !reducedMotion && !saveData;
  const render3D = canUse3D && shouldLoad3D && !sceneFailed;
  const showFallback = !render3D || !sceneReady;

  const handleSceneReady = useCallback(() => setSceneReady(true), []);
  const handleSceneError = useCallback(() => {
    setSceneFailed(true);
    setSceneReady(false);
  }, []);

  // Track whether the planet stage is on screen and the tab is visible so the GPU loop can pause.
  useEffect(() => {
    const node = stageRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.02 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onVisibility = () => setPageVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Lazy-load the expensive 3D chunk after first paint / idle, and only if it can be shown.
  useEffect(() => {
    if (!canUse3D) {
      setSceneReady(false);
      setSceneFailed(false);
      return;
    }
    if (!inView || shouldLoad3D) return;
    let timer = 0;
    let idleId = 0;
    const load = () => setShouldLoad3D(true);
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(load, { timeout: 1000 });
    } else {
      timer = window.setTimeout(load, 260);
    }
    return () => {
      if (timer) window.clearTimeout(timer);
      if (idleId && typeof w.cancelIdleCallback === 'function') w.cancelIdleCallback(idleId);
    };
  }, [canUse3D, inView, shouldLoad3D]);

  useLayoutEffect(() => {
    if (reducedMotion || !heroRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-hero-animate]',
        { y: 26, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.95,
          ease: 'power3.out',
          stagger: 0.085,
          delay: 0.08,
          clearProps: 'transform,opacity',
        },
      );
      if (stageRef.current) {
        gsap.to(stageRef.current, {
          y: () => (window.innerWidth < 760 ? 22 : 58),
          ease: 'none',
          scrollTrigger: {
            trigger: heroRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.5,
          },
        });
      }
    }, heroRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  const nextTarget = targets[0];
  const renderLabel = render3D
    ? sceneReady
      ? '3D · ADAPTIVE QUALITY'
      : '3D · CALIBRATING'
    : reducedMotion
      ? 'STATIC · REDUCED MOTION'
      : graphics === 'static'
        ? 'STATIC · MANUAL MODE'
        : 'STATIC FALLBACK';

  return (
    <section id="overview" className="hero" aria-labelledby="hero-title" ref={heroRef}>
      <div className="hero__ambient" aria-hidden="true" />
      <div className="hero__grid-lines" aria-hidden="true" />

      <div className="container hero__inner">
        <div className="hero__main">
          <div className="hero__copy">
            <p className="hero__eyebrow" data-hero-animate>
              <span className="pulse-dot" aria-hidden="true" />
              MISSION CONTROL
              <span className="hero__eyebrow-sep" aria-hidden="true">
                /
              </span>
              2027 ENTRANCE SEASON
            </p>

            <h1 id="hero-title" className="hero__title" data-hero-animate>
              <span className="hero__title-line">YOUR NEXT MISSION</span>{' '}
              <span className="hero__title-line hero__title-line--accent">STARTS HERE.</span>
            </h1>

            <p className="hero__subtitle" data-hero-animate>
              One syllabus. Multiple opportunities. One destination.
            </p>

            <p className="hero__support" data-hero-animate>
              Seven engineering entrances. One calm command centre for theory, PYQ practice and revision — with every
              chapter, every mark and every streak kept privately on this device.
            </p>

            <div className="hero__actions" data-hero-animate>
              <button type="button" className="btn btn--primary btn--lg hero__cta" onClick={onEnter}>
                <span>ENTER YOUR STUDY UNIVERSE</span>
                <ArrowDown width={17} height={17} />
              </button>
              <button type="button" className="btn btn--ghost" onClick={onExploreExams}>
                Explore exams
                <ArrowRight width={16} height={16} />
              </button>
            </div>

            <div className="hero__meta" data-hero-animate>
              <span className="hero__meta-item">
                <span className="hero__meta-dot" aria-hidden="true" />
                Local-first · works offline
              </span>
              <span className="hero__meta-item">
                {examCount} exams · {totalChapters} chapters mapped
              </span>
            </div>
          </div>

          <div className="planet-stage" ref={stageRef}>
            <div className="planet-stage__glow" aria-hidden="true" />
            <div className="planet-stage__reticle" aria-hidden="true" />
            <div className="planet-stage__scene">
              {showFallback ? <FallbackPlanet /> : null}
              {render3D ? (
                <div className={`planet-stage__canvas ${sceneReady ? 'is-ready' : ''}`}>
                  <SceneBoundary onError={handleSceneError}>
                    <Suspense fallback={null}>
                      <EarthScene active={inView && pageVisible} onReady={handleSceneReady} />
                    </Suspense>
                  </SceneBoundary>
                </div>
              ) : null}
            </div>

            <div className="planet-hud planet-hud--top" aria-hidden="true">
              <span className="hud-live-dot" />
              ORBIT-01 <span className="hud-slash">//</span> EARTH
            </div>
            <div className="planet-hud planet-hud--aside" data-mode={render3D && sceneReady ? 'live' : 'static'}>
              {renderLabel}
            </div>
            <div className="planet-ticks" aria-hidden="true">
              <span>N 27.9°</span>
              <span>E 78.0°</span>
              <span>SYNC LOCAL</span>
            </div>

            <aside className="planet-glass planet-glass--orbit" aria-label="Current preparation orbit">
              <div className="planet-glass__ring" aria-hidden="true">
                <svg viewBox="0 0 44 44">
                  <circle cx="22" cy="22" r="18" className="ring-track" />
                  <circle
                    cx="22"
                    cy="22"
                    r="18"
                    className="ring-value"
                    strokeDasharray={`${2 * Math.PI * 18}`}
                    strokeDashoffset={`${2 * Math.PI * 18 * (1 - percentValue(overall.completed, overall.total) / 100)}`}
                  />
                </svg>
              </div>
              <div>
                <span className="planet-glass__label">CURRENT ORBIT</span>
                <strong className="planet-glass__value">{formatPercent(overall.completionPct)}</strong>
                <span className="planet-glass__caption">
                  {overall.completed} of {overall.total} chapters complete
                </span>
              </div>
            </aside>

            {nextTarget ? (
              <button
                type="button"
                className="planet-glass planet-glass--target"
                onClick={() => onOpenTarget(nextTarget.chapter)}
                aria-label={`Open next priority target: ${nextTarget.chapter.title}`}
              >
                <span className="planet-glass__label">
                  <span className="planet-glass__target-dot" aria-hidden="true" />
                  NEXT PRIORITY · {nextTarget.chapter.exam}
                </span>
                <strong className="planet-glass__target-title">{nextTarget.chapter.title}</strong>
                <span className="planet-glass__caption">
                  {nextTarget.chapter.cls} · {nextTarget.chapter.subject}
                </span>
                <ArrowRight className="planet-glass__arrow" width={15} height={15} />
              </button>
            ) : (
              <div className="planet-glass planet-glass--target planet-glass--target-done">
                <span className="planet-glass__label">NEXT PRIORITY</span>
                <strong className="planet-glass__target-title">All priority chapters cleared</strong>
                <span className="planet-glass__caption">Keep the orbit steady with revision.</span>
              </div>
            )}
          </div>
        </div>

        <div className="hero-telemetry" data-hero-animate aria-label="Preparation overview from saved data">
          <div className="telemetry-cell telemetry-cell--primary">
            <span className="telemetry-cell__label">OVERALL PREPARATION</span>
            <span className="telemetry-cell__value telemetry-cell__value--accent">
              <AnimatedNumber value={overall.completionPct} format={formatPercent} />
            </span>
            <span className="telemetry-cell__caption">
              {overall.completed} / {overall.total} chapters complete
            </span>
          </div>
          <div className="telemetry-cell">
            <span className="telemetry-cell__label">TOTAL CHAPTERS</span>
            <span className="telemetry-cell__value">
              <AnimatedNumber value={overall.total} />
            </span>
            <span className="telemetry-cell__caption">across {examCount} exam syllabuses</span>
          </div>
          <div className="telemetry-cell">
            <span className="telemetry-cell__label">THEORY COMPLETED</span>
            <span className="telemetry-cell__value">
              <AnimatedNumber value={overall.theory} />
            </span>
            <span className="telemetry-cell__caption">of {overall.total} chapters</span>
          </div>
          <div className="telemetry-cell">
            <span className="telemetry-cell__label">PYQ COMPLETED</span>
            <span className="telemetry-cell__value">
              <AnimatedNumber value={overall.pyqDone} />
            </span>
            <span className="telemetry-cell__caption">chapters marked PYQ done</span>
          </div>
          <div className="telemetry-cell">
            <span className="telemetry-cell__label">REVISION COMPLETED</span>
            <span className="telemetry-cell__value">
              <AnimatedNumber value={overall.revision} />
            </span>
            <span className="telemetry-cell__caption">of {overall.total} chapters</span>
          </div>
        </div>

        <p className="hero__definition">
          <span>How progress is counted:</span> a chapter is complete when both Theory and Revision are checked. PYQ
          completed counts chapters marked “PYQ practice completed”.
        </p>
      </div>
    </section>
  );
}
