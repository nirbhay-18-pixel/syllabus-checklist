import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw, Search } from 'lucide-react';
import { EXAM_CHAPTERS, EXAMS } from '../data/syllabus';
import {
  ChapterDefinition,
  ChapterProgress,
  ClassLevel,
  ExamId,
  OrbitStorageState,
  PriorityLevel,
  SortOption,
  StatusFilter,
  SubjectId,
} from '../types/orbit';
import {
  computeExamStats,
  computeStatsForChapters,
  filterAndSortChapters,
  getChapterProgress,
} from '../utils/analytics';
import { ChapterCard } from './ChapterCard';
import { ProgressRing } from './ProgressRing';

interface ChapterTrackerProps {
  state: OrbitStorageState;
  activeExamId: ExamId;
  onSelectExam: (examId: ExamId) => void;
  onUpdateChapter: (
    examId: ExamId,
    chapter: ChapterDefinition,
    patch: Partial<ChapterProgress>,
    actionLabel: string
  ) => void;
  onResetExamRequest: (examId: ExamId) => void;
}

export const ChapterTracker: React.FC<ChapterTrackerProps> = ({
  state,
  activeExamId,
  onSelectExam,
  onUpdateChapter,
  onResetExamRequest,
}) => {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [classFilter, setClassFilter] = useState<ClassLevel | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('order');
  const [collapsedSubjects, setCollapsedSubjects] = useState<Record<string, boolean>>({});

  const examMeta = EXAMS.find((e) => e.id === activeExamId) ?? EXAMS[0];
  const allChapters = EXAM_CHAPTERS[activeExamId];
  const examProgressMap = state.examProgress[activeExamId];
  const examStats = useMemo(() => computeExamStats(state, activeExamId), [state, activeExamId]);

  const effectiveSubjectFilter =
    subjectFilter !== 'all' && !examMeta.subjects.includes(subjectFilter) ? 'all' : subjectFilter;

  const filteredChapters = useMemo(
    () =>
      filterAndSortChapters(allChapters, examProgressMap, {
        search,
        subject: effectiveSubjectFilter,
        classLevel: classFilter,
        status: statusFilter,
        priority: priorityFilter,
        sort: sortBy,
      }),
    [allChapters, examProgressMap, search, effectiveSubjectFilter, classFilter, statusFilter, priorityFilter, sortBy]
  );

  // Organize into Subject -> Class 11 / Class 12 / General
  const groupedSubjects = useMemo(() => {
    const subjectsToShow =
      effectiveSubjectFilter === 'all' ? examMeta.subjects : [effectiveSubjectFilter];

    return subjectsToShow
      .map((subject) => {
        const subjectChapters = filteredChapters.filter((c) => c.subject === subject);
        const class11 = subjectChapters.filter((c) => c.classLevel === 'Class 11');
        const class12 = subjectChapters.filter((c) => c.classLevel === 'Class 12');
        const general = subjectChapters.filter((c) => c.classLevel === 'General');
        const rawSubjectChapters = allChapters.filter((c) => c.subject === subject);
        const stats = computeStatsForChapters(rawSubjectChapters, examProgressMap);
        return {
          subject,
          totalVisible: subjectChapters.length,
          stats,
          groups: [
            { label: 'Class 11', items: class11 },
            { label: 'Class 12', items: class12 },
            { label: 'Core Topics', items: general },
          ].filter((g) => g.items.length > 0),
        };
      })
      .filter((s) => s.totalVisible > 0);
  }, [filteredChapters, examMeta.subjects, effectiveSubjectFilter, allChapters, examProgressMap]);

  const toggleSubject = (subject: string) => {
    setCollapsedSubjects((prev) => ({ ...prev, [subject]: !prev[subject] }));
  };

  const resetFilters = () => {
    setSearch('');
    setSubjectFilter('all');
    setClassFilter('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setSortBy('order');
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    effectiveSubjectFilter !== 'all' ||
    classFilter !== 'all' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all';

  return (
    <section
      aria-label="Chapter tracker"
      className="relative z-10 mx-auto w-full max-w-[1280px] px-4 pt-28 pb-24 sm:px-6 lg:px-10"
    >
      {/* Exam Switcher Tabs */}
      <div className="flex flex-col gap-5 border-b border-slate-400/15 pb-6 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
        <div className="min-w-0 max-w-xl">
          <p className="font-mono text-xs tracking-[0.18em] text-sky-300/85 uppercase">
            Chapter Tracker · {examMeta.orbitalIndex}
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">
            {examMeta.name} Syllabus
          </h2>
          <p className="mt-1.5 text-sm text-slate-400">
            {examMeta.fullName} · {examMeta.syllabusSource}
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5 lg:shrink-0 lg:flex-nowrap"
          role="tablist"
          aria-label="Switch exam"
        >
          {EXAMS.map((exam) => {
            const active = exam.id === activeExamId;
            return (
              <button
                key={exam.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectExam(exam.id)}
                className={`min-h-[38px] border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-300 ${
                  active
                    ? 'border-sky-300/60 bg-sky-300/18 text-sky-100'
                    : 'border-slate-400/16 bg-[#0a1020]/80 text-slate-300 hover:border-slate-300/35 hover:text-white'
                }`}
              >
                {exam.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Exam Summary Strip */}
      <div className="orbit-panel mt-6 flex flex-col gap-6 p-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-6">
          <ProgressRing
            percent={examStats.overallPercent}
            size={92}
            strokeWidth={5}
            strokeColor={examMeta.accentHex}
            sublabel="Overall"
          />
          <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
            <div>
              <div className="text-[11px] text-slate-400">Chapters done</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-slate-50 tabular-nums">
                {examStats.fullyCompleted}/{examStats.totalChapters}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Theory</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-slate-50 tabular-nums">
                {examStats.theoryDone} ({examStats.theoryPercent}%)
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">PYQ practice</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-slate-50 tabular-nums">
                {examStats.pyqDone} ({examStats.totalPyqSolved} Qs)
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Revision</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-slate-50 tabular-nums">
                {examStats.revisionDone} ({examStats.revisionPercent}%)
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onResetExamRequest(activeExamId)}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 border border-slate-400/20 px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-rose-300/45 hover:text-rose-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-300"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset {examMeta.name}</span>
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="orbit-panel mt-5 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-6">
          {/* Search */}
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chapters (e.g., Optics, Bonding)..."
              aria-label="Search chapters"
              className="h-10 w-full border border-slate-500/30 bg-[#060a14] pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-300 focus:outline-none"
            />
          </div>

          <select
            value={effectiveSubjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as SubjectId | 'all')}
            aria-label="Filter by subject"
            className="h-10 border border-slate-500/30 bg-[#060a14] px-3 text-sm text-slate-200 focus:border-sky-300 focus:outline-none"
          >
            <option value="all">All subjects</option>
            {examMeta.subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value as ClassLevel | 'all')}
            aria-label="Filter by class"
            className="h-10 border border-slate-500/30 bg-[#060a14] px-3 text-sm text-slate-200 focus:border-sky-300 focus:outline-none"
          >
            <option value="all">All classes</option>
            <option value="Class 11">Class 11</option>
            <option value="Class 12">Class 12</option>
            {examMeta.subjects.some((s) => s === 'English' || s === 'Aptitude') && (
              <option value="General">English & Aptitude</option>
            )}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="Filter by completion status"
            className="h-10 border border-slate-500/30 bg-[#060a14] px-3 text-sm text-slate-200 focus:border-sky-300 focus:outline-none"
          >
            <option value="all">All statuses</option>
            <option value="incomplete">Incomplete only</option>
            <option value="in_progress">In progress</option>
            <option value="completed">Completed</option>
            <option value="theory_done">Theory done</option>
            <option value="pyq_done">PYQ done</option>
            <option value="revision_done">Revision done</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort chapters"
            className="h-10 border border-slate-500/30 bg-[#060a14] px-3 text-sm text-slate-200 focus:border-sky-300 focus:outline-none"
          >
            <option value="order">Sort: Chapter order</option>
            <option value="name">Sort: Name (A–Z)</option>
            <option value="priority">Sort: Priority</option>
            <option value="progress">Sort: Completion %</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-400/10 pt-3">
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
                {p === 'all' ? 'All' : p === 'high' ? 'High' : p === 'core' ? 'Core' : 'Standard'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-400 tabular-nums">
            <span>
              Showing <strong className="font-mono text-slate-200">{filteredChapters.length}</strong>{' '}
              of {allChapters.length} chapters
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-sky-300 underline underline-offset-4 hover:text-sky-200"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Expandable Subject Sections */}
      {groupedSubjects.length === 0 ? (
        <div className="orbit-panel mt-6 p-12 text-center">
          <p className="font-display text-lg text-slate-200">No chapters match your filters</p>
          <p className="mt-2 text-sm text-slate-400">
            Adjust the search term, class level, or completion status filter to view chapters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 border border-sky-300/40 bg-sky-300/12 px-5 py-2 text-xs font-medium text-sky-100 hover:bg-sky-300/20"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          {groupedSubjects.map(({ subject, stats, groups }) => {
            const isCollapsed = Boolean(collapsedSubjects[subject]);
            return (
              <div key={subject}>
                <button
                  type="button"
                  onClick={() => toggleSubject(subject)}
                  aria-expanded={!isCollapsed}
                  className="flex w-full items-center justify-between gap-4 border-b border-slate-400/20 pb-3.5 text-left transition-colors hover:border-sky-300/40 focus-visible:outline-2 focus-visible:outline-sky-300"
                >
                  <div className="flex items-center gap-3">
                    {isCollapsed ? (
                      <ChevronRight className="h-5 w-5 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-sky-300" />
                    )}
                    <h3 className="font-display text-2xl font-semibold text-slate-50">
                      {subject}
                    </h3>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {stats.fullyCompleted}/{stats.totalChapters} done
                    </span>
                  </div>

                  <div className="hidden items-center gap-4 sm:flex">
                    <div className="h-1.5 w-32 bg-slate-800/90">
                      <div
                        className="h-full bg-sky-300 transition-all duration-300"
                        style={{ width: `${stats.overallPercent}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-mono text-xs font-medium text-sky-200 tabular-nums">
                      {stats.overallPercent}%
                    </span>
                  </div>
                </button>

                {!isCollapsed && (
                  <div className="mt-6 space-y-8">
                    {groups.map((group) => (
                      <div key={group.label}>
                        <div className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-400">
                          <span className="font-mono tracking-[0.14em] uppercase">
                            {group.label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{group.items.length} chapters</span>
                        </div>

                        <div className="space-y-3">
                          {group.items.map((chapter) => (
                            <ChapterCard
                              key={chapter.id}
                              code={chapter.code}
                              title={chapter.title}
                              subject={chapter.subject}
                              classLevel={chapter.classLevel}
                              priority={chapter.priority}
                              note={chapter.note}
                              progress={getChapterProgress(examProgressMap, chapter.id)}
                              onUpdate={(patch, actionLabel) =>
                                onUpdateChapter(activeExamId, chapter, patch, actionLabel)
                              }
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
      )}
    </section>
  );
};
