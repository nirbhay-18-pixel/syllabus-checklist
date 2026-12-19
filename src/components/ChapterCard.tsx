import { memo, useCallback } from 'react';
import { ChecklistControls } from './ChecklistControls';
import { Check } from './Icons';
import { EXAM_CODES, topicById } from '../lib/data';
import { isCompleted, isStarted } from '../lib/stats';
import type { ExamCode, FlatChapter, LegacyValue } from '../lib/types';

interface ChapterCardProps {
  chapter: FlatChapter;
  value: LegacyValue;
  isLastStudied: boolean;
  isHighlighted: boolean;
  onUpdate: (exam: ExamCode, chapter: FlatChapter, patch: Partial<LegacyValue>) => void;
}

function priorityTitle(chapter: FlatChapter): string {
  if (!chapter.priority) return '';
  const mapped = chapter.mappedCommonIds
    .map((id) => topicById[id])
    .filter(Boolean)
    .map((topic) => topic.name);
  if (mapped.length === 0) return chapter.priority.label;
  return `${chapter.priority.label} — mapped to common-core ${mapped.length === 1 ? 'topic' : 'topics'}: ${mapped.join(
    ', ',
  )}. Listed in ${chapter.priority.inclusionCount} of ${EXAM_CODES.length} latest official syllabus editions.`;
}

export const ChapterCard = memo(function ChapterCard({
  chapter,
  value,
  isLastStudied,
  isHighlighted,
  onUpdate,
}: ChapterCardProps) {
  const complete = isCompleted(value);
  const started = isStarted(value);

  const handleChange = useCallback(
    (patch: Partial<LegacyValue>) => onUpdate(chapter.exam, chapter, patch),
    [onUpdate, chapter],
  );

  return (
    <article
      id={`chapter-${chapter.id}`}
      className={`chapter-card glass ${complete ? 'is-complete' : ''} ${started && !complete ? 'is-started' : ''} ${
        isHighlighted ? 'is-highlighted' : ''
      }`}
      data-chapter-key={chapter.key}
      data-chapter-title={chapter.title}
      data-complete={complete}
      data-exam={chapter.exam}
      aria-label={`${chapter.title} — ${chapter.cls} ${chapter.subject}`}
    >
      <div className="chapter-card__top">
        <span className="chapter-card__no">CHAPTER {chapter.no}</span>
        <span className="chapter-card__badges">
          {isLastStudied ? (
            <span className="mini-chip mini-chip--last">
              <span className="mini-chip__dot" aria-hidden="true" />
              LAST STUDIED
            </span>
          ) : null}
          {complete ? (
            <span className="mini-chip mini-chip--complete">
              <Check width={11} height={11} />
              COMPLETE
            </span>
          ) : started ? (
            <span className="mini-chip mini-chip--progress">IN PROGRESS</span>
          ) : null}
          {chapter.priority ? (
            <span
              className={`priority-chip priority-chip--${chapter.priority.tier}`}
              title={priorityTitle(chapter)}
            >
              {chapter.priority.tier} · {chapter.priority.label}
            </span>
          ) : null}
        </span>
      </div>

      <h5 className="chapter-card__title">{chapter.title}</h5>
      <p className="chapter-card__meta">
        <span>{chapter.cls}</span>{' '}
        <span className="chapter-card__dot" aria-hidden="true">
          ·
        </span>{' '}
        <span>{chapter.subject}</span>
      </p>

      <ChecklistControls idPrefix={chapter.id} value={value} onChange={handleChange} variant="chapter" />
    </article>
  );
});
