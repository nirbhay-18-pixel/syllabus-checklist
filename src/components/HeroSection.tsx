import React from 'react';
import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { ChapterDefinition, CommonChapterDefinition, ExamId, ProgressStats } from '../types/orbit';

interface HeroSectionProps {
  overallStats: ProgressStats;
  commonStats: ProgressStats;
  studyStreak: number;
  upcomingTargets: Array<{
    title: string;
    context: string;
    priority: string;
    onClick: () => void;
  }>;
  onEnterUniverse: () => void;
  onOpenCommonCore: () => void;
  onExploreSolarSystem?: () => void;
  onSelectExam: (examId: ExamId) => void;
  reducedMotion: boolean;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  overallStats,
  commonStats,
  studyStreak,
  upcomingTargets,
  onEnterUniverse,
  onOpenCommonCore,
  onExploreSolarSystem,
  reducedMotion,
}) => {
  const fadeProps = reducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] as const },
      };

  const metrics = [
    {
      label: 'Overall Preparation',
      value: `${overallStats.overallPercent}%`,
      detail: `${overallStats.fullyCompleted} chapters fully done`,
    },
    {
      label: 'Total Chapters',
      value: `${overallStats.totalChapters}`,
      detail: `${commonStats.totalChapters} common core PCM topics`,
    },
    {
      label: 'Theory Completed',
      value: `${overallStats.theoryDone}`,
      detail: `${overallStats.theoryPercent}% of all exam units`,
    },
    {
      label: 'PYQs Completed',
      value: `${overallStats.pyqDone}`,
      detail: `${overallStats.totalPyqSolved.toLocaleString()} questions solved`,
    },
    {
      label: 'Revision Completed',
      value: `${overallStats.revisionDone}`,
      detail: `${overallStats.revisionPercent}% revised across syllabus`,
    },
    {
      label: 'Study Streak',
      value: `${studyStreak}d`,
      detail: studyStreak > 0 ? 'Consecutive active days' : 'Start today to build streak',
    },
  ];

  return (
    <section
      aria-label="Overview hero"
      className="relative z-10 flex min-h-screen flex-col justify-between px-4 pt-24 pb-8 sm:px-6 lg:px-10"
    >
      <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-center py-4 lg:py-8">
        <motion.div {...fadeProps} className="max-w-3xl">
          <p className="font-mono text-xs tracking-[0.2em] text-sky-300/90 uppercase">
            Engineering Entrance Preparation · 2027
          </p>

          <h1
            className="mt-5 font-display text-[clamp(2.35rem,4.8vw,4.15rem)] leading-[1.06] font-semibold tracking-[-0.025em] text-slate-50"
            style={{ textWrap: 'balance' }}
          >
            Your next mission starts here.
          </h1>

          <p className="mt-5 max-w-[460px] text-base leading-relaxed text-slate-300 sm:text-lg">
            One syllabus. Multiple opportunities. One destination.
          </p>

          <p className="mt-4 max-w-[460px] text-sm leading-relaxed text-slate-400">
            Track Physics, Chemistry, Mathematics, English, and Aptitude across JEE Main, KIITEE,
            LPUNEST, GECET, AEEE, CUCET, and MET inside a unified offline workspace with
            complete, verified cross-exam syllabus mapping.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <button
              type="button"
              onClick={onEnterUniverse}
              className="group inline-flex min-h-[48px] shrink-0 whitespace-nowrap items-center gap-3 border border-sky-200/70 bg-sky-300/18 px-5 py-3 text-sm font-medium text-sky-50 transition-colors hover:border-sky-200 hover:bg-sky-300/28 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
            >
              <span>Enter Your Study Universe</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>

            <button
              type="button"
              onClick={onOpenCommonCore}
              className="inline-flex min-h-[48px] shrink-0 whitespace-nowrap items-center py-3 text-sm font-medium text-slate-300 underline decoration-slate-500/50 underline-offset-8 transition-colors hover:text-white hover:decoration-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
            >
              Common Core Chapters
            </button>

            {onExploreSolarSystem && (
              <button
                type="button"
                onClick={onExploreSolarSystem}
                className="inline-flex min-h-[48px] shrink-0 whitespace-nowrap items-center py-3 font-mono text-xs tracking-[0.06em] text-sky-200/90 uppercase underline decoration-sky-400/35 underline-offset-8 transition-colors hover:text-sky-100 hover:decoration-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
              >
                Explore Solar System
              </button>
            )}
          </div>
        </motion.div>
      </div>

      {/* Preparation Overview Strip anchored cleanly across the full container width */}
      <div className="mx-auto w-full max-w-[1280px]">
        <div className="orbit-panel grid grid-cols-2 divide-x divide-y divide-slate-400/12 md:grid-cols-3 lg:grid-cols-6 lg:divide-y-0">
          {metrics.map((m) => (
            <div key={m.label} className="px-5 py-3.5 sm:py-4">
              <div className="text-[11px] font-medium text-slate-400">{m.label}</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-50 tabular-nums">
                {m.value}
              </div>
              <div className="mt-1 text-[11px] text-slate-400/90 leading-snug">
                {m.detail}
              </div>
            </div>
          ))}
        </div>

        {/* Upcoming Study Targets */}
        {upcomingTargets.length > 0 && (
          <div className="mt-4 flex flex-col gap-3 border-t border-slate-400/15 pt-4 md:flex-row md:items-center md:justify-between">
            <span className="font-mono text-[11px] tracking-[0.14em] text-slate-400 uppercase shrink-0">
              Upcoming study targets
            </span>
            <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-3 md:ml-6">
              {upcomingTargets.map((target) => (
                <button
                  key={`${target.context}-${target.title}`}
                  type="button"
                  onClick={target.onClick}
                  className="group flex items-center justify-between gap-3 border border-slate-400/12 bg-[#0a0f1d]/82 px-3.5 py-2.5 text-left transition-colors hover:border-sky-300/35 focus-visible:outline-2 focus-visible:outline-sky-300"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-slate-100 group-hover:text-sky-100">
                      {target.title}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-slate-400">
                      {target.context}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-500 transition-colors group-hover:text-sky-300" />
                </button>
              ))}
            </div>
          </div>
        )}
        {/* Compact Cosmic Scale strip anchored at the bottom of the front screen */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-slate-400/12 pt-3 text-[11px] text-slate-400">
          <span>
            <span className="text-slate-200">Earth → Sun:</span> 149.6M km (1 AU · 8m 20s light) · Sun is{' '}
            <span className="font-mono text-amber-200 tabular-nums">109.3×</span> wider than Earth (~1.3M Earths fit inside)
          </span>
          <span>
            <span className="text-slate-200">Nearest star (Proxima Centauri):</span>{' '}
            <span className="font-mono text-sky-200 tabular-nums">4.24 ly</span> (268,770 AU · 16.8× wider than Earth) · Click any planet or moon above
          </span>
        </div>
      </div>
    </section>
  );
};

export type { ChapterDefinition, CommonChapterDefinition };
