import {
  SUBJECT_ORDER,
  allCommonTopics,
  allFlatChapters,
  examByCode,
  flatChaptersByExam,
  totalChapters,
} from './data';
import type {
  ClassName,
  CommonItem,
  CommonStore,
  CommonTopic,
  ExamCode,
  FlatChapter,
  LegacyStore,
  LegacyValue,
  ProgressStats,
  TargetItem,
} from './types';

export function sanitizeCount(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(Math.floor(n), Number.MAX_SAFE_INTEGER);
}

export function normalizeLegacyValue(raw: unknown): LegacyValue {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { theory: false, pyq: 0, pyqDone: false, revision: false };
  }
  const obj = raw as Record<string, unknown>;
  return {
    theory: obj.theory === true,
    pyq: sanitizeCount(obj.pyq),
    pyqDone: obj.pyqDone === true,
    revision: obj.revision === true,
  };
}

export function normalizeCommonItem(raw: unknown): CommonItem {
  const value = normalizeLegacyValue(raw);
  const updatedAtRaw = raw && typeof raw === 'object' ? (raw as Record<string, unknown>).updatedAt : 0;
  const updatedAt = typeof updatedAtRaw === 'number' && Number.isFinite(updatedAtRaw) ? updatedAtRaw : 0;
  return { ...value, updatedAt };
}

export function getChapterValue(legacy: LegacyStore, key: string): LegacyValue {
  return normalizeLegacyValue(legacy[key]);
}

export function getCommonItem(common: CommonStore, id: string): CommonItem {
  return normalizeCommonItem(common.items[id]);
}

export function isCompleted(value: Pick<LegacyValue, 'theory' | 'revision'>): boolean {
  return value.theory && value.revision;
}

export function isStarted(value: LegacyValue): boolean {
  return value.theory || value.revision || value.pyqDone || value.pyq > 0;
}

export function percentValue(part: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Math.max(0, Math.min(100, (part / total) * 100));
}

export function formatPercent(pct: number): string {
  if (!Number.isFinite(pct) || pct <= 0) return '0%';
  if (pct >= 99.95) return '100%';
  const rounded = pct < 10 ? Math.round(pct * 10) / 10 : Math.round(pct);
  return `${rounded}%`;
}

export function statsFromValues(values: LegacyValue[]): ProgressStats {
  const total = values.length;
  let started = 0;
  let completed = 0;
  let theory = 0;
  let pyqDone = 0;
  let revision = 0;
  let pyqQuestions = 0;
  for (const value of values) {
    if (isStarted(value)) started += 1;
    if (isCompleted(value)) completed += 1;
    if (value.theory) theory += 1;
    if (value.pyqDone) pyqDone += 1;
    if (value.revision) revision += 1;
    pyqQuestions += sanitizeCount(value.pyq);
  }
  return {
    total,
    started,
    completed,
    theory,
    pyqDone,
    revision,
    pyqQuestions,
    completionPct: percentValue(completed, total),
    theoryPct: percentValue(theory, total),
    pyqPct: percentValue(pyqDone, total),
    revisionPct: percentValue(revision, total),
  };
}

export function getExamStats(examCode: ExamCode, legacy: LegacyStore): ProgressStats {
  return statsFromValues(flatChaptersByExam[examCode].map((c) => getChapterValue(legacy, c.key)));
}

export function getAllChapterStats(legacy: LegacyStore): ProgressStats {
  return statsFromValues(allFlatChapters.map((c) => getChapterValue(legacy, c.key)));
}

export function getSubjectStats(legacy: LegacyStore): Array<{ subject: string; stats: ProgressStats }> {
  const names = [...SUBJECT_ORDER, ...new Set(allFlatChapters.map((c) => c.subject).filter((s) => !SUBJECT_ORDER.includes(s)))];
  return names
    .map((subject) => {
      const chapters = allFlatChapters.filter((c) => c.subject === subject);
      return { subject, stats: statsFromValues(chapters.map((c) => getChapterValue(legacy, c.key))) };
    })
    .filter((row) => row.stats.total > 0);
}

export function getClassStats(legacy: LegacyStore): Array<{ cls: ClassName; stats: ProgressStats }> {
  return (['Class 11', 'Class 12'] as ClassName[]).map((cls) => ({
    cls,
    stats: statsFromValues(
      allFlatChapters.filter((c) => c.cls === cls).map((c) => getChapterValue(legacy, c.key)),
    ),
  }));
}

export function getCommonStats(topics: CommonTopic[], common: CommonStore): ProgressStats {
  return statsFromValues(topics.map((t) => getCommonItem(common, t.id)));
}

/** A chapter is a "priority chapter" when it maps to a P1–P3 common topic. */
export function isPriorityChapter(chapter: Pick<FlatChapter, 'priority'>): boolean {
  return Boolean(chapter.priority && chapter.priority.tier !== 'P4');
}

export function getMappedTopics(chapter: Pick<FlatChapter, 'mappedCommonIds'>, lookup?: Record<string, CommonTopic>): CommonTopic[] {
  const topics = lookup ? chapter.mappedCommonIds.map((id) => lookup[id]).filter(Boolean) : chapter.mappedCommonIds.map((id) => allCommonTopics.find((t) => t.id === id)).filter(Boolean);
  return (topics as CommonTopic[]).sort((a, b) => b.priorityScore - a.priorityScore);
}

export interface IncompleteChapterRow extends FlatChapter {
  value: LegacyValue;
  missing: string[];
}

export function getIncompleteChapters(
  legacy: LegacyStore,
  options: { exam?: ExamCode | 'ALL'; priorityOnly?: boolean } = {},
): IncompleteChapterRow[] {
  const { exam = 'ALL', priorityOnly = true } = options;
  const source = exam === 'ALL' ? allFlatChapters : flatChaptersByExam[exam];
  const rows: IncompleteChapterRow[] = [];
  for (const chapter of source) {
    const value = getChapterValue(legacy, chapter.key);
    if (isCompleted(value)) continue;
    if (priorityOnly && !isPriorityChapter(chapter)) continue;
    const missing: string[] = [];
    if (!value.theory) missing.push('Theory');
    if (!value.pyqDone) missing.push('PYQ practice');
    if (!value.revision) missing.push('Revision');
    rows.push({ ...chapter, value, missing });
  }
  return rows.sort((a, b) => {
    const scoreA = (a.priority?.score ?? 0) + (isStarted(a.value) ? 100 : 0);
    const scoreB = (b.priority?.score ?? 0) + (isStarted(b.value) ? 100 : 0);
    if (scoreB !== scoreA) return scoreB - scoreA;
    return a.globalOrder - b.globalOrder;
  });
}

export function getUpcomingTargets(legacy: LegacyStore, limit = 3): TargetItem[] {
  const candidates: Array<TargetItem & { rank: number }> = [];
  for (const chapter of allFlatChapters) {
    if (!chapter.priority || chapter.priority.tier === 'P4') continue;
    const value = getChapterValue(legacy, chapter.key);
    if (isCompleted(value)) continue;
    const score =
      chapter.priority.score +
      (isStarted(value) ? 500 : 0) +
      (value.theory ? 35 : 0) +
      (value.revision ? 20 : 0) +
      (value.pyqDone ? 15 : 0) -
      chapter.examOrder * 0.01 -
      chapter.globalOrder * 0.0001;
    const missing: string[] = [];
    if (!value.theory) missing.push('Theory');
    if (!value.pyqDone) missing.push('PYQ practice');
    if (!value.revision) missing.push('Revision');
    candidates.push({ chapter, value, missing, rank: score });
  }
  candidates.sort((a, b) => b.rank - a.rank);
  return candidates.slice(0, limit).map(({ chapter, value, missing }) => ({ chapter, value, missing }));
}

export function missingSteps(value: LegacyValue): string[] {
  const steps: string[] = [];
  if (!value.theory) steps.push('Theory');
  if (!value.pyqDone) steps.push('PYQ practice');
  if (!value.revision) steps.push('Revision');
  return steps;
}

// ---------- Dates, streak and activity ----------

export function toDateKey(input: Date | number): string {
  const date = typeof input === 'number' ? new Date(input) : input;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return null;
  // Reject calendar overflow such as 2026-02-30 that the Date constructor would silently roll forward.
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

export function shiftDateKey(key: string, deltaDays: number): string {
  const date = parseDateKey(key) ?? new Date();
  date.setDate(date.getDate() + deltaDays);
  return toDateKey(date);
}

function dayIndex(key: string): number | null {
  const date = parseDateKey(key);
  if (!date) return null;
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

export interface StreakInfo {
  current: number;
  longest: number;
  activeDays: number;
}

export function computeStreaks(activity: Record<string, number>, todayKey: string): StreakInfo {
  const days = Object.keys(activity)
    .filter((key) => Number(activity[key]) > 0 && dayIndex(key) !== null)
    .filter((key) => key <= todayKey)
    .sort();
  const daySet = new Set(days);
  let current = 0;
  let cursor = daySet.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  while (daySet.has(cursor)) {
    current += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  let longest = 0;
  let run = 0;
  let previous: number | null = null;
  for (const key of days) {
    const idx = dayIndex(key) as number;
    run = previous !== null && idx === previous + 1 ? run + 1 : 1;
    if (run > longest) longest = run;
    previous = idx;
  }
  return { current, longest: Math.max(longest, current), activeDays: days.length };
}

export function getRecentDays(activity: Record<string, number>, todayKey: string, count = 28): Array<{ dateKey: string; count: number }> {
  const result: Array<{ dateKey: string; count: number }> = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const key = shiftDateKey(todayKey, -i);
    result.push({ dateKey: key, count: sanitizeCount(activity[key]) });
  }
  return result;
}

export function formatRelativeTime(timestamp: number, now: number = Date.now()): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '—';
  const diff = Math.max(0, now - timestamp);
  const sec = Math.floor(diff / 1000);
  if (sec < 45) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${Math.max(1, min)}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days}d ago`;
  const date = new Date(timestamp);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function getHeroOverview(legacy: LegacyStore) {
  return {
    overall: getAllChapterStats(legacy),
    totalChapters,
    examCount: Object.keys(examByCode).length,
    targets: getUpcomingTargets(legacy, 3),
  };
}
