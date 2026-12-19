import { ArrowRight, BookOpen, Clock, Target } from './Icons';
import { getChapterByLookupKey, topicById } from '../lib/data';
import {
  computeStreaks,
  formatRelativeTime,
  getRecentDays,
  getUpcomingTargets,
  toDateKey,
} from '../lib/stats';
import type { FlatChapter, LegacyStore, OrbitMeta, RecentEntry } from '../lib/types';

interface MissionBriefProps {
  legacy: LegacyStore;
  meta: OrbitMeta;
  onOpenChapter: (chapter: FlatChapter) => void;
  onOpenTopic: (topicId: string) => void;
}

interface ResolvedRecent {
  entry: RecentEntry;
  chapter?: FlatChapter;
  topicId?: string;
}

function resolveRecent(entry: RecentEntry): ResolvedRecent | null {
  if (entry.kind === 'chapter' && entry.exam && entry.key) {
    const chapter = getChapterByLookupKey(`${entry.exam}::${entry.key}`);
    return chapter ? { entry, chapter } : null;
  }
  if (entry.kind === 'common' && entry.topicId && topicById[entry.topicId]) {
    return { entry, topicId: entry.topicId };
  }
  return null;
}

function levelFor(count: number): number {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

function PriorityChip({ chapter }: { chapter: FlatChapter }) {
  if (!chapter.priority) return null;
  const tier = chapter.priority.tier;
  return (
    <span className={`priority-chip priority-chip--${tier}`}>
      {tier} · {chapter.priority.label}
    </span>
  );
}

export function MissionBrief({ legacy, meta, onOpenChapter, onOpenTopic }: MissionBriefProps) {
  const targets = getUpcomingTargets(legacy, 3);
  const todayKey = toDateKey(new Date());
  const streak = computeStreaks(meta.activity, todayKey);
  const days = getRecentDays(meta.activity, todayKey, 28);
  const recent = meta.recent
    .map(resolveRecent)
    .filter((item): item is ResolvedRecent => item !== null)
    .slice(0, 6);
  const lastStudied = meta.lastStudied ? resolveRecent(meta.lastStudied) : null;

  const openResolved = (item: ResolvedRecent) => {
    if (item.chapter) onOpenChapter(item.chapter);
    else if (item.topicId) onOpenTopic(item.topicId);
  };

  return (
    <section className="brief" aria-labelledby="brief-title">
      <div className="container">
        <div className="brief__heading" data-reveal>
          <p className="eyebrow">
            <span className="eyebrow__line" aria-hidden="true" />
            MISSION BRIEF
          </p>
          <h2 id="brief-title" className="section-title section-title--sm">
            Today’s flight plan.
          </h2>
          <p className="section-lead section-lead--tight">
            A live readout of what to open next, how consistently you have studied, and what changed most recently.
          </p>
        </div>

        <div className="brief__grid">
          <article className="brief-panel brief-panel--targets glass" data-reveal aria-labelledby="targets-title">
            <header className="brief-panel__head">
              <div>
                <p className="panel-kicker">PRIORITY QUEUE</p>
                <h3 id="targets-title" className="panel-title">
                  Upcoming study targets
                </h3>
              </div>
              <span className="panel-icon" aria-hidden="true">
                <Target width={19} height={19} />
              </span>
            </header>

            {targets.length > 0 ? (
              <ol className="target-list">
                {targets.map((target, index) => (
                  <li key={`${target.chapter.exam}-${target.chapter.key}`}>
                    <button
                      type="button"
                      className="target-row"
                      onClick={() => onOpenChapter(target.chapter)}
                      aria-label={`Open ${target.chapter.exam} ${target.chapter.title}`}
                    >
                      <span className="target-row__index" aria-hidden="true">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="target-row__body">
                        <span className="target-row__meta">
                          <PriorityChip chapter={target.chapter} />
                          <span className="target-row__exam">
                            {target.chapter.exam} · {target.chapter.cls} · {target.chapter.subject}
                          </span>
                        </span>
                        <span className="target-row__title">{target.chapter.title}</span>
                        <span className="target-row__steps">
                          {target.missing.map((step) => (
                            <span key={step} className="missing-chip">
                              {step}
                            </span>
                          ))}
                        </span>
                      </span>
                      <span className="target-row__arrow" aria-hidden="true">
                        <ArrowRight width={17} height={17} />
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="panel-empty">
                <span className="panel-empty__icon" aria-hidden="true">
                  <Target width={22} height={22} />
                </span>
                <strong>Every priority chapter is complete.</strong>
                <p>Switch to non-priority chapters in the tracker or keep your revision cycle warm.</p>
              </div>
            )}

            <footer className="brief-panel__foot">
              <span className="status-dot status-dot--blue" aria-hidden="true" />
              Ranked from your saved progress. In-progress and P1 chapters surface first.
            </footer>
          </article>

          <article className="brief-panel brief-panel--streak glass" data-reveal aria-labelledby="streak-title">
            <header className="brief-panel__head">
              <div>
                <p className="panel-kicker">CONSISTENCY</p>
                <h3 id="streak-title" className="panel-title">
                  Study streak
                </h3>
              </div>
              <span className="panel-icon panel-icon--violet" aria-hidden="true">
                <Clock width={19} height={19} />
              </span>
            </header>

            <div className="streak-numbers">
              <div className="streak-current">
                <span className="streak-current__value">{streak.current}</span>
                <span className="streak-current__unit">
                  {streak.current === 1 ? 'day' : 'days'}
                  <small>current streak</small>
                </span>
              </div>
              <dl className="streak-facts">
                <div>
                  <dt>Longest</dt>
                  <dd>{streak.longest}d</dd>
                </div>
                <div>
                  <dt>Active days</dt>
                  <dd>{streak.activeDays}</dd>
                </div>
              </dl>
            </div>

            <div className="activity">
              <div className="activity__grid" role="img" aria-label={`Study activity over the last 28 days: ${streak.activeDays} active days in total`}>
                {days.map((day) => (
                  <span
                    key={day.dateKey}
                    className={`activity__cell activity__cell--l${levelFor(day.count)}`}
                    title={`${day.dateKey}: ${day.count} checklist ${day.count === 1 ? 'update' : 'updates'}`}
                  />
                ))}
              </div>
              <div className="activity__axis" aria-hidden="true">
                <span>4 weeks ago</span>
                <span className="activity__legend">
                  Less
                  {[0, 1, 2, 3, 4].map((level) => (
                    <i key={level} className={`activity__dot activity__cell--l${level}`} />
                  ))}
                  More
                </span>
                <span>Today</span>
              </div>
              <p className="activity__note">
                {streak.current > 0
                  ? 'Each checklist edit on a local calendar day keeps the streak alive.'
                  : 'Complete any checklist item today to start a new streak.'}
              </p>
            </div>

            <div className="last-studied">
              <span className="last-studied__icon" aria-hidden="true">
                <BookOpen width={17} height={17} />
              </span>
              {lastStudied ? (
                <button type="button" className="last-studied__body last-studied__body--button" onClick={() => openResolved(lastStudied)}>
                  <span className="last-studied__label">
                    LAST STUDIED <span className="last-studied__time">· {formatRelativeTime(meta.lastStudied?.timestamp ?? 0)}</span>
                  </span>
                  <span className="last-studied__title">{lastStudied.entry.title}</span>
                  <span className="last-studied__context">{lastStudied.entry.context}</span>
                </button>
              ) : (
                <div className="last-studied__body">
                  <span className="last-studied__label">LAST STUDIED</span>
                  <span className="last-studied__title last-studied__title--muted">Nothing logged yet</span>
                  <span className="last-studied__context">Your most recent checklist edit will appear here.</span>
                </div>
              )}
            </div>
          </article>

          <article className="brief-panel brief-panel--recent glass" data-reveal aria-labelledby="recent-title">
            <header className="brief-panel__head">
              <div>
                <p className="panel-kicker">FLIGHT LOG</p>
                <h3 id="recent-title" className="panel-title">
                  Recently updated
                </h3>
              </div>
              <span className="panel-count">{recent.length > 0 ? `${recent.length} latest` : 'EMPTY'}</span>
            </header>

            {recent.length > 0 ? (
              <div className="recent-grid">
                {recent.map((item) => (
                  <button
                    key={item.entry.id}
                    type="button"
                    className="recent-item"
                    onClick={() => openResolved(item)}
                  >
                    <span className={`recent-item__kind recent-item__kind--${item.entry.kind}`}>
                      {item.entry.kind === 'chapter' ? 'CHAPTER' : 'COMMON CORE'}
                    </span>
                    <span className="recent-item__title">{item.entry.title}</span>
                    <span className="recent-item__context">{item.entry.context}</span>
                    <ArrowRight className="recent-item__arrow" width={15} height={15} />
                  </button>
                ))}
              </div>
            ) : (
              <div className="panel-empty panel-empty--wide">
                <span className="panel-empty__icon" aria-hidden="true">
                  <BookOpen width={22} height={22} />
                </span>
                <strong>Your flight log is ready for its first entry.</strong>
                <p>Every chapter or common-core checklist edit appears here — newest first, stored on this device only.</p>
              </div>
            )}
          </article>
        </div>
      </div>
    </section>
  );
}
