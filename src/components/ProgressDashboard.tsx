import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { COMMON_PCM_CHAPTERS, EXAM_DISPLAY_NAMES, EXAMS } from '../data/syllabus';
import { ExamId, OrbitStorageState } from '../types/orbit';
import {
  computeAllExamsAggregateStats,
  computeClassBreakdown,
  computeCommonNonPcmStats,
  computeCommonPcmStats,
  computeExamStats,
  computeSubjectBreakdown,
  formatRelativeTime,
  getChapterCompletionState,
  getChapterProgress,
} from '../utils/analytics';
import { computeStudyStreak } from '../utils/storage';
import { ProgressRing } from './ProgressRing';

interface ProgressDashboardProps {
  state: OrbitStorageState;
  onOpenExam: (examId: ExamId) => void;
  onOpenCommonCore: () => void;
}

export const ProgressDashboard: React.FC<ProgressDashboardProps> = ({
  state,
  onOpenExam,
  onOpenCommonCore,
}) => {
  const aggregate = useMemo(() => computeAllExamsAggregateStats(state), [state]);
  const commonPcm = useMemo(() => computeCommonPcmStats(state), [state]);
  const commonNonPcm = useMemo(() => computeCommonNonPcmStats(state), [state]);
  const subjects = useMemo(() => computeSubjectBreakdown(state, 'all_exams'), [state]);
  const classes = useMemo(() => computeClassBreakdown(state), [state]);
  const streak = useMemo(() => computeStudyStreak(state.studyDates), [state.studyDates]);

  const examRows = useMemo(
    () =>
      EXAMS.map((exam) => ({
        exam,
        stats: computeExamStats(state, exam.id),
      })),
    [state]
  );

  // Incomplete high-priority Common Core chapters for immediate action
  const incompletePriority = useMemo(
    () =>
      COMMON_PCM_CHAPTERS.filter(
        (ch) =>
          ch.priority === 'high' &&
          getChapterCompletionState(getChapterProgress(state.commonProgress, ch.id)) !==
            'completed'
      ).slice(0, 6),
    [state.commonProgress]
  );

  return (
    <section
      aria-label="Progress analytics dashboard"
      className="relative z-10 mx-auto w-full max-w-[1280px] px-4 pt-28 pb-24 sm:px-6 lg:px-10"
    >
      <div className="border-b border-slate-400/15 pb-6">
        <p className="font-mono text-xs tracking-[0.18em] text-sky-300/85 uppercase">
          Analytics Telemetry
        </p>
        <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">
          Preparation Progress
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">
          Every percentage, count, and streak below is computed live from your saved checklist
          data stored offline in this browser.
        </p>
      </div>

      {/* Primary KPI Ring Row */}
      <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-4">
        <div className="orbit-panel flex flex-col items-center justify-center p-6 text-center lg:col-span-1">
          <ProgressRing
            percent={aggregate.overallPercent}
            size={136}
            strokeWidth={7}
            strokeColor="#7dd3fc"
            sublabel="All exams"
          />
          <div className="mt-4 font-display text-base font-medium text-slate-100">
            Overall Mastery
          </div>
          <div className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
            {aggregate.fullyCompleted} of {aggregate.totalChapters} chapters complete
          </div>
        </div>

        <div className="orbit-panel grid grid-cols-2 divide-x divide-y divide-slate-400/12 sm:grid-cols-3 lg:col-span-3 lg:divide-y-0">
          <div className="flex flex-col justify-between p-6">
            <span className="text-xs text-slate-400">Theory completed</span>
            <div className="mt-3 font-mono text-3xl font-semibold text-slate-50 tabular-nums">
              {aggregate.theoryDone}
            </div>
            <div className="mt-3">
              <div className="h-1 w-full bg-slate-800">
                <div
                  className="h-full bg-sky-300 transition-all duration-300"
                  style={{ width: `${aggregate.theoryPercent}%` }}
                />
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                {aggregate.theoryPercent}% of {aggregate.totalChapters}
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between p-6">
            <span className="text-xs text-slate-400">PYQ practice done</span>
            <div className="mt-3 font-mono text-3xl font-semibold text-slate-50 tabular-nums">
              {aggregate.pyqDone}
            </div>
            <div className="mt-3">
              <div className="h-1 w-full bg-slate-800">
                <div
                  className="h-full bg-indigo-300 transition-all duration-300"
                  style={{ width: `${aggregate.pyqPercent}%` }}
                />
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                {aggregate.totalPyqSolved.toLocaleString()} total questions solved
              </div>
            </div>
          </div>

          <div className="col-span-2 flex flex-col justify-between p-6 sm:col-span-1">
            <span className="text-xs text-slate-400">Revision completed</span>
            <div className="mt-3 font-mono text-3xl font-semibold text-slate-50 tabular-nums">
              {aggregate.revisionDone}
            </div>
            <div className="mt-3">
              <div className="h-1 w-full bg-slate-800">
                <div
                  className="h-full bg-slate-200 transition-all duration-300"
                  style={{ width: `${aggregate.revisionPercent}%` }}
                />
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                {aggregate.revisionPercent}% · Streak {streak} day{streak === 1 ? '' : 's'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Exam-wise & Common-core progress */}
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="orbit-panel p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-lg font-medium text-slate-50">
              Exam-wise Progress
            </h3>
            <span className="font-mono text-xs text-slate-400">{EXAMS.length} examinations</span>
          </div>

          <div className="mt-5 space-y-4">
            {examRows.map(({ exam, stats }) => (
              <button
                key={exam.id}
                type="button"
                onClick={() => onOpenExam(exam.id)}
                className="group block w-full text-left focus-visible:outline-2 focus-visible:outline-sky-300"
              >
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-medium text-slate-100 group-hover:text-sky-200">
                      {exam.name}
                    </span>
                    <span className="text-xs text-slate-500">
                      {stats.fullyCompleted}/{stats.totalChapters} done
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                    <span className="text-slate-400">{stats.totalPyqSolved} Qs</span>
                    <span className="w-9 text-right text-slate-100">{stats.overallPercent}%</span>
                  </div>
                </div>
                <div className="mt-2 h-1.5 w-full bg-slate-800/90">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${stats.overallPercent}%`,
                      backgroundColor: exam.accentHex,
                    }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Common Core + Class 11 vs 12 */}
        <div className="space-y-5">
          <div className="orbit-panel p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-medium text-slate-50">
                Common Core
              </h3>
              <button
                type="button"
                onClick={onOpenCommonCore}
                className="inline-flex items-center gap-1 text-xs text-sky-300 hover:text-sky-200"
              >
                Open <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <div className="mt-4 flex items-center gap-5">
              <ProgressRing
                percent={commonPcm.overallPercent}
                size={76}
                strokeWidth={5}
                strokeColor="#7dd3fc"
              />
              <div className="space-y-1 text-xs text-slate-300 tabular-nums">
                <div>
                  PCM Core: <strong className="font-mono text-slate-100">{commonPcm.fullyCompleted}/{commonPcm.totalChapters}</strong>
                </div>
                <div>
                  PYQs solved: <strong className="font-mono text-slate-100">{commonPcm.totalPyqSolved}</strong>
                </div>
                <div className="text-slate-400">
                  English &amp; Aptitude: {commonNonPcm.fullyCompleted}/{commonNonPcm.totalChapters}
                </div>
              </div>
            </div>
          </div>

          <div className="orbit-panel p-6">
            <h3 className="font-display text-lg font-medium text-slate-50">
              Class 11 vs Class 12
            </h3>
            <div className="mt-4 space-y-4">
              <div>
                <div className="flex justify-between text-xs tabular-nums">
                  <span className="text-slate-300">Class 11</span>
                  <span className="font-mono text-slate-100">
                    {classes.class11.overallPercent}% ({classes.class11.fullyCompleted}/{classes.class11.totalChapters})
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full bg-slate-800/90">
                  <div
                    className="h-full bg-slate-300 transition-all duration-300"
                    style={{ width: `${classes.class11.overallPercent}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs tabular-nums">
                  <span className="text-slate-300">Class 12</span>
                  <span className="font-mono text-slate-100">
                    {classes.class12.overallPercent}% ({classes.class12.fullyCompleted}/{classes.class12.totalChapters})
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full bg-slate-800/90">
                  <div
                    className="h-full bg-sky-300 transition-all duration-300"
                    style={{ width: `${classes.class12.overallPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Subject-wise progress */}
      <div className="orbit-panel mt-6 p-6">
        <h3 className="font-display text-lg font-medium text-slate-50">Subject-wise Breakdown</h3>
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {subjects.map(({ subject, stats }) => (
            <div key={subject} className="border-t border-slate-400/15 pt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-slate-200">{subject}</span>
                <span className="font-mono text-sm font-semibold text-sky-200 tabular-nums">
                  {stats.overallPercent}%
                </span>
              </div>
              <div className="mt-2.5 h-1.5 w-full bg-slate-800">
                <div
                  className="h-full bg-sky-300 transition-all duration-300"
                  style={{ width: `${stats.overallPercent}%` }}
                />
              </div>
              <div className="mt-2 text-[11px] text-slate-400 tabular-nums">
                {stats.fullyCompleted}/{stats.totalChapters} done · {stats.totalPyqSolved} Qs
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recently Updated & Incomplete Priority */}
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="orbit-panel p-6">
          <h3 className="font-display text-lg font-medium text-slate-50">
            Recently Updated Chapters
          </h3>
          {state.recentActivity.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">
              No updates recorded yet. Check off theory, PYQ practice, or revision in any chapter
              to see your study timeline appear here.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-400/12">
              {state.recentActivity.slice(0, 7).map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-100">
                      {item.chapterTitle}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {item.scope === 'exam' && item.examId
                        ? EXAM_DISPLAY_NAMES[item.examId] ?? item.examId
                        : 'Common Core'}{' '}
                      · {item.subject} · {item.action}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
                    {formatRelativeTime(item.timestamp)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="orbit-panel p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-medium text-slate-50">
              Incomplete High-Priority Chapters
            </h3>
            <button
              type="button"
              onClick={onOpenCommonCore}
              className="text-xs text-sky-300 hover:text-sky-200"
            >
              View all
            </button>
          </div>
          {incompletePriority.length === 0 ? (
            <p className="mt-4 text-sm text-emerald-300">
              All high-priority Common Core PCM chapters are completed.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-400/12">
              {incompletePriority.map((ch) => (
                <li key={ch.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-100">{ch.title}</div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {ch.classLevel} · {ch.subject}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenCommonCore}
                    className="inline-flex items-center gap-1 border border-slate-400/18 px-2.5 py-1 text-[11px] text-slate-300 hover:border-sky-300/40 hover:text-sky-100 shrink-0"
                  >
                    Study <ArrowRight className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};
