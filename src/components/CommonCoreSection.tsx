import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import {
  COMMON_NON_PCM_CHAPTERS,
  COMMON_PCM_CHAPTERS,
  COVERAGE_LABEL_META,
} from '../data/syllabus';
import {
  ChapterProgress,
  ClassLevel,
  CommonChapterDefinition,
  CoverageStatus,
  OrbitStorageState,
  PcmSubjectId,
  PriorityLevel,
  SortOption,
  StatusFilter,
} from '../types/orbit';
import {
  computeCommonNonPcmStats,
  computeCommonPcmStats,
  computeStatsForChapters,
  filterAndSortChapters,
  getChapterProgress,
} from '../utils/analytics';
import { ChapterCard } from './ChapterCard';
import { ProgressRing } from './ProgressRing';

interface CommonCoreSectionProps {
  state: OrbitStorageState;
  onUpdateCommon: (
    chapter: CommonChapterDefinition,
    patch: Partial<ChapterProgress>,
    actionLabel: string
  ) => void;
}

export const CommonCoreSection: React.FC<CommonCoreSectionProps> = ({
  state,
  onUpdateCommon,
}) => {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<PcmSubjectId | 'all'>('all');
  const [classFilter, setClassFilter] = useState<'all' | 'Class 11' | 'Class 12'>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('order');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [nonPcmExpanded, setNonPcmExpanded] = useState(true);

  const pcmStats = useMemo(() => computeCommonPcmStats(state), [state]);
  const nonPcmStats = useMemo(() => computeCommonNonPcmStats(state), [state]);

  const filteredPcm = useMemo(
    () =>
      filterAndSortChapters(COMMON_PCM_CHAPTERS, state.commonProgress, {
        search,
        subject: subjectFilter,
        classLevel: classFilter as ClassLevel | 'all',
        status: statusFilter,
        priority: priorityFilter,
        sort: sortBy,
      }),
    [state.commonProgress, search, subjectFilter, classFilter, statusFilter, priorityFilter, sortBy]
  );

  const groupedPcm = useMemo(() => {
    const subjects: PcmSubjectId[] =
      subjectFilter === 'all' ? ['Physics', 'Chemistry', 'Mathematics'] : [subjectFilter];
    return subjects
      .map((subject) => {
        const items = filteredPcm.filter((c) => c.subject === subject);
        const raw = COMMON_PCM_CHAPTERS.filter((c) => c.subject === subject);
        return {
          subject,
          stats: computeStatsForChapters(raw, state.commonProgress),
          groups: [
            { label: 'Class 11', items: items.filter((c) => c.classLevel === 'Class 11') },
            { label: 'Class 12', items: items.filter((c) => c.classLevel === 'Class 12') },
          ].filter((g) => g.items.length > 0),
        };
      })
      .filter((s) => s.groups.length > 0);
  }, [filteredPcm, subjectFilter, state.commonProgress]);

  const englishItems = COMMON_NON_PCM_CHAPTERS.filter((c) => c.subject === 'English');
  const aptitudeItems = COMMON_NON_PCM_CHAPTERS.filter((c) => c.subject === 'Aptitude');

  return (
    <section
      aria-label="Common core chapters"
      className="relative z-10 mx-auto w-full max-w-[1280px] px-4 pt-28 pb-24 sm:px-6 lg:px-10"
    >
      <div className="border-b border-slate-400/15 pb-6">
        <p className="font-mono text-xs tracking-[0.18em] text-sky-300/85 uppercase">
          Cross-Exam Priority Matrix
        </p>
        <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">
          Common Core — The Most Important Chapters
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-400">
          A complete high-priority PCM study list of {COMMON_PCM_CHAPTERS.length} overlapping Class
          11 and 12 chapters mapped against each examination&apos;s published syllabus — including
          JEE Main Experimental Skills and Practical Chemistry. Expand{' '}
          <strong className="font-medium text-slate-200">Syllabus map</strong> on any chapter to
          inspect per-exam verification evidence. Because{' '}
          <strong className="font-medium text-amber-200">GECET 2027</strong> does not have a
          single verified official syllabus notice, no topic is labeled as confirmed in all seven
          official syllabuses.
        </p>
      </div>

      {/* Summary & Coverage Legend */}
      <div className="orbit-panel mt-6 flex flex-col gap-6 p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-6">
          <ProgressRing
            percent={pcmStats.overallPercent}
            size={92}
            strokeWidth={5}
            strokeColor="#7dd3fc"
            sublabel="PCM Core"
          />
          <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
            <div>
              <div className="text-[11px] text-slate-400">Chapters done</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-slate-50 tabular-nums">
                {pcmStats.fullyCompleted}/{pcmStats.totalChapters}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Theory</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-slate-50 tabular-nums">
                {pcmStats.theoryDone}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">PYQs solved</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-slate-50 tabular-nums">
                {pcmStats.totalPyqSolved}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Revised</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-slate-50 tabular-nums">
                {pcmStats.revisionDone}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2 lg:max-w-[520px]">
          {(['confirmed_all_seven', 'most_exams', 'selected_exams', 'not_verified'] as CoverageStatus[]).map(
            (key) => (
              <div key={key} className="leading-snug text-slate-400">
                <span className={`font-medium whitespace-nowrap ${COVERAGE_LABEL_META[key].colorClass}`}>
                  {COVERAGE_LABEL_META[key].shortLabel}
                </span>
                <span className="mx-1.5 text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span>{COVERAGE_LABEL_META[key].label}</span>
              </div>
            )
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="orbit-panel mt-5 grid grid-cols-1 gap-3 p-4 md:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search common core chapters..."
            aria-label="Search common core chapters"
            className="h-10 w-full border border-slate-500/30 bg-[#060a14] pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-300 focus:outline-none"
          />
        </div>

        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value as PcmSubjectId | 'all')}
          aria-label="Filter common core by subject"
          className="h-10 border border-slate-500/30 bg-[#060a14] px-3 text-sm text-slate-200 focus:border-sky-300 focus:outline-none"
        >
          <option value="all">All PCM subjects</option>
          <option value="Physics">Physics</option>
          <option value="Chemistry">Chemistry</option>
          <option value="Mathematics">Mathematics</option>
        </select>

        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value as 'all' | 'Class 11' | 'Class 12')}
          aria-label="Filter common core by class"
          className="h-10 border border-slate-500/30 bg-[#060a14] px-3 text-sm text-slate-200 focus:border-sky-300 focus:outline-none"
        >
          <option value="all">Class 11 & 12</option>
          <option value="Class 11">Class 11</option>
          <option value="Class 12">Class 12</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          aria-label="Filter common core by status"
          className="h-10 border border-slate-500/30 bg-[#060a14] px-3 text-sm text-slate-200 focus:border-sky-300 focus:outline-none"
        >
          <option value="all">All statuses</option>
          <option value="incomplete">Incomplete only</option>
          <option value="completed">Completed</option>
          <option value="in_progress">In progress</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          aria-label="Sort common core chapters"
          className="h-10 border border-slate-500/30 bg-[#060a14] px-3 text-sm text-slate-200 focus:border-sky-300 focus:outline-none"
        >
          <option value="order">Sort: Chapter order</option>
          <option value="name">Sort: Name (A–Z)</option>
          <option value="priority">Sort: Priority</option>
          <option value="progress">Sort: Completion %</option>
        </select>
      </div>

      {/* Priority quick strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">Priority:</span>
          {(['all', 'high', 'core', 'medium'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPriorityFilter(p)}
              className={`px-2.5 py-1 text-xs font-medium transition-colors ${
                priorityFilter === p
                  ? 'bg-sky-300/18 text-sky-100'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`}
            >
              {p === 'all' ? 'All' : p === 'high' ? 'High priority' : p === 'core' ? 'Core' : 'Standard'}
            </button>
          ))}
        </div>
        <span className="font-mono text-xs text-slate-400 tabular-nums">
          {filteredPcm.length} of {COMMON_PCM_CHAPTERS.length} PCM chapters shown
        </span>
      </div>

      {/* PCM Grouped Sections */}
      <div className="mt-8 space-y-10">
        {groupedPcm.map(({ subject, stats, groups }) => {
          const isCollapsed = Boolean(collapsed[subject]);
          return (
            <div key={subject}>
              <button
                type="button"
                onClick={() => setCollapsed((p) => ({ ...p, [subject]: !p[subject] }))}
                aria-expanded={!isCollapsed}
                className="flex w-full items-center justify-between gap-4 border-b border-slate-400/20 pb-3.5 text-left hover:border-sky-300/40 focus-visible:outline-2 focus-visible:outline-sky-300"
              >
                <div className="flex items-center gap-3">
                  {isCollapsed ? (
                    <ChevronRight className="h-5 w-5 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-sky-300" />
                  )}
                  <h3 className="font-display text-2xl font-semibold text-slate-50">{subject}</h3>
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {stats.fullyCompleted}/{stats.totalChapters} done
                  </span>
                </div>
                <span className="font-mono text-xs font-medium text-sky-200 tabular-nums">
                  {stats.overallPercent}%
                </span>
              </button>

              {!isCollapsed && (
                <div className="mt-6 space-y-8">
                  {groups.map((group) => (
                    <div key={group.label}>
                      <div className="mb-3 flex items-center gap-2 text-xs text-slate-400">
                        <span className="font-mono tracking-[0.14em] uppercase">{group.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{group.items.length} chapters</span>
                      </div>
                      <div className="space-y-3">
                        {group.items.map((ch) => (
                          <ChapterCard
                            key={ch.id}
                            code={ch.code}
                            title={ch.title}
                            subject={ch.subject}
                            classLevel={ch.classLevel}
                            priority={ch.priority}
                            coverageStatus={ch.coverageStatus}
                            coverageSummary={ch.coverageSummary}
                            examCoverage={ch.examCoverage}
                            progress={getChapterProgress(state.commonProgress, ch.id)}
                            onUpdate={(patch, actionLabel) => onUpdateCommon(ch, patch, actionLabel)}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* SEPARATE NON-PCM SECTION: English, Verbal Ability, Reasoning & Aptitude */}
      <div className="mt-20 border-t border-slate-400/20 pt-12">
        <button
          type="button"
          onClick={() => setNonPcmExpanded((v) => !v)}
          aria-expanded={nonPcmExpanded}
          className="flex w-full items-start justify-between gap-4 text-left focus-visible:outline-2 focus-visible:outline-sky-300"
        >
          <div>
            <p className="font-mono text-xs tracking-[0.18em] text-violet-300/85 uppercase">
              Separate Non-PCM Track
            </p>
            <h3 className="mt-2 font-display text-2xl font-semibold text-slate-50 sm:text-3xl">
              English, Verbal Ability, Reasoning &amp; Aptitude
            </h3>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Kept separate from PCM so your core engineering math and science metrics stay
              clean. Tested across LPUNEST, AEEE, CUCET, and MET (English only) — not part of
              regular JEE Main Paper 1 or KIITEE B.Tech PCM.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0 pt-2">
            <span className="font-mono text-xs text-slate-300 tabular-nums">
              {nonPcmStats.fullyCompleted}/{nonPcmStats.totalChapters} done
            </span>
            {nonPcmExpanded ? (
              <ChevronDown className="h-5 w-5 text-violet-300" />
            ) : (
              <ChevronRight className="h-5 w-5 text-slate-400" />
            )}
          </div>
        </button>

        {nonPcmExpanded && (
          <div className="mt-8 space-y-8">
            <div>
              <div className="mb-3 font-mono text-xs tracking-[0.14em] text-slate-400 uppercase">
                English &amp; Verbal Ability · 4 topics
              </div>
              <div className="space-y-3">
                {englishItems.map((ch) => (
                  <ChapterCard
                    key={ch.id}
                    code={ch.code}
                    title={ch.title}
                    subject={ch.subject}
                    classLevel={ch.classLevel}
                    priority={ch.priority}
                    coverageStatus={ch.coverageStatus}
                    coverageSummary={ch.coverageSummary}
                    examCoverage={ch.examCoverage}
                    progress={getChapterProgress(state.commonProgress, ch.id)}
                    onUpdate={(patch, actionLabel) => onUpdateCommon(ch, patch, actionLabel)}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="mb-3 font-mono text-xs tracking-[0.14em] text-slate-400 uppercase">
                Quantitative Reasoning &amp; Logical Aptitude · 4 topics
              </div>
              <div className="space-y-3">
                {aptitudeItems.map((ch) => (
                  <ChapterCard
                    key={ch.id}
                    code={ch.code}
                    title={ch.title}
                    subject={ch.subject}
                    classLevel={ch.classLevel}
                    priority={ch.priority}
                    coverageStatus={ch.coverageStatus}
                    coverageSummary={ch.coverageSummary}
                    examCoverage={ch.examCoverage}
                    progress={getChapterProgress(state.commonProgress, ch.id)}
                    onUpdate={(patch, actionLabel) => onUpdateCommon(ch, patch, actionLabel)}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
