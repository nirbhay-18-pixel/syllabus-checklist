import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { AnimatedNumber } from './AnimatedNumber';
import { ChecklistControls } from './ChecklistControls';
import { CoverageEvidence } from './CoverageEvidence';
import { ArrowRight, ChevronDown, Close, Search } from './Icons';
import { usePrefersReducedMotion } from '../hooks/useEnvironment';
import { EXAM_CODES, coverageMeta } from '../lib/data';
import {
  formatPercent,
  getCommonItem,
  percentValue,
  statsFromValues,
} from '../lib/stats';
import type {
  ClassName,
  CommonItem,
  CommonStore,
  CommonTopic,
  CoverageKey,
  CoverageStatus,
} from '../lib/types';

type CoverageFilter = 'all' | CoverageKey;
type ClassFilter = 'ALL' | ClassName;

export interface CommonFocusRequest {
  topicId: string;
  nonce: number;
}

interface CommonStreamProps {
  mode: 'PCM' | 'FOUNDATION';
  topics: CommonTopic[];
  common: CommonStore;
  focusRequest: CommonFocusRequest | null;
  onUpdateTopic: (topic: CommonTopic, patch: Partial<Omit<CommonItem, 'updatedAt'>>) => void;
}

const COVERAGE_ORDER: CoverageKey[] = ['all-confirmed', 'most', 'selected', 'not-verified'];

const DOT_STATUS_LABEL: Record<CoverageStatus, string> = {
  included: 'included',
  'not-listed': 'not listed',
  unverified: 'unverified',
};

function ExamDots({ topic }: { topic: CommonTopic }) {
  return (
    <div className="exam-dots" aria-label={`Exam coverage for ${topic.name}`}>
      {EXAM_CODES.map((code) => {
        const coverage = topic.coverage[code];
        return (
          <span
            key={code}
            className={`exam-dot exam-dot--${coverage.status}`}
            title={`${code}: ${DOT_STATUS_LABEL[coverage.status]} — ${coverage.evidence}`}
          >
            <i aria-hidden="true" />
            <span>{code}</span>
            <span className="sr-only">
              : {DOT_STATUS_LABEL[coverage.status]}
              {coverage.source.status === 'provisional-2026' ? ' (2026 edition, provisional)' : ' (2027 verified)'}
            </span>
          </span>
        );
      })}
    </div>
  );
}

interface TopicCardProps {
  topic: CommonTopic;
  item: CommonItem;
  highlighted: boolean;
  onUpdate: (topic: CommonTopic, patch: Partial<Omit<CommonItem, 'updatedAt'>>) => void;
}

function TopicCard({ topic, item, highlighted, onUpdate }: TopicCardProps) {
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const evidenceId = `evidence-${topic.id}`;
  const complete = item.theory && item.revision;
  const started = item.theory || item.revision || item.pyqDone || item.pyq > 0;
  const checkStyle = topic.subject === 'Physics' ? '#7eaefc' : topic.subject === 'Chemistry' ? '#8fd9c8' : topic.subject === 'Mathematics' ? '#b3a2ff' : '#ffc08a';
  const checkRgb = topic.subject === 'Physics' ? '126, 174, 252' : topic.subject === 'Chemistry' ? '143, 217, 200' : topic.subject === 'Mathematics' ? '179, 162, 255' : '255, 192, 138';
  const style = { '--check-accent': checkStyle, '--check-rgb': checkRgb } as CSSProperties;

  const provisionalNote = topic.includedInProvisional.length
    ? `${topic.includedInProvisional.length} provisional`
    : 'verified 2027';
  const listingNote =
    topic.verified2027Count > 0 && topic.includedInProvisional.length > 0
      ? `${topic.includedInProvisional.length} provisional · ${topic.verified2027Count} verified 2027`
      : provisionalNote;

  return (
    <article
      id={`topic-${topic.id}`}
      className={`topic-card glass ${complete ? 'is-complete' : ''} ${started && !complete ? 'is-started' : ''} ${
        highlighted ? 'is-highlighted' : ''
      }`}
      style={style}
      data-topic-id={topic.id}
      data-topic-name={topic.name}
      data-complete={complete}
      data-coverage={topic.coverageKey}
    >
      <div className="topic-card__top">
        <span className="topic-card__id">{topic.id.toUpperCase()}</span>
        <span className="topic-card__badges">
          {complete ? <span className="mini-chip mini-chip--complete">COMPLETE</span> : null}
          <span className={`priority-chip priority-chip--${topic.priorityTier}`} title={`${topic.priorityLabel} — priority from official inclusion count`}>
            {topic.priorityTier} · {topic.priorityLabel}
          </span>
        </span>
      </div>

      <h4 className="topic-card__title">{topic.name}</h4>
      <p className="topic-card__meta">
        <span>{topic.class ? `${topic.class} · ${topic.subject}` : topic.area}</span>{' '}
        <span className="topic-card__meta-sep" aria-hidden="true">
          ·
        </span>{' '}
        <span>Initial priority list</span>
      </p>

      <div className="topic-card__coverage">
        <div className="topic-card__coverage-head">
          <span className={`coverage-badge coverage-badge--${topic.coverageKey}`}>
            <span className="coverage-badge__dot" aria-hidden="true" />
            {topic.coverageLabel}
          </span>
          <span className="coverage-count">
            {topic.inclusionCount}/{EXAM_CODES.length} listed · {listingNote}
          </span>
        </div>
        <div className="topic-card__coverage-row">
          <ExamDots topic={topic} />
          <button
            type="button"
            className="evidence-toggle"
            aria-expanded={evidenceOpen}
            aria-controls={evidenceId}
            onClick={() => setEvidenceOpen((open) => !open)}
          >
            {evidenceOpen ? 'Hide evidence' : 'View evidence'}
            <ChevronDown width={14} height={14} className={evidenceOpen ? 'is-open' : ''} />
          </button>
        </div>
      </div>

      <ChecklistControls
        idPrefix={`topic-${topic.id}`}
        value={item}
        onChange={(patch) => onUpdate(topic, patch)}
        variant="common"
      />

      {evidenceOpen ? <CoverageEvidence topic={topic} /> : null}
    </article>
  );
}

export function CommonStream({ mode, topics, common, focusRequest, onUpdateTopic }: CommonStreamProps) {
  const reducedMotion = usePrefersReducedMotion();
  const isPcm = mode === 'PCM';
  const areas = useMemo(() => Array.from(new Set(topics.map((topic) => topic.area))), [topics]);

  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<ClassFilter>('ALL');
  const [coverageFilter, setCoverageFilter] = useState<CoverageFilter>('all');
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [highlightId, setHighlightId] = useState<string | null>(null);

  // Changing a filter or search query re-opens collapsed subject groups so matches are visible.
  useEffect(() => {
    setCollapsedGroups(new Set());
  }, [search, areaFilter, classFilter, coverageFilter]);

  // Jump-to-topic requests from the flight log.
  useEffect(() => {
    if (!focusRequest) return;
    if (!topics.some((topic) => topic.id === focusRequest.topicId)) return;
    const topicId = focusRequest.topicId;
    setSearch('');
    setAreaFilter('ALL');
    setClassFilter('ALL');
    setCoverageFilter('all');
    setCollapsedGroups(new Set());
    setHighlightId(topicId);

    const scrollTimer = window.setTimeout(() => {
      const node = document.getElementById(`topic-${topicId}`);
      node?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    }, 180);
    const clearTimer = window.setTimeout(() => {
      setHighlightId((current) => (current === topicId ? null : current));
    }, 3400);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusRequest, topics, reducedMotion]);

  const progress = useMemo(
    () => statsFromValues(topics.map((topic) => getCommonItem(common, topic.id))),
    [topics, common],
  );

  const normalizedSearch = search.trim().toLowerCase();
  const filterActive =
    normalizedSearch !== '' || areaFilter !== 'ALL' || classFilter !== 'ALL' || coverageFilter !== 'all';

  const filteredTopics = useMemo(() => {
    return topics.filter((topic) => {
      if (areaFilter !== 'ALL' && topic.area !== areaFilter) return false;
      if (isPcm && classFilter !== 'ALL' && topic.class !== classFilter) return false;
      if (coverageFilter !== 'all' && topic.coverageKey !== coverageFilter) return false;
      if (normalizedSearch && !topic.name.toLowerCase().includes(normalizedSearch)) return false;
      return true;
    });
  }, [topics, areaFilter, isPcm, classFilter, coverageFilter, normalizedSearch]);

  const groups = useMemo(() => {
    return areas
      .map((area, order) => {
        const areaTopics = filteredTopics.filter((topic) => topic.area === area);
        const fullArea = topics.filter((topic) => topic.area === area);
        const stats = statsFromValues(fullArea.map((topic) => getCommonItem(common, topic.id)));
        const classes = isPcm
          ? (['Class 11', 'Class 12'] as ClassName[])
              .map((cls) => ({ cls, topics: areaTopics.filter((topic) => topic.class === cls) }))
              .filter((group) => group.topics.length > 0)
          : [{ cls: null as ClassName | null, topics: areaTopics }];
        return { area, order, classes, fullCount: fullArea.length, stats };
      })
      .filter((group) => group.classes.length > 0);
  }, [areas, filteredTopics, topics, isPcm, common]);

  const clearFilters = () => {
    setSearch('');
    setAreaFilter('ALL');
    setClassFilter('ALL');
    setCoverageFilter('all');
  };

  const toggleGroup = (area: string) => {
    setCollapsedGroups((previous) => {
      const next = new Set(previous);
      if (next.has(area)) next.delete(area);
      else next.add(area);
      return next;
    });
  };

  const searchPlaceholder = isPcm ? `Search ${topics.length} PCM topics…` : `Search ${topics.length} foundation topics…`;

  return (
    <div className="common-stream" data-stream={mode}>
      <div className="common-stream__summary glass">
        <div className="common-stream__summary-copy">
          <p className="panel-kicker">{isPcm ? 'PCM COMMON CORE' : 'FOUNDATION TRACK'}</p>
          <h3>{isPcm ? 'Your common-core progress' : 'Your foundation progress'}</h3>
          <p>
            {isPcm
              ? 'These checks belong only to the common-core checklist. They sync a legacy COMMON:: flag back when every mapped topic is complete, and never change exam chapter progress.'
              : 'English, verbal ability, reasoning and aptitude stay in this separate track — never mixed into PCM. Saved locally alongside your PCM checklist.'}
          </p>
        </div>
        <div className="common-stream__summary-progress">
          <div className="common-stream__progress-nums">
            <span className="common-stream__progress-main">
              <AnimatedNumber value={progress.completed} />
              <small>/ {progress.total} complete</small>
            </span>
            <span className="common-stream__progress-pct">{formatPercent(progress.completionPct)}</span>
          </div>
          <div
            className="progress-bar progress-bar--wide"
            role="progressbar"
            aria-label={isPcm ? 'PCM common-core completion' : 'Foundation track completion'}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress.completionPct)}
          >
            <span className="progress-bar__fill" style={{ width: `${percentValue(progress.completed, progress.total)}%` }} />
          </div>
          <div className="common-stream__progress-sub">
            <span>Theory {progress.theory}</span>
            <span>PYQ done {progress.pyqDone}</span>
            <span>Revision {progress.revision}</span>
          </div>
        </div>
      </div>

      <div className="common-controls glass">
        <div className="common-tabs" role="group" aria-label={isPcm ? 'Filter PCM topics by subject' : 'Filter foundation topics by area'}>
          <button
            type="button"
            className={`common-tab ${areaFilter === 'ALL' ? 'is-active' : ''}`}
            aria-pressed={areaFilter === 'ALL'}
            onClick={() => setAreaFilter('ALL')}
          >
            {isPcm ? 'All PCM' : 'All foundation'}
            <span>{topics.length}</span>
          </button>
          {areas.map((area) => (
            <button
              key={area}
              type="button"
              className={`common-tab ${areaFilter === area ? 'is-active' : ''}`}
              aria-pressed={areaFilter === area}
              onClick={() => setAreaFilter(area)}
            >
              {area}
              <span>{topics.filter((topic) => topic.area === area).length}</span>
            </button>
          ))}
        </div>

        <div className="common-controls__fields">
          <div className="control-field control-field--search">
            <Search className="control-field__icon" width={17} height={17} />
            <div className="control-field__inner">
              <label htmlFor={`common-search-${mode}`} className="control-field__label">
                SEARCH TOPICS
              </label>
              <input
                id={`common-search-${mode}`}
                type="search"
                placeholder={searchPlaceholder}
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
                aria-label="Clear topic search"
              >
                <Close width={15} height={15} />
              </button>
            ) : null}
          </div>

          {isPcm ? (
            <div className="control-field">
              <div className="control-field__inner">
                <label htmlFor={`common-class-${mode}`} className="control-field__label">
                  CLASS
                </label>
                <select
                  id={`common-class-${mode}`}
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
          ) : null}

          <div className="control-field">
            <div className="control-field__inner">
              <label htmlFor={`common-coverage-${mode}`} className="control-field__label">
                COVERAGE LABEL
              </label>
              <select
                id={`common-coverage-${mode}`}
                value={coverageFilter}
                onChange={(event) => setCoverageFilter(event.target.value as CoverageFilter)}
              >
                <option value="all">All coverage labels</option>
                {COVERAGE_ORDER.map((key) => (
                  <option key={key} value={key}>
                    {coverageMeta[key].label}
                  </option>
                ))}
              </select>
            </div>
            <ChevronDown className="control-field__chevron" width={15} height={15} />
          </div>
        </div>
      </div>

      <div className="common-results" aria-live="polite">
        <span>
          Showing <strong>{filteredTopics.length}</strong> of {topics.length} {isPcm ? 'PCM' : 'foundation'} topics
          {filterActive ? ' · filters active' : ''}
        </span>
        <div className="common-results__actions">
          {filterActive ? (
            <button type="button" className="text-btn text-btn--accent" onClick={clearFilters}>
              Clear filters
            </button>
          ) : null}
          <button
            type="button"
            className="text-btn"
            onClick={() => setCollapsedGroups(new Set())}
          >
            Expand all
          </button>
          <button
            type="button"
            className="text-btn"
            onClick={() => setCollapsedGroups(new Set(groups.map((group) => group.area)))}
          >
            Collapse all
          </button>
        </div>
      </div>

      {groups.length > 0 ? (
        <div className="common-groups">
          {groups.map(({ area, order, classes, fullCount, stats }) => {
            const collapsed = collapsedGroups.has(area);
            const groupId = `common-group-${mode.toLowerCase()}-${area.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
            return (
              <section key={area} className={`common-group ${collapsed ? 'is-collapsed' : ''}`} data-area={area}>
                <h3 className="common-group__heading">
                  <button
                    type="button"
                    className="common-group__head"
                    aria-expanded={!collapsed}
                    aria-controls={groupId}
                    onClick={() => toggleGroup(area)}
                  >
                    <span className="common-group__no" aria-hidden="true">
                      {String(order + 1).padStart(2, '0')}
                    </span>
                    <span className="common-group__title-wrap">
                      <span className="common-group__name">{area}</span>
                      <span className="common-group__meta">
                        {fullCount} topics{isPcm ? ' · Class 11 & Class 12' : ' · separate from PCM'}
                      </span>
                    </span>
                    <span className="common-group__progress">
                      <span className="common-group__bar" aria-hidden="true">
                        <i style={{ width: `${percentValue(stats.completed, stats.total)}%` }} />
                      </span>
                      <span className="common-group__nums">
                        <strong>{stats.completed}</strong> / {stats.total} complete · {formatPercent(stats.completionPct)}
                      </span>
                    </span>
                    <span className="common-group__chevron" aria-hidden="true">
                      <ChevronDown width={19} height={19} />
                    </span>
                  </button>
                </h3>

                {!collapsed ? (
                  <div id={groupId} className="common-group__body">
                    {classes.map(({ cls, topics: classTopics }) => (
                      <div key={cls ?? 'all'} className="common-class" data-class={cls ?? 'all'}>
                        {cls ? (
                          <div className="class-group__head">
                            <span className="class-group__label">{cls}</span>
                            <span className="class-group__rule" aria-hidden="true" />
                            <span className="class-group__count">
                              {classTopics.length} {classTopics.length === 1 ? 'topic' : 'topics'}
                            </span>
                          </div>
                        ) : null}
                        <div className="topic-grid">
                          {classTopics.map((topic) => (
                            <TopicCard
                              key={topic.id}
                              topic={topic}
                              item={getCommonItem(common, topic.id)}
                              highlighted={highlightId === topic.id}
                              onUpdate={onUpdateTopic}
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
        <div className="tracker-empty glass">
          <span className="tracker-empty__icon" aria-hidden="true">
            <Search width={24} height={24} />
          </span>
          <h4>No topics match these filters.</h4>
          <p>Clear the filters to see all {topics.length} {isPcm ? 'PCM' : 'foundation'} topics in this track.</p>
          <button type="button" className="btn btn--secondary" onClick={clearFilters}>
            Clear all filters
            <ArrowRight width={16} height={16} />
          </button>
        </div>
      )}
    </div>
  );
}
