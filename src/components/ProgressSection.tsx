import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatedNumber } from './AnimatedNumber';
import { SectionHeader } from './SectionHeader';
import { ArrowRight, BookOpen, Info, ListChecks } from './Icons';
import { commonFoundation, commonPcm, exams } from '../lib/data';
import {
  computeStreaks,
  formatPercent,
  getAllChapterStats,
  getClassStats,
  getCommonStats,
  getExamStats,
  getIncompleteChapters,
  getSubjectStats,
  isCompleted,
  percentValue,
  sanitizeCount,
  toDateKey,
} from '../lib/stats';
import type { CommonStore, ExamCode, FlatChapter, LegacyStore, OrbitMeta, ProgressStats } from '../lib/types';

interface ProgressSectionProps {
  legacy: LegacyStore;
  common: CommonStore;
  meta: OrbitMeta;
  onOpenExam: (exam: ExamCode) => void;
  onOpenChapter: (chapter: FlatChapter) => void;
  onOpenCommon: () => void;
}

const SUBJECT_CLASS: Record<string, string> = {
  Physics: 'physics',
  Chemistry: 'chemistry',
  Mathematics: 'mathematics',
  English: 'english',
  'Aptitude & Reasoning': 'aptitude',
};

interface RingProps {
  value: number;
  total: number;
  accent?: string;
  size?: 'sm' | 'md' | 'lg';
  children?: ReactNode;
  label: string;
}

function ProgressRing({ value, total, accent = '#8fb8ff', size = 'md', children, label }: RingProps) {
  const pct = percentValue(value, total);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  return (
    <div
      className={`p-ring p-ring--${size}`}
      style={{ '--ring-accent': accent } as CSSProperties}
      role="img"
      aria-label={label}
    >
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={radius} className="p-ring__track" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          className="p-ring__value"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - pct / 100)}
        />
      </svg>
      <div className="p-ring__content">{children}</div>
    </div>
  );
}

interface KpiProps {
  kpi: string;
  label: string;
  value: number;
  suffix?: string;
  caption: string;
  accent?: string;
}

function Kpi({ kpi, label, value, suffix, caption, accent }: KpiProps) {
  return (
    <div className="kpi" data-kpi={kpi} style={accent ? ({ '--kpi-accent': accent } as CSSProperties) : undefined}>
      <span className="kpi__label">{label}</span>
      <span className="kpi__value">
        <AnimatedNumber value={value} suffix={suffix} />
      </span>
      <span className="kpi__caption">{caption}</span>
    </div>
  );
}

function MiniStat({ label, value, total }: { label: string; value: number; total: number }) {
  return (
    <span className="mini-stat">
      <span>{label}</span>
      <strong>
        {value}
        <small>/{total}</small>
      </strong>
    </span>
  );
}

export function ProgressSection({
  legacy,
  common,
  meta,
  onOpenExam,
  onOpenChapter,
  onOpenCommon,
}: ProgressSectionProps) {
  const overall = useMemo(() => getAllChapterStats(legacy), [legacy]);
  const subjectStats = useMemo(() => getSubjectStats(legacy), [legacy]);
  const classStats = useMemo(() => getClassStats(legacy), [legacy]);
  const examStats = useMemo(() => exams.map((exam) => ({ exam, stats: getExamStats(exam.code, legacy) })), [legacy]);
  const pcmStats = useMemo(() => getCommonStats(commonPcm, common), [common]);
  const foundationStats = useMemo(() => getCommonStats(commonFoundation, common), [common]);
  const foundationAreas = useMemo(() => {
    const areas = Array.from(new Set(commonFoundation.map((topic) => topic.area)));
    return areas.map((area) => {
      const areaTopics = commonFoundation.filter((topic) => topic.area === area);
      let completed = 0;
      let theory = 0;
      let pyqDone = 0;
      let revision = 0;
      for (const topic of areaTopics) {
        const item = common.items[topic.id];
        if (!item) continue;
        if (item.theory && item.revision) completed += 1;
        if (item.theory) theory += 1;
        if (item.pyqDone) pyqDone += 1;
        if (item.revision) revision += 1;
      }
      return { area, total: areaTopics.length, completed, theory, pyqDone, revision };
    });
  }, [common]);
  const streak = useMemo(() => computeStreaks(meta.activity, toDateKey(new Date())), [meta.activity]);

  const [incompletePriorityOnly, setIncompletePriorityOnly] = useState(true);
  const [incompleteExam, setIncompleteExam] = useState<ExamCode | 'ALL'>('ALL');
  const [showAllIncomplete, setShowAllIncomplete] = useState(false);

  useEffect(() => {
    setShowAllIncomplete(false);
  }, [incompletePriorityOnly, incompleteExam]);

  const incomplete = useMemo(
    () => getIncompleteChapters(legacy, { exam: incompleteExam, priorityOnly: incompletePriorityOnly }),
    [legacy, incompleteExam, incompletePriorityOnly],
  );
  const visibleIncomplete = showAllIncomplete ? incomplete : incomplete.slice(0, 8);

  const totalPyqQuestions = sanitizeCount(overall.pyqQuestions);

  return (
    <section id="progress" className="section progress" aria-labelledby="progress-title">
      <div className="container">
        <SectionHeader
          id="progress-title"
          eyebrow="04 · FLIGHT ANALYTICS"
          title={
            <>
              Your preparation, <span className="text-silver">in orbit.</span>
            </>
          }
          lead="Every figure on this dashboard is calculated live from your saved checklist data. Nothing is estimated, projected or placeholder."
          aside={
            <div className="section-aside-card glass">
              <span className="section-aside-card__icon" aria-hidden="true">
                <ListChecks width={20} height={20} />
              </span>
              <div>
                <strong>{streak.activeDays} active study {streak.activeDays === 1 ? 'day' : 'days'}</strong>
                <span>{streak.current} day current streak · {overall.started} chapters started</span>
              </div>
            </div>
          }
        />

        {/* Headline analytics panel */}
        <div className="analytics-hero glass" data-reveal>
          <div className="analytics-hero__ring">
            <ProgressRing
              value={overall.completed}
              total={overall.total}
              size="lg"
              accent="#8fb8ff"
              label={`Overall chapter completion ${formatPercent(overall.completionPct)} — ${overall.completed} of ${overall.total} chapters`}
            >
              <span className="p-ring__pct">
                <AnimatedNumber value={overall.completionPct} format={formatPercent} />
              </span>
              <span className="p-ring__label">OVERALL COMPLETE</span>
            </ProgressRing>
            <div className="analytics-hero__ring-copy">
              <p className="panel-kicker">MISSION COMPLETION</p>
              <h3>
                {overall.completed} of {overall.total} chapters complete
              </h3>
              <p>
                A chapter is complete when both <strong>Theory</strong> and <strong>Revision</strong> are checked. PYQ
                practice is counted separately below.
              </p>
              <div className="analytics-hero__micro">
                <span>
                  <i className="micro-dot micro-dot--blue" aria-hidden="true" />
                  Theory {formatPercent(overall.theoryPct)}
                </span>
                <span>
                  <i className="micro-dot micro-dot--mint" aria-hidden="true" />
                  PYQ {formatPercent(overall.pyqPct)}
                </span>
                <span>
                  <i className="micro-dot micro-dot--violet" aria-hidden="true" />
                  Revision {formatPercent(overall.revisionPct)}
                </span>
              </div>
            </div>
          </div>

          <div className="analytics-hero__kpis">
            <Kpi kpi="total-chapters" label="TOTAL CHAPTERS" value={overall.total} caption="Across all seven exam syllabuses" />
            <Kpi
              kpi="chapters-completed"
              label="CHAPTERS COMPLETED"
              value={overall.completed}
              caption={`Theory + Revision · ${overall.started} started`}
              accent="#8fb8ff"
            />
            <Kpi
              kpi="completed-theory"
              label="COMPLETED THEORY"
              value={overall.theory}
              caption={`${formatPercent(overall.theoryPct)} of ${overall.total} chapters`}
              accent="#7eaefc"
            />
            <Kpi
              kpi="completed-pyq"
              label="COMPLETED PYQ PRACTICE"
              value={overall.pyqDone}
              caption={`${formatPercent(overall.pyqPct)} of ${overall.total} chapters`}
              accent="#7ad8c4"
            />
            <Kpi
              kpi="completed-revisions"
              label="COMPLETED REVISIONS"
              value={overall.revision}
              caption={`${formatPercent(overall.revisionPct)} of ${overall.total} chapters`}
              accent="#b3a2ff"
            />
            <Kpi
              kpi="total-pyq-questions"
              label="TOTAL PYQ QUESTIONS SOLVED"
              value={totalPyqQuestions}
              caption="Sum of every PYQ count entered"
              accent="#ffc08a"
            />
          </div>
        </div>

        <div className="analytics-grid analytics-grid--top">
          {/* Subject-wise */}
          <article className="analytics-panel glass" data-reveal aria-labelledby="subject-progress-title">
            <header className="analytics-panel__head">
              <div>
                <p className="panel-kicker">BY SUBJECT · ALL EXAMS</p>
                <h3 id="subject-progress-title" className="panel-title">
                  Subject-wise progress
                </h3>
              </div>
              <span className="panel-count">{overall.completed} / {overall.total} complete</span>
            </header>

            <div className="subject-bars">
              {subjectStats.map(({ subject, stats }) => {
                const cls = SUBJECT_CLASS[subject] ?? 'default';
                return (
                  <div key={subject} className={`subject-bar subject-bar--${cls}`} data-subject-progress={subject}>
                    <div className="subject-bar__top">
                      <span className="subject-bar__name">{subject}</span>
                      <span className="subject-bar__nums">
                        <strong>{stats.completed}</strong> / {stats.total} chapters complete
                      </span>
                      <span className="subject-bar__pct">{formatPercent(stats.completionPct)}</span>
                    </div>
                    <div
                      className="progress-bar progress-bar--thicker"
                      role="progressbar"
                      aria-label={`${subject} completion`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(stats.completionPct)}
                    >
                      <span className="progress-bar__fill" style={{ width: `${percentValue(stats.completed, stats.total)}%` }} />
                    </div>
                    <div className="subject-bar__meta">
                      <span>Theory {stats.theory}</span>
                      <span>PYQ done {stats.pyqDone}</span>
                      <span>Revision {stats.revision}</span>
                      <span>{stats.pyqQuestions} PYQ questions logged</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </article>

          {/* Class split */}
          <article className="analytics-panel glass" data-reveal aria-labelledby="class-progress-title">
            <header className="analytics-panel__head">
              <div>
                <p className="panel-kicker">BY CLASS · ALL EXAMS</p>
                <h3 id="class-progress-title" className="panel-title">
                  Class 11 vs Class 12
                </h3>
              </div>
              <span className="panel-count">{overall.total} chapters</span>
            </header>

            <div className="class-split">
              {classStats.map(({ cls, stats }, index) => (
                <div key={cls} className="class-card" data-class-progress={cls}>
                  <ProgressRing
                    value={stats.completed}
                    total={stats.total}
                    size="md"
                    accent={index === 0 ? '#8fb8ff' : '#b3a2ff'}
                    label={`${cls} completion ${formatPercent(stats.completionPct)} — ${stats.completed} of ${stats.total} chapters`}
                  >
                    <span className="p-ring__pct p-ring__pct--sm">{formatPercent(stats.completionPct)}</span>
                    <span className="p-ring__label">{cls.toUpperCase()}</span>
                  </ProgressRing>
                  <div className="class-card__body">
                    <h4>{cls}</h4>
                    <p className="class-card__count">
                      <strong>{stats.completed}</strong> of {stats.total} chapters complete
                    </p>
                    <div className="class-card__stats">
                      <MiniStat label="Theory" value={stats.theory} total={stats.total} />
                      <MiniStat label="PYQ done" value={stats.pyqDone} total={stats.total} />
                      <MiniStat label="Revision" value={stats.revision} total={stats.total} />
                    </div>
                    <p className="class-card__pyq">{stats.pyqQuestions} PYQ questions logged</p>
                  </div>
                </div>
              ))}
            </div>
          </article>
        </div>

        <div className="analytics-grid analytics-grid--bottom">
          {/* Exam-wise */}
          <article className="analytics-panel glass" data-reveal aria-labelledby="exam-progress-title">
            <header className="analytics-panel__head">
              <div>
                <p className="panel-kicker">BY EXAM · SEPARATE TRACKS</p>
                <h3 id="exam-progress-title" className="panel-title">
                  Exam-wise progress
                </h3>
              </div>
              <span className="panel-count">Select a row to open its tracker</span>
            </header>

            <div className="exam-progress-list">
              {examStats.map(({ exam, stats }) => (
                <button
                  key={exam.code}
                  type="button"
                  className="exam-progress-row"
                  style={{ '--accent': exam.accent, '--accent-rgb': exam.accentRgb } as CSSProperties}
                  data-exam-progress={exam.code}
                  onClick={() => onOpenExam(exam.code)}
                  aria-label={`Open ${exam.code} tracker — ${formatPercent(stats.completionPct)} complete, ${stats.completed} of ${stats.total} chapters`}
                >
                  <span className="exam-progress-row__mono" aria-hidden="true">
                    {exam.monogram}
                  </span>
                  <span className="exam-progress-row__main">
                    <span className="exam-progress-row__top">
                      <strong>{exam.code}</strong>
                      <span className="exam-progress-row__nums">
                        {stats.completed}/{stats.total} complete
                      </span>
                      <span className="exam-progress-row__pct">{formatPercent(stats.completionPct)}</span>
                    </span>
                    <span className="progress-bar progress-bar--exam" aria-hidden="true">
                      <span className="progress-bar__fill" style={{ width: `${percentValue(stats.completed, stats.total)}%` }} />
                    </span>
                    <span className="exam-progress-row__meta">
                      Theory {stats.theory} · PYQ {stats.pyqDone} · Revision {stats.revision} · {stats.pyqQuestions} PYQ
                      questions
                    </span>
                  </span>
                  <ArrowRight className="exam-progress-row__arrow" width={16} height={16} />
                </button>
              ))}
            </div>
          </article>

          {/* Common core progress */}
          <article className="analytics-panel glass" data-reveal aria-labelledby="common-progress-title">
            <header className="analytics-panel__head">
              <div>
                <p className="panel-kicker">COMMON CORE · SEPARATE CHECKLIST</p>
                <h3 id="common-progress-title" className="panel-title">
                  Common-core progress
                </h3>
              </div>
              <button type="button" className="text-btn text-btn--accent" onClick={onOpenCommon}>
                Open checklist
                <ArrowRight width={14} height={14} />
              </button>
            </header>

            <div className="common-progress">
              <div className="common-progress__pcm">
                <ProgressRing
                  value={pcmStats.completed}
                  total={pcmStats.total}
                  size="md"
                  accent="#9dbcf5"
                  label={`PCM common core completion ${formatPercent(pcmStats.completionPct)} — ${pcmStats.completed} of ${pcmStats.total} topics`}
                >
                  <span className="p-ring__pct p-ring__pct--sm">{formatPercent(pcmStats.completionPct)}</span>
                  <span className="p-ring__label">PCM CORE</span>
                </ProgressRing>
                <div className="common-progress__pcm-body">
                  <h4>PCM common core</h4>
                  <p className="common-progress__count">
                    <strong>{pcmStats.completed}</strong> of {pcmStats.total} priority topics complete
                  </p>
                  <div className="common-progress__stats">
                    <MiniStat label="Theory" value={pcmStats.theory} total={pcmStats.total} />
                    <MiniStat label="PYQ done" value={pcmStats.pyqDone} total={pcmStats.total} />
                    <MiniStat label="Revision" value={pcmStats.revision} total={pcmStats.total} />
                  </div>
                  <p className="common-progress__hint">
                    {pcmStats.pyqQuestions} PYQ questions logged across common-core topics
                  </p>
                </div>
              </div>

              <div className="common-progress__foundation">
                <div className="common-progress__foundation-head">
                  <h4>English, verbal ability &amp; aptitude</h4>
                  <span>
                    {foundationStats.completed}/{foundationStats.total} complete
                  </span>
                </div>
                {foundationAreas.map((area, index) => (
                  <div key={area.area} className="foundation-progress-row">
                    <div className="foundation-progress-row__top">
                      <span>{area.area}</span>
                      <strong>{formatPercent(percentValue(area.completed, area.total))}</strong>
                    </div>
                    <div className="progress-bar progress-bar--thin" aria-hidden="true">
                      <span
                        className="progress-bar__fill"
                        style={{
                          width: `${percentValue(area.completed, area.total)}%`,
                          background: index === 0 ? 'linear-gradient(90deg, #7eaefc, #a9cbff)' : 'linear-gradient(90deg, #ffc08a, #ffd9ae)',
                        }}
                      />
                    </div>
                    <div className="foundation-progress-row__meta">
                      {area.completed} / {area.total} topics complete · Theory {area.theory} · PYQ {area.pyqDone} · Revision{' '}
                      {area.revision}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </article>
        </div>

        {/* Incomplete chapters */}
        <article className="incomplete-panel glass" data-reveal aria-labelledby="incomplete-title">
          <header className="incomplete-panel__head">
            <div>
              <p className="panel-kicker">NEXT ACTIONS</p>
              <h3 id="incomplete-title" className="panel-title">
                Incomplete chapters
              </h3>
              <p className="incomplete-panel__lead">
                Unfinished chapters, ranked by priority and in-progress momentum. Select one to jump straight to its
                checklist card.
              </p>
            </div>
            <div className="incomplete-panel__filters">
              <label className="toggle-control" title="Only show chapters mapped to P1–P3 common-core topics">
                <input
                  type="checkbox"
                  checked={incompletePriorityOnly}
                  onChange={(event) => setIncompletePriorityOnly(event.target.checked)}
                />
                <span className="toggle-ui" aria-hidden="true" />
                <span>Priority chapters only</span>
              </label>
              <div className="control-field control-field--compact">
                <div className="control-field__inner">
                  <label htmlFor="incomplete-exam" className="control-field__label">
                    EXAM
                  </label>
                  <select
                    id="incomplete-exam"
                    value={incompleteExam}
                    onChange={(event) => setIncompleteExam(event.target.value as ExamCode | 'ALL')}
                  >
                    <option value="ALL">All exams</option>
                    {exams.map((exam) => (
                      <option key={exam.code} value={exam.code}>
                        {exam.code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </header>

          <div className="incomplete-panel__count" aria-live="polite">
            <Info width={14} height={14} />
            <span>
              {incomplete.length} incomplete {incompletePriorityOnly ? 'priority ' : ''}
              {incomplete.length === 1 ? 'chapter' : 'chapters'}
              {incompleteExam !== 'ALL' ? ` in ${incompleteExam}` : ' across all seven exams'}
              {incomplete.length > 8 ? ` · showing ${visibleIncomplete.length}` : ''}
            </span>
          </div>

          {visibleIncomplete.length > 0 ? (
            <>
              <div className="incomplete-grid">
                {visibleIncomplete.map((chapter) => (
                  <button
                    key={`${chapter.exam}-${chapter.key}`}
                    type="button"
                    className="incomplete-row"
                    onClick={() => onOpenChapter(chapter)}
                    aria-label={`Open ${chapter.exam} ${chapter.title}`}
                  >
                    <span className="incomplete-row__left">
                      <span className="incomplete-row__meta">
                        {chapter.priority ? (
                          <span className={`priority-chip priority-chip--${chapter.priority.tier}`}>
                            {chapter.priority.tier} · {chapter.priority.label}
                          </span>
                        ) : (
                          <span className="priority-chip priority-chip--unmapped">GENERAL</span>
                        )}
                        <span className="incomplete-row__exam">{chapter.exam}</span>
                      </span>
                      <span className="incomplete-row__title">{chapter.title}</span>
                      <span className="incomplete-row__context">
                        Chapter {chapter.no} · {chapter.cls} · {chapter.subject}
                      </span>
                      <span className="incomplete-row__missing">
                        {!chapter.value.theory ? <span className="missing-chip">Theory</span> : null}
                        {!chapter.value.pyqDone ? <span className="missing-chip">PYQ practice</span> : null}
                        {!chapter.value.revision ? <span className="missing-chip">Revision</span> : null}
                      </span>
                    </span>
                    <ArrowRight className="incomplete-row__arrow" width={17} height={17} />
                  </button>
                ))}
              </div>
              {incomplete.length > 8 ? (
                <div className="incomplete-panel__more">
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => setShowAllIncomplete((value) => !value)}
                  >
                    {showAllIncomplete ? 'Show first 8' : `Show all ${incomplete.length} incomplete chapters`}
                    <ArrowRight width={15} height={15} />
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div className="panel-empty panel-empty--wide">
              <span className="panel-empty__icon" aria-hidden="true">
                <BookOpen width={22} height={22} />
              </span>
              <strong>
                {incompletePriorityOnly
                  ? 'No incomplete priority chapters for this filter.'
                  : 'No incomplete chapters for this filter.'}
              </strong>
              <p>Try another exam, or switch off “Priority chapters only” to see every remaining chapter.</p>
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
