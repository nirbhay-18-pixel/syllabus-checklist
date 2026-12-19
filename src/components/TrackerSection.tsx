import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { AnimatedNumber } from './AnimatedNumber';
import { ChapterCard } from './ChapterCard';
import { SectionHeader } from './SectionHeader';
import { ArrowRight, ChevronDown, Close, Info, Search } from './Icons';
import { usePrefersReducedMotion } from '../hooks/useEnvironment';
import {
  EXAM_CODES,
  examByCode,
  exams,
  flatChaptersByExam,
  getFlatChapter,
  orbitData,
} from '../lib/data';
import {
  formatPercent,
  getChapterValue,
  getExamStats,
  isCompleted,
  isPriorityChapter,
  isStarted,
  percentValue,
  statsFromValues,
} from '../lib/stats';
import type { ClassName, ExamCode, FlatChapter, LastStudied, LegacyStore, LegacyValue } from '../lib/types';

type StatusFilter = 'all' | 'not-started' | 'in-progress' | 'incomplete' | 'completed';
type SortKey = 'syllabus' | 'name' | 'priority';
type ClassFilter = 'ALL' | ClassName;

export interface TrackerFocusRequest {
  exam: ExamCode;
  key: string;
  nonce: number;
}

interface TrackerSectionProps {
  legacy: LegacyStore;
  selectedExam: ExamCode;
  lastStudied: LastStudied | null;
  focusRequest: TrackerFocusRequest | null;
  onSelectExam: (exam: ExamCode) => void;
  onUpdateChapter: (exam: ExamCode, chapter: FlatChapter, patch: Partial<LegacyValue>) => void;
}

function subjectSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

function statusOf(value: LegacyValue): 'complete' | 'started' | 'empty' {
  if (isCompleted(value)) return 'complete';
  if (isStarted(value)) return 'started';
  return 'empty';
}

function sortChapters(chapters: FlatChapter[], sortBy: SortKey): FlatChapter[] {
  const list = [...chapters];
  if (sortBy === 'name') {
    list.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }));
  } else if (sortBy === 'priority') {
    list.sort((a, b) => {
      const scoreA = a.priority?.score ?? -1;
      const scoreB = b.priority?.score ?? -1;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.index - b.index;
    });
  } else {
    list.sort((a, b) => a.index - b.index);
  }
  return list;
}

export function TrackerSection({
  legacy,
  selectedExam,
  lastStudied,
  focusRequest,
  onSelectExam,
  onUpdateChapter,
}: TrackerSectionProps) {
  const reducedMotion = usePrefersReducedMotion();
  const exam = examByCode[selectedExam];
  const examChapters = flatChaptersByExam[selectedExam];

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<ClassFilter>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortKey>('syllabus');
  const [priorityOnly, setPriorityOnly] = useState(false);
  const [collapsedSubjects, setCollapsedSubjects] = useState<Set<string>>(new Set());
  const [highlightKey, setHighlightKey] = useState<string | null>(null);

  const examStyle = { '--accent': exam.accent, '--accent-rgb': exam.accentRgb } as CSSProperties;

  // Switching exam resets every view filter so chapters from a previous mission never look missing.
  useEffect(() => {
    setSearch('');
    setClassFilter('ALL');
    setSubjectFilter('ALL');
    setStatusFilter('all');
    setSortBy('syllabus');
    setPriorityOnly(false);
    setCollapsedSubjects(new Set());
    setHighlightKey(null);
  }, [selectedExam]);

  // Any filter/search change reveals collapsed groups so matches are never hidden.
  useEffect(() => {
    setCollapsedSubjects(new Set());
  }, [search, classFilter, subjectFilter, statusFilter, priorityOnly]);

  // Jump-to-chapter requests coming from the overview or progress dashboard.
  useEffect(() => {
    if (!focusRequest || focusRequest.exam !== selectedExam) return;
    const chapter = getFlatChapter(focusRequest.exam, focusRequest.key);
    if (!chapter) return;
    setSearch('');
    setClassFilter('ALL');
    setSubjectFilter('ALL');
    setStatusFilter('all');
    setPriorityOnly(false);
    setCollapsedSubjects((previous) => {
      if (!previous.has(chapter.subject)) return previous;
      const next = new Set(previous);
      next.delete(chapter.subject);
      return next;
    });
    setHighlightKey(chapter.key);

    const scrollTimer = window.setTimeout(() => {
      const node = document.getElementById(`chapter-${chapter.id}`);
      node?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    }, 110);
    const clearTimer = window.setTimeout(() => {
      setHighlightKey((current) => (current === chapter.key ? null : current));
    }, 3200);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusRequest, selectedExam, reducedMotion]);

  const stats = useMemo(() => getExamStats(selectedExam, legacy), [selectedExam, legacy]);

  const allExamStats = useMemo(
    () =>
      Object.fromEntries(EXAM_CODES.map((code) => [code, getExamStats(code, legacy)])) as Record<
        ExamCode,
        ReturnType<typeof getExamStats>
      >,
    [legacy],
  );

  const normalizedSearch = search.trim().toLowerCase();
  const filterActive =
    normalizedSearch !== '' ||
    classFilter !== 'ALL' ||
    subjectFilter !== 'ALL' ||
    statusFilter !== 'all' ||
    priorityOnly;

  const filteredChapters = useMemo(() => {
    return examChapters.filter((chapter) => {
      if (subjectFilter !== 'ALL' && chapter.subject !== subjectFilter) return false;
      if (classFilter !== 'ALL' && chapter.cls !== classFilter) return false;
      if (priorityOnly && !isPriorityChapter(chapter)) return false;
      if (normalizedSearch && !chapter.title.toLowerCase().includes(normalizedSearch)) return false;
      if (statusFilter !== 'all') {
        const status = statusOf(getChapterValue(legacy, chapter.key));
        if (statusFilter === 'completed' && status !== 'complete') return false;
        if (statusFilter === 'not-started' && status !== 'empty') return false;
        if (statusFilter === 'in-progress' && status !== 'started') return false;
        if (statusFilter === 'incomplete' && status === 'complete') return false;
      }
      return true;
    });
  }, [examChapters, legacy, subjectFilter, classFilter, priorityOnly, normalizedSearch, statusFilter]);

  const sections = useMemo(() => {
    return exam.subjects
      .map((subject, order) => {
        const classes = subject.classes
          .filter((cls) => classFilter === 'ALL' || cls.name === classFilter)
          .map((cls) => ({
            cls: cls.name,
            chapters: sortChapters(
              filteredChapters.filter((chapter) => chapter.subject === subject.name && chapter.cls === cls.name),
              sortBy,
            ),
          }))
          .filter((group) => group.chapters.length > 0);
        const subjectAll = examChapters.filter((chapter) => chapter.subject === subject.name);
        const subjectStats = statsFromValues(subjectAll.map((chapter) => getChapterValue(legacy, chapter.key)));
        return { subject, order, classes, subjectStats, totalChapters: subjectAll.length };
      })
      .filter((section) => section.classes.length > 0);
  }, [exam, examChapters, filteredChapters, classFilter, sortBy, legacy]);

  const clearFilters = useCallback(() => {
    setSearch('');
    setClassFilter('ALL');
    setSubjectFilter('ALL');
    setStatusFilter('all');
    setPriorityOnly(false);
    setSortBy('syllabus');
    setCollapsedSubjects(new Set());
  }, []);

  const toggleSubject = (name: string) => {
    setCollapsedSubjects((previous) => {
      const next = new Set(previous);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const expandAll = () => setCollapsedSubjects(new Set());
  const collapseAll = () => setCollapsedSubjects(new Set(exam.subjects.map((subject) => subject.name)));

  const lastStudiedKey =
    lastStudied && lastStudied.kind === 'chapter' && lastStudied.exam === selectedExam ? lastStudied.key : null;

  return (
    <section id="tracker" className="section tracker" aria-labelledby="tracker-title">
      <div className="container">
        <SectionHeader
          id="tracker-title"
          eyebrow="02 · CHAPTER TRACKER"
          title={
            <>
              Your syllabus, <span className="text-silver">mapped.</span>
            </>
          }
          lead="Search, filter and work through every chapter in the selected exam. Tick Theory, log PYQ questions and mark Revision — each change saves instantly and stays separate from the other six exams."
        />

        <div className="exam-switch" role="tablist" aria-label="Select an exam tracker" data-reveal>
          {exams.map((item) => {
            const itemStats = allExamStats[item.code];
            const selected = item.code === selectedExam;
            const style = { '--accent': item.accent, '--accent-rgb': item.accentRgb } as CSSProperties;
            return (
              <button
                key={item.code}
                type="button"
                role="tab"
                id={`exam-tab-${item.code}`}
                aria-selected={selected}
                aria-controls="tracker-panel"
                tabIndex={selected ? 0 : -1}
                className={`exam-switch__tab ${selected ? 'is-active' : ''}`}
                style={style}
                onClick={() => onSelectExam(item.code)}
                onKeyDown={(event) => {
                  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                  event.preventDefault();
                  const currentIndex = EXAM_CODES.indexOf(item.code);
                  const delta = event.key === 'ArrowRight' ? 1 : -1;
                  const nextCode = EXAM_CODES[(currentIndex + delta + EXAM_CODES.length) % EXAM_CODES.length];
                  onSelectExam(nextCode);
                  window.setTimeout(() => document.getElementById(`exam-tab-${nextCode}`)?.focus(), 0);
                }}
              >
                <span className="exam-switch__code">{item.code}</span>
                <span className="exam-switch__pct">{Math.round(itemStats.completionPct)}%</span>
                <span className="exam-switch__bar" aria-hidden="true">
                  <i style={{ width: `${percentValue(itemStats.completed, itemStats.total)}%` }} />
                </span>
              </button>
            );
          })}
        </div>

        <div
          id="tracker-panel"
          className="tracker-panel glass"
          role="tabpanel"
          aria-labelledby={`exam-tab-${selectedExam}`}
          style={examStyle}
          data-exam={selectedExam}
        >
          <header className="tracker-head">
            <div className="tracker-head__identity">
              <span className="exam-emblem exam-emblem--sm" aria-hidden="true">
                <svg viewBox="0 0 72 72">
                  <circle cx="36" cy="36" r="32" fill="none" stroke="currentColor" strokeOpacity="0.24" />
                  <ellipse
                    cx="36"
                    cy="36"
                    rx="35"
                    ry="12"
                    transform="rotate(-28 36 36)"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.65"
                  />
                  <circle cx="63" cy="22" r="2.3" fill="currentColor" />
                </svg>
                <span className="exam-emblem__letter">{exam.monogram}</span>
              </span>
              <div className="tracker-head__text">
                <p className="panel-kicker">ACTIVE MISSION · {exam.shortName}</p>
                <h3 className="tracker-head__title">
                  {exam.code} <span>chapter tracker</span>
                </h3>
                <p className="tracker-head__full">{exam.fullName}</p>
                <div className="tracker-head__chips">
                  <span className="meta-chip">
                    {stats.total} chapters · {exam.subjects.length} subjects
                  </span>
                  <span
                    className={`source-chip ${
                      itemSourceVerified(selectedExam) ? 'source-chip--verified' : 'source-chip--provisional'
                    }`}
                  >
                    <span className="source-chip__dot" aria-hidden="true" />
                    {itemSourceVerified(selectedExam) ? '2027 syllabus verified' : 'Based on 2026 official syllabus · 2027 pending'}
                  </span>
                </div>
              </div>
            </div>

            <div
              className="tracker-ring"
              role="img"
              aria-label={`${exam.code} overall chapter completion: ${formatPercent(stats.completionPct)} (${stats.completed} of ${stats.total} chapters)`}
            >
              <svg viewBox="0 0 96 96" aria-hidden="true">
                <circle cx="48" cy="48" r="40" className="tracker-ring__track" />
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  className="tracker-ring__value"
                  strokeDasharray={2 * Math.PI * 40}
                  strokeDashoffset={2 * Math.PI * 40 * (1 - percentValue(stats.completed, stats.total) / 100)}
                />
              </svg>
              <div className="tracker-ring__label">
                <span className="tracker-ring__pct">
                  <AnimatedNumber value={stats.completionPct} format={formatPercent} />
                </span>
                <span className="tracker-ring__caption">CHAPTERS COMPLETE</span>
              </div>
            </div>
          </header>

          <div className="tracker-stats" aria-label={`${exam.code} saved progress`}>
            <div className="tracker-stat">
              <span className="tracker-stat__label">THEORY COMPLETED</span>
              <div className="tracker-stat__value">
                <AnimatedNumber value={stats.theory} />
                <span>/ {stats.total}</span>
                <em>{formatPercent(stats.theoryPct)}</em>
              </div>
              <div className="tracker-stat__bar" aria-hidden="true">
                <i style={{ width: `${percentValue(stats.theory, stats.total)}%` }} />
              </div>
            </div>
            <div className="tracker-stat">
              <span className="tracker-stat__label">PYQ COMPLETED</span>
              <div className="tracker-stat__value">
                <AnimatedNumber value={stats.pyqDone} />
                <span>/ {stats.total}</span>
                <em>{formatPercent(stats.pyqPct)}</em>
              </div>
              <div className="tracker-stat__bar" aria-hidden="true">
                <i style={{ width: `${percentValue(stats.pyqDone, stats.total)}%` }} />
              </div>
            </div>
            <div className="tracker-stat">
              <span className="tracker-stat__label">REVISION COMPLETED</span>
              <div className="tracker-stat__value">
                <AnimatedNumber value={stats.revision} />
                <span>/ {stats.total}</span>
                <em>{formatPercent(stats.revisionPct)}</em>
              </div>
              <div className="tracker-stat__bar" aria-hidden="true">
                <i style={{ width: `${percentValue(stats.revision, stats.total)}%` }} />
              </div>
            </div>
            <div className="tracker-stat tracker-stat--questions">
              <span className="tracker-stat__label">PYQ QUESTIONS LOGGED</span>
              <div className="tracker-stat__value">
                <AnimatedNumber value={stats.pyqQuestions} />{' '}
                <span>questions</span>
              </div>
              <div className="tracker-stat__hint">Sum of every PYQ count entered in {exam.code}</div>
            </div>
          </div>

          <div className="tracker-controls">
            <div className="tracker-controls__fields">
              <div className="control-field control-field--search">
                <Search className="control-field__icon" width={17} height={17} />
                <div className="control-field__inner">
                  <label htmlFor="tracker-search" className="control-field__label">
                    SEARCH CHAPTERS
                  </label>
                  <input
                    id="tracker-search"
                    type="search"
                    placeholder="Type a chapter name…"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </div>
                {search ? (
                  <button
                    type="button"
                    className="control-field__clear"
                    onClick={() => setSearch('')}
                    aria-label="Clear chapter search"
                  >
                    <Close width={15} height={15} />
                  </button>
                ) : null}
              </div>

              <div className="control-field">
                <div className="control-field__inner">
                  <label htmlFor="tracker-class" className="control-field__label">
                    CLASS
                  </label>
                  <select
                    id="tracker-class"
                    value={classFilter}
                    onChange={(event) => setClassFilter(event.target.value as ClassFilter)}
                  >
                    <option value="ALL">All classes</option>
                    <option value="Class 11">Class 11</option>
                    <option value="Class 12">Class 12</option>
                  </select>
                </div>
                <ChevronDown className="control-field__chevron" width={15} height={15} />
              </div>

              <div className="control-field">
                <div className="control-field__inner">
                  <label htmlFor="tracker-subject" className="control-field__label">
                    SUBJECT
                  </label>
                  <select
                    id="tracker-subject"
                    value={subjectFilter}
                    onChange={(event) => setSubjectFilter(event.target.value)}
                  >
                    <option value="ALL">All subjects</option>
                    {exam.subjects.map((subject) => (
                      <option key={subject.name} value={subject.name}>
                        {subject.name}
                      </option>
                    ))}
                  </select>
                </div>
                <ChevronDown className="control-field__chevron" width={15} height={15} />
              </div>

              <div className="control-field">
                <div className="control-field__inner">
                  <label htmlFor="tracker-status" className="control-field__label">
                    STATUS
                  </label>
                  <select
                    id="tracker-status"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                  >
                    <option value="all">All statuses</option>
                    <option value="not-started">Not started</option>
                    <option value="in-progress">In progress</option>
                    <option value="incomplete">Incomplete (not complete)</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                <ChevronDown className="control-field__chevron" width={15} height={15} />
              </div>

              <div className="control-field">
                <div className="control-field__inner">
                  <label htmlFor="tracker-sort" className="control-field__label">
                    SORT BY
                  </label>
                  <select id="tracker-sort" value={sortBy} onChange={(event) => setSortBy(event.target.value as SortKey)}>
                    <option value="syllabus">Syllabus order</option>
                    <option value="name">Chapter name (A–Z)</option>
                    <option value="priority">Priority (high → low)</option>
                  </select>
                </div>
                <ChevronDown className="control-field__chevron" width={15} height={15} />
              </div>
            </div>

            <div className="tracker-controls__meta">
              <label className="toggle-control" title="Keep chapters mapped to P1–P3 common-core topics">
                <input
                  type="checkbox"
                  checked={priorityOnly}
                  onChange={(event) => setPriorityOnly(event.target.checked)}
                />
                <span className="toggle-ui" aria-hidden="true" />
                <span>Priority chapters only</span>
              </label>

              <span className="tracker-controls__info" aria-live="polite" data-testid="tracker-count">
                Showing <strong>{filteredChapters.length}</strong> of {examChapters.length} chapters
                {filterActive ? ' · filters active' : ''}
              </span>

              <div className="tracker-controls__actions">
                {filterActive ? (
                  <button type="button" className="text-btn text-btn--accent" onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : null}
                <button type="button" className="text-btn" onClick={expandAll}>
                  Expand all
                </button>
                <button type="button" className="text-btn" onClick={collapseAll}>
                  Collapse all
                </button>
              </div>
            </div>
          </div>

          {sections.length > 0 ? (
            <div className="subject-sections">
              {sections.map(({ subject, order, classes, subjectStats, totalChapters }) => {
                const collapsed = collapsedSubjects.has(subject.name);
                const panelId = `subject-${selectedExam}-${subjectSlug(subject.name)}`;
                return (
                  <section
                    key={subject.name}
                    className={`subject-section ${collapsed ? 'is-collapsed' : ''}`}
                    data-subject={subject.name}
                  >
                    <h4 className="subject-section__heading">
                      <button
                        type="button"
                        className="subject-section__head"
                        aria-expanded={!collapsed}
                        aria-controls={panelId}
                        onClick={() => toggleSubject(subject.name)}
                      >
                        <span className="subject-section__no" aria-hidden="true">
                          {String(order + 1).padStart(2, '0')}
                        </span>
                        <span className="subject-section__title-wrap">
                          <span className="subject-section__name">{subject.name}</span>
                          <span className="subject-section__meta">
                            Class 11 &amp; Class 12 · {totalChapters} chapters
                          </span>
                        </span>
                        <span className="subject-section__progress">
                          <span className="subject-section__bar" aria-hidden="true">
                            <i style={{ width: `${percentValue(subjectStats.completed, subjectStats.total)}%` }} />
                          </span>
                          <span className="subject-section__nums">
                            <strong>{subjectStats.completed}</strong> / {subjectStats.total} complete ·{' '}
                            {formatPercent(subjectStats.completionPct)}
                          </span>
                        </span>
                        <span className="subject-section__chevron" aria-hidden="true">
                          <ChevronDown width={19} height={19} />
                        </span>
                      </button>
                    </h4>

                    {!collapsed ? (
                      <div id={panelId} className="subject-section__body">
                        {classes.map(({ cls, chapters }) => (
                          <div key={cls} className="class-group" data-class={cls}>
                            <div className="class-group__head">
                              <span className="class-group__label">{cls}</span>
                              <span className="class-group__rule" aria-hidden="true" />
                              <span className="class-group__count">
                                {chapters.length} {chapters.length === 1 ? 'chapter' : 'chapters'}
                              </span>
                            </div>
                            <div className="chapter-grid">
                              {chapters.map((chapter) => (
                                <ChapterCard
                                  key={chapter.id}
                                  chapter={chapter}
                                  value={getChapterValue(legacy, chapter.key)}
                                  isLastStudied={lastStudiedKey === chapter.key}
                                  isHighlighted={highlightKey === chapter.key}
                                  onUpdate={onUpdateChapter}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="tracker-empty">
              <span className="tracker-empty__icon" aria-hidden="true">
                <Search width={24} height={24} />
              </span>
              <h4>No chapters match these filters.</h4>
              <p>
                Try a shorter search term, or clear the filters to see all {examChapters.length} {exam.code} chapters
                again.
              </p>
              <button type="button" className="btn btn--secondary" onClick={clearFilters}>
                Clear all filters
                <ArrowRight width={16} height={16} />
              </button>
            </div>
          )}

          <footer className="tracker-foot">
            <Info width={15} height={15} />
            <span>
              Progress is stored per exam under the preserved legacy key. A chapter counts as complete when both Theory
              and Revision are checked; PYQ practice is tracked separately.
            </span>
          </footer>
        </div>
      </div>
    </section>
  );
}

function itemSourceVerified(exam: ExamCode): boolean {
  return orbitData.sources[exam].status === 'verified-2027';
}
