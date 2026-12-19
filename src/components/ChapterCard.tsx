import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import {
  ChapterProgress,
  ClassLevel,
  CoverageStatus,
  ExamCoverageEntry,
  PriorityLevel,
  SubjectId,
} from '../types/orbit';
import { COVERAGE_LABEL_META, EXAM_DISPLAY_NAMES } from '../data/syllabus';
import {
  formatRelativeTime,
  getChapterCompletionPercent,
  getChapterCompletionState,
} from '../utils/analytics';

interface ChapterCardProps {
  code: string;
  title: string;
  subject: SubjectId;
  classLevel: ClassLevel;
  priority: PriorityLevel;
  note?: string;
  progress: ChapterProgress;
  onUpdate: (patch: Partial<ChapterProgress>, actionLabel: string) => void;
  /** Optional cross-exam coverage metadata for Common Core chapters */
  coverageStatus?: CoverageStatus;
  coverageSummary?: string;
  examCoverage?: ExamCoverageEntry[];
}

const PRIORITY_TEXT: Record<PriorityLevel, string> = {
  high: 'High priority',
  core: 'Core foundation',
  medium: 'Standard',
};

const PRIORITY_COLOR: Record<PriorityLevel, string> = {
  high: 'text-sky-300',
  core: 'text-slate-300',
  medium: 'text-slate-400',
};

export const ChapterCard: React.FC<ChapterCardProps> = ({
  code,
  title,
  subject,
  classLevel,
  priority,
  note,
  progress,
  onUpdate,
  coverageStatus,
  coverageSummary,
  examCoverage,
}) => {
  const [evidenceOpen, setEvidenceOpen] = useState(false);

  const percent = getChapterCompletionPercent(progress);
  const completionState = getChapterCompletionState(progress);
  const statusLabel =
    completionState === 'completed'
      ? 'Completed'
      : completionState === 'in_progress'
        ? 'In progress'
        : 'Not started';

  const handlePyqCountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (raw === '') {
      onUpdate({ pyqCount: 0 }, 'Cleared PYQ count');
      return;
    }
    const parsed = parseInt(raw, 10);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    onUpdate({ pyqCount: parsed }, `Solved ${parsed} PYQs`);
  };

  return (
    <article
      className={`orbit-panel group transition-colors ${
        completionState === 'completed'
          ? 'border-sky-300/32'
          : 'border-slate-400/14 hover:border-slate-300/28'
      }`}
    >
      {/* Prominent typographic header */}
      <div className="flex flex-col gap-3 px-5 pt-5 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-400">
            <span className="font-mono tracking-[0.14em] text-slate-400 uppercase">
              Chapter {code}
            </span>
            <span aria-hidden="true">·</span>
            <span>{classLevel}</span>
            <span aria-hidden="true">·</span>
            <span>{subject}</span>
            <span aria-hidden="true">·</span>
            <span className={PRIORITY_COLOR[priority]}>{PRIORITY_TEXT[priority]}</span>
          </div>

          <h4 className="mt-1.5 font-display text-lg font-medium tracking-[-0.01em] text-slate-50 leading-snug sm:text-[19px]">
            {title}
          </h4>

          {(note || coverageSummary) && (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              {coverageStatus && (
                <span className={`font-medium ${COVERAGE_LABEL_META[coverageStatus].colorClass}`}>
                  {COVERAGE_LABEL_META[coverageStatus].label}
                </span>
              )}
              {coverageStatus && (coverageSummary || note) && (
                <span className="mx-1.5 text-slate-500" aria-hidden="true">
                  ·
                </span>
              )}
              <span>{coverageSummary ?? note}</span>
            </p>
          )}
        </div>

        {/* Right-side compact progress readout */}
        <div className="flex items-center gap-4 sm:flex-col sm:items-end sm:gap-1 shrink-0">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-base font-semibold text-slate-100 tabular-nums">
              {percent}%
            </span>
            <span className="text-[11px] text-slate-400">{statusLabel}</span>
          </div>
          <div className="h-1 w-24 bg-slate-800/90">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${percent}%`,
                backgroundColor: completionState === 'completed' ? '#7dd3fc' : '#93c5fd',
              }}
            />
          </div>
          <span className="text-[11px] text-slate-500 tabular-nums">
            {formatRelativeTime(progress.updatedAt)}
          </span>
        </div>
      </div>

      {/* Compact checklist grid underneath */}
      <div className="grid grid-cols-1 divide-y divide-slate-400/12 border-t border-slate-400/12 md:grid-cols-3 md:divide-x md:divide-y-0">
        {/* THEORY */}
        <div className="px-5 py-3.5">
          <div className="font-mono text-[10px] tracking-[0.14em] text-slate-400 uppercase">
            Theory
          </div>
          <label className="mt-2 flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm text-slate-200 select-none hover:text-white">
            <span className="relative inline-flex h-5 w-5 shrink-0 items-center justify-center">
              <input
                type="checkbox"
                checked={progress.theoryDone}
                onChange={(e) =>
                  onUpdate(
                    { theoryDone: e.target.checked },
                    e.target.checked ? 'Completed theory' : 'Unchecked theory'
                  )
                }
                aria-label={`Theory completed for ${title}`}
                className="h-5 w-5 cursor-pointer appearance-none border border-slate-500/60 bg-slate-900/60 transition-colors checked:border-sky-300 checked:bg-sky-300/22 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
              />
              {progress.theoryDone && (
                <Check
                  aria-hidden="true"
                  className="pointer-events-none absolute h-3.5 w-3.5 text-sky-200"
                />
              )}
            </span>
            <span>{progress.theoryDone ? 'Completed' : 'Mark completed'}</span>
          </label>
        </div>

        {/* PYQ PRACTICE */}
        <div className="px-5 py-3.5">
          <div className="font-mono text-[10px] tracking-[0.14em] text-slate-400 uppercase">
            PYQ Practice
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={progress.pyqCount === 0 ? '' : progress.pyqCount}
                placeholder="0"
                onChange={handlePyqCountChange}
                aria-label={`PYQ questions solved for ${title}`}
                className="h-9 w-20 border border-slate-500/35 bg-[#060a14] px-2.5 font-mono text-sm text-slate-100 tabular-nums transition-colors placeholder:text-slate-600 focus:border-sky-300 focus:outline-none"
              />
              <span className="text-xs text-slate-400 whitespace-nowrap">solved</span>
            </div>

            <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs text-slate-200 select-none hover:text-white">
              <span className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center">
                <input
                  type="checkbox"
                  checked={progress.pyqDone}
                  onChange={(e) =>
                    onUpdate(
                      { pyqDone: e.target.checked },
                      e.target.checked ? 'Completed PYQ practice' : 'Unchecked PYQ practice'
                    )
                  }
                  aria-label={`PYQ practice completed for ${title}`}
                  className="h-4 w-4 cursor-pointer appearance-none border border-slate-500/60 bg-slate-900/60 transition-colors checked:border-sky-300 checked:bg-sky-300/22 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
                />
                {progress.pyqDone && (
                  <Check
                    aria-hidden="true"
                    className="pointer-events-none absolute h-3 w-3 text-sky-200"
                  />
                )}
              </span>
              <span className="whitespace-nowrap">PYQ done</span>
            </label>
          </div>
        </div>

        {/* REVISION */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5">
          <div>
            <div className="font-mono text-[10px] tracking-[0.14em] text-slate-400 uppercase">
              Revision
            </div>
            <label className="mt-2 flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm text-slate-200 select-none hover:text-white">
              <span className="relative inline-flex h-5 w-5 shrink-0 items-center justify-center">
                <input
                  type="checkbox"
                  checked={progress.revisionDone}
                  onChange={(e) =>
                    onUpdate(
                      { revisionDone: e.target.checked },
                      e.target.checked ? 'Completed revision' : 'Unchecked revision'
                    )
                  }
                  aria-label={`Revision completed for ${title}`}
                  className="h-5 w-5 cursor-pointer appearance-none border border-slate-500/60 bg-slate-900/60 transition-colors checked:border-sky-300 checked:bg-sky-300/22 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
                />
                {progress.revisionDone && (
                  <Check
                    aria-hidden="true"
                    className="pointer-events-none absolute h-3.5 w-3.5 text-sky-200"
                  />
                )}
              </span>
              <span>{progress.revisionDone ? 'Revised' : 'Mark revised'}</span>
            </label>
          </div>

          {examCoverage && examCoverage.length > 0 && (
            <button
              type="button"
              onClick={() => setEvidenceOpen((prev) => !prev)}
              aria-expanded={evidenceOpen}
              className="inline-flex min-h-[36px] items-center gap-1.5 border border-slate-400/20 px-3 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-sky-300/45 hover:text-sky-100 shrink-0 focus-visible:outline-2 focus-visible:outline-sky-300"
            >
              <span>Syllabus map</span>
              {evidenceOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Expandable per-exam syllabus verification evidence */}
      {evidenceOpen && examCoverage && (
        <div className="border-t border-slate-400/12 bg-[#060912]/90 px-5 py-4">
          <div className="font-mono text-[10px] tracking-[0.14em] text-slate-400 uppercase">
            Per-exam syllabus verification notes
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {examCoverage.map((entry) => {
              const statusText =
                entry.status === 'confirmed'
                  ? 'Confirmed'
                  : entry.status === 'unverified'
                    ? 'Unverified (2027)'
                    : 'Variant / Omitted';
              const toneClass =
                entry.status === 'confirmed'
                  ? 'text-sky-300'
                  : entry.status === 'unverified'
                    ? 'text-amber-300'
                    : 'text-slate-400';

              return (
                <div
                  key={entry.examId}
                  className="border border-slate-400/12 bg-[#0b1120] p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-display font-semibold text-slate-100">
                      {EXAM_DISPLAY_NAMES[entry.examId] ?? entry.examId}
                    </span>
                    <span className={`font-mono text-[11px] ${toneClass}`}>{statusText}</span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                    {entry.evidence}
                  </p>
                  <div className="mt-1.5 font-mono text-[10px] text-slate-500">
                    Source: {entry.source}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
};
