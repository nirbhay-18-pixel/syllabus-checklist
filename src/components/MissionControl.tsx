import React from 'react';
import { ArrowRight } from 'lucide-react';
import { EXAMS } from '../data/syllabus';
import { ExamId, OrbitStorageState } from '../types/orbit';
import { computeExamStats } from '../utils/analytics';
import { ProgressRing } from './ProgressRing';

interface MissionControlProps {
  state: OrbitStorageState;
  activeExamId: ExamId;
  onSelectExam: (examId: ExamId) => void;
}

export const MissionControl: React.FC<MissionControlProps> = ({
  state,
  activeExamId,
  onSelectExam,
}) => {
  return (
    <section
      id="mission-control"
      aria-label="Exam selection"
      className="relative z-10 mx-auto w-full max-w-[1280px] px-4 py-20 sm:px-6 lg:px-10"
    >
      <div className="orbit-panel flex flex-col gap-3 p-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-xs tracking-[0.18em] text-sky-300 uppercase">
            Mission Control
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">
            Select your examination
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-slate-300">
          Each entrance exam maintains its own complete syllabus and independent progress
          record. Open any exam to manage chapters, PYQs, and revisions.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {EXAMS.map((exam) => {
          const stats = computeExamStats(state, exam.id);
          const isCurrent = activeExamId === exam.id;
          const isFeatured = exam.id === 'JEE_MAIN';

          return (
            <button
              key={exam.id}
              type="button"
              onClick={() => onSelectExam(exam.id)}
              className={`orbit-panel orbit-panel-hover group flex h-full flex-col justify-between p-6 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 ${
                isFeatured ? 'md:col-span-2 lg:col-span-3 lg:flex-row lg:items-center lg:gap-10' : ''
              } ${isCurrent ? 'border-sky-300/45' : ''}`}
            >
              <div className={isFeatured ? 'lg:flex-1' : ''}>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono">{exam.orbitalIndex}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {exam.syllabusStatus === 'verified'
                          ? 'Syllabus mapped'
                          : '2027 unverified'}
                      </span>
                      {isFeatured && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-sky-300">Primary national exam</span>
                        </>
                      )}
                    </div>
                    <h3
                      className={`mt-2 font-display font-semibold tracking-tight text-slate-50 transition-colors group-hover:text-sky-100 ${
                        isFeatured ? 'text-2xl sm:text-3xl' : 'text-2xl'
                      }`}
                    >
                      {exam.name}
                    </h3>
                  </div>

                  {!isFeatured && (
                    <ProgressRing
                      percent={stats.overallPercent}
                      size={68}
                      strokeWidth={4}
                      strokeColor={exam.accentHex}
                    />
                  )}
                </div>

                <p className="mt-3 text-xs font-medium text-slate-300/90 leading-snug">
                  {exam.fullName}
                </p>

                <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
                  {exam.shortDescription}
                </p>

                <div className="mt-4 text-xs text-slate-400/90 leading-snug">
                  {exam.patternSummary}
                </div>
              </div>

              <div
                className={
                  isFeatured
                    ? 'mt-6 flex flex-col justify-center border-t border-slate-400/12 pt-4 lg:mt-0 lg:w-[320px] lg:shrink-0 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8'
                    : 'mt-6 border-t border-slate-400/12 pt-4'
                }
              >
                {isFeatured && (
                  <div className="mb-4 flex items-center gap-4">
                    <ProgressRing
                      percent={stats.overallPercent}
                      size={74}
                      strokeWidth={4.5}
                      strokeColor={exam.accentHex}
                    />
                    <div className="text-xs text-slate-300 tabular-nums">
                      <div className="font-mono text-sm font-semibold text-slate-100">
                        {stats.fullyCompleted} / {stats.totalChapters} chapters
                      </div>
                      <div className="mt-0.5 text-slate-400">
                        {stats.totalPyqSolved} PYQs solved
                      </div>
                    </div>
                  </div>
                )}

                {!isFeatured && (
                  <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
                    <span>
                      <strong className="font-mono font-semibold text-slate-100">
                        {stats.fullyCompleted}
                      </strong>{' '}
                      / {stats.totalChapters} chapters done
                    </span>
                    <span className="font-mono text-slate-400">
                      {stats.totalPyqSolved} PYQs
                    </span>
                  </div>
                )}

                <div className="mt-2.5 h-1 w-full bg-slate-800/90">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${stats.overallPercent}%`,
                      backgroundColor: exam.accentHex,
                    }}
                  />
                </div>

                <div className="mt-4 flex items-center justify-between text-xs font-medium text-sky-200/90">
                  <span>Open {exam.name} syllabus</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
