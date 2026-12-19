import { describe, expect, it } from 'vitest';
import {
  allCommonTopics,
  allFlatChapters,
  commonPcm,
  flatChaptersByExam,
  topicById,
  totalChapters,
} from './data';
import {
  computeStreaks,
  formatPercent,
  formatRelativeTime,
  getAllChapterStats,
  getClassStats,
  getCommonStats,
  getExamStats,
  getIncompleteChapters,
  getMappedTopics,
  getRecentDays,
  getSubjectStats,
  getUpcomingTargets,
  isCompleted,
  isPriorityChapter,
  isStarted,
  normalizeCommonItem,
  normalizeLegacyValue,
  parseDateKey,
  percentValue,
  sanitizeCount,
  shiftDateKey,
  statsFromValues,
  toDateKey,
} from './stats';
import type { CommonStore, LegacyStore, LegacyValue } from './types';

function value(patch: Partial<LegacyValue> = {}): LegacyValue {
  return { theory: false, pyq: 0, pyqDone: false, revision: false, ...patch };
}

function store(values: Record<string, Partial<LegacyValue>>): LegacyStore {
  return Object.fromEntries(Object.entries(values).map(([key, patch]) => [key, value(patch)]));
}

describe('normalization helpers', () => {
  it('sanitizes PYQ counts to non-negative integers', () => {
    expect(sanitizeCount(undefined)).toBe(0);
    expect(sanitizeCount(null)).toBe(0);
    expect(sanitizeCount('abc')).toBe(0);
    expect(sanitizeCount(-5)).toBe(0);
    expect(sanitizeCount(3.9)).toBe(3);
    expect(sanitizeCount('12')).toBe(12);
    expect(sanitizeCount(Infinity)).toBe(0);
    expect(sanitizeCount(1e30)).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('normalizes partial or malformed legacy values', () => {
    expect(normalizeLegacyValue(undefined)).toEqual({ theory: false, pyq: 0, pyqDone: false, revision: false });
    expect(normalizeLegacyValue('nope')).toEqual({ theory: false, pyq: 0, pyqDone: false, revision: false });
    expect(normalizeLegacyValue([1, 2])).toEqual({ theory: false, pyq: 0, pyqDone: false, revision: false });
    expect(normalizeLegacyValue({ theory: 1, pyq: '7.8', pyqDone: 'yes', revision: true, extra: 1 })).toEqual({
      theory: false,
      pyq: 7,
      pyqDone: false,
      revision: true,
    });
  });

  it('normalizes common items with a finite updatedAt', () => {
    expect(normalizeCommonItem({ theory: true, pyq: 4, pyqDone: true, revision: true, updatedAt: 123 })).toEqual({
      theory: true,
      pyq: 4,
      pyqDone: true,
      revision: true,
      updatedAt: 123,
    });
    expect(normalizeCommonItem({ theory: true, updatedAt: 'later' }).updatedAt).toBe(0);
    expect(normalizeCommonItem(null).updatedAt).toBe(0);
  });
});

describe('completion rules and percentages', () => {
  it('counts a chapter complete only when both theory and revision are checked', () => {
    expect(isCompleted(value({ theory: true }))).toBe(false);
    expect(isCompleted(value({ revision: true }))).toBe(false);
    expect(isCompleted(value({ theory: true, revision: true }))).toBe(true);
    expect(isCompleted(value({ theory: true, revision: true, pyq: 0, pyqDone: false }))).toBe(true);
    expect(isCompleted(value({ theory: true, pyq: 10, pyqDone: true }))).toBe(false);
  });

  it('treats any progress as started', () => {
    expect(isStarted(value())).toBe(false);
    expect(isStarted(value({ theory: true }))).toBe(true);
    expect(isStarted(value({ revision: true }))).toBe(true);
    expect(isStarted(value({ pyqDone: true }))).toBe(true);
    expect(isStarted(value({ pyq: 1 }))).toBe(true);
  });

  it('computes bounded percent values and readable formatting', () => {
    expect(percentValue(0, 0)).toBe(0);
    expect(percentValue(1, 4)).toBe(25);
    expect(percentValue(5, 4)).toBe(100);
    expect(percentValue(-1, 4)).toBe(0);
    expect(formatPercent(0)).toBe('0%');
    expect(formatPercent(Number.NaN)).toBe('0%');
    expect(formatPercent(4.44)).toBe('4.4%');
    expect(formatPercent(12.5)).toBe('13%');
    expect(formatPercent(99.96)).toBe('100%');
  });
});

describe('aggregate progress statistics', () => {
  it('summarizes an array of values', () => {
    const stats = statsFromValues([
      value(),
      value({ theory: true, pyq: 12 }),
      value({ theory: true, revision: true, pyq: 5, pyqDone: true }),
      value({ theory: true, revision: true, pyq: 3, pyqDone: true }),
    ]);
    expect(stats).toEqual({
      total: 4,
      started: 3,
      completed: 2,
      theory: 3,
      pyqDone: 2,
      revision: 2,
      pyqQuestions: 20,
      completionPct: 50,
      theoryPct: 75,
      pyqPct: 50,
      revisionPct: 50,
    });
  });

  it('computes real per-exam stats without mixing chapter lists', () => {
    const kiiteePhysics = flatChaptersByExam.KIITEE.filter((c) => c.subject === 'Physics');
    const legacy: LegacyStore = {
      [kiiteePhysics[0].key]: value({ theory: true, revision: true }),
      [kiiteePhysics[1].key]: value({ theory: true, pyq: 9 }),
      [flatChaptersByExam.LPUNEST[0].key]: value({ theory: true, revision: true }),
    };
    const kiitee = getExamStats('KIITEE', legacy);
    expect(kiitee.total).toBe(64);
    expect(kiitee.completed).toBe(1);
    expect(kiitee.theory).toBe(2);
    expect(kiitee.pyqQuestions).toBe(9);
    expect(kiitee.completionPct).toBeCloseTo((1 / 64) * 100);

    const lpu = getExamStats('LPUNEST', legacy);
    expect(lpu.total).toBe(61);
    expect(lpu.completed).toBe(1);

    const met = getExamStats('MET', legacy);
    expect(met.total).toBe(58);
    expect(met.completed).toBe(0);
    expect(met.started).toBe(0);

    const all = getAllChapterStats(legacy);
    expect(all.total).toBe(totalChapters);
    expect(all.completed).toBe(2);
    expect(all.theory).toBe(3);
  });

  it('ignores unknown legacy keys that do not belong to the 445 chapters', () => {
    const legacy: LegacyStore = {
      'COMMON::Physics::Kinematics': true,
      'JEEMAIN::Physics::Class 11::Not a real chapter': value({ theory: true, revision: true }),
      'JEE Main::Physics::Class 11::Kinematics': value({ theory: true, revision: true }),
    };
    expect(getAllChapterStats(legacy).started).toBe(0);
  });

  it('tracks JEE Main chapter progress separately from every legacy exam', () => {
    const jeeChapters = flatChaptersByExam.JEEMAIN;
    const legacy: LegacyStore = {
      [jeeChapters[0].key]: value({ theory: true, revision: true }),
      [jeeChapters[21].key]: value({ theory: true, pyq: 12 }),
      [flatChaptersByExam.KIITEE[0].key]: value({ theory: true, revision: true }),
    };
    const jee = getExamStats('JEEMAIN', legacy);
    expect(jee.total).toBe(67);
    expect(jee.completed).toBe(1);
    expect(jee.started).toBe(2);
    expect(jee.pyqQuestions).toBe(12);
    expect(jee.completionPct).toBeCloseTo((1 / 67) * 100);
    expect(getExamStats('KIITEE', legacy).completed).toBe(1);
    expect(getExamStats('KIITEE', legacy).started).toBe(1);
    expect(getExamStats('LPUNEST', legacy).started).toBe(0);
  });

  it('aggregates subject-wise and class-wise totals that add up to 445', () => {
    const legacy = store({
      [flatChaptersByExam.KIITEE.find((c) => c.subject === 'Physics')!.key]: { theory: true, revision: true },
      [flatChaptersByExam.GECET.find((c) => c.subject === 'Aptitude & Reasoning')!.key]: { theory: true, pyq: 4 },
    });
    const subjects = getSubjectStats(legacy);
    expect(subjects.map((row) => row.subject)).toEqual([
      'Physics',
      'Chemistry',
      'Mathematics',
      'English',
      'Aptitude & Reasoning',
    ]);
    expect(subjects.reduce((sum, row) => sum + row.stats.total, 0)).toBe(445);
    expect(subjects.find((row) => row.subject === 'Physics')!.stats.completed).toBe(1);
    expect(subjects.find((row) => row.subject === 'Aptitude & Reasoning')!.stats.pyqQuestions).toBe(4);

    const classes = getClassStats(legacy);
    expect(classes.map((row) => row.cls)).toEqual(['Class 11', 'Class 12']);
    expect(classes.reduce((sum, row) => sum + row.stats.total, 0)).toBe(445);
    expect(classes.every((row) => row.stats.total > 0)).toBe(true);
  });

  it('computes common-core PCM and foundation stats separately', () => {
    const items: CommonStore['items'] = {
      [commonPcm[0].id]: { ...value({ theory: true, revision: true, pyq: 4, pyqDone: true }), updatedAt: 1 },
      [commonPcm[1].id]: { ...value({ theory: true }), updatedAt: 1 },
    };
    const common: CommonStore = { version: 1, seededFromLegacy: true, items };
    const pcm = getCommonStats(commonPcm, common);
    expect(pcm.total).toBe(66);
    expect(pcm.completed).toBe(1);
    expect(pcm.theory).toBe(2);
    expect(pcm.pyqQuestions).toBe(4);

    const foundation = getCommonStats(
      allCommonTopics.filter((topic) => topic.stream === 'FOUNDATION'),
      common,
    );
    expect(foundation.total).toBe(12);
    expect(foundation.started).toBe(0);
  });
});

describe('priorities, targets and incomplete chapters', () => {
  it('only treats P1–P3 chapters as priority chapters', () => {
    expect(isPriorityChapter({ priority: { tier: 'P1' } as never })).toBe(true);
    expect(isPriorityChapter({ priority: { tier: 'P3' } as never })).toBe(true);
    expect(isPriorityChapter({ priority: { tier: 'P4' } as never })).toBe(false);
    expect(isPriorityChapter({ priority: null })).toBe(false);
    for (const chapter of allFlatChapters) {
      if (chapter.priority?.tier === 'P4') expect(isPriorityChapter(chapter)).toBe(false);
    }
  });

  it('sorts mapped common topics by descending priority score', () => {
    const chapter = allFlatChapters.find((c) => c.mappedCommonIds.length >= 2)!;
    const mapped = getMappedTopics(chapter);
    expect(mapped).toHaveLength(chapter.mappedCommonIds.length);
    for (let i = 1; i < mapped.length; i += 1) {
      expect(mapped[i - 1].priorityScore).toBeGreaterThanOrEqual(mapped[i].priorityScore);
    }
    expect(getMappedTopics(chapter, topicById).map((t) => t.id)).toEqual(mapped.map((t) => t.id));
  });

  it('lists incomplete chapters with missing steps, priority filtering and completion exclusion', () => {
    const priorityChapters = allFlatChapters.filter(isPriorityChapter);
    const empty = getIncompleteChapters({});
    expect(empty.length).toBe(priorityChapters.length);

    const first = priorityChapters[0];
    const second = priorityChapters.find((c) => c.exam === first.exam && c.key !== first.key)!;
    const legacy: LegacyStore = {
      [first.key]: value({ theory: true, revision: true }),
      [second.key]: value({ theory: true, pyq: 8, pyqDone: true }),
    };
    const rows = getIncompleteChapters(legacy, { priorityOnly: true });
    expect(rows.some((row) => row.key === first.key)).toBe(false);
    const row = rows.find((r) => r.key === second.key)!;
    expect(row.missing).toEqual(['Revision']);
    // Started chapters get a ranking boost and therefore float near the top.
    expect(rows.findIndex((r) => r.key === second.key)).toBeLessThan(priorityChapters.length);

    const examRows = getIncompleteChapters(legacy, { exam: first.exam, priorityOnly: false });
    expect(examRows.every((r) => r.exam === first.exam)).toBe(true);
    expect(examRows.length).toBe(flatChaptersByExam[first.exam].length - 1);
  });

  it('shows every missing step for untouched chapters', () => {
    const rows = getIncompleteChapters({}, { exam: 'MET' });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0].missing).toEqual(['Theory', 'PYQ practice', 'Revision']);
    expect(rows.every((r) => r.exam === 'MET')).toBe(true);
  });

  it('suggests upcoming targets from real unfinished priority chapters', () => {
    const targets = getUpcomingTargets({}, 3);
    expect(targets).toHaveLength(3);
    expect(targets.every((target) => !isCompleted(target.value))).toBe(true);
    expect(targets.every((target) => target.chapter.priority && target.chapter.priority.tier !== 'P4')).toBe(true);
    const scores = targets.map((target) => target.chapter.priority!.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));

    // Completed chapters never appear; starting one chapter surfaces it.
    const picked = targets[0].chapter;
    const started = store({ [picked.key]: { theory: true } });
    const next = getUpcomingTargets(started, 3);
    expect(next[0].chapter.key).toBe(picked.key);
    expect(next[0].missing).toEqual(['PYQ practice', 'Revision']);

    const legacy: LegacyStore = Object.fromEntries(
      allFlatChapters.filter(isPriorityChapter).map((c) => [c.key, value({ theory: true, revision: true })]),
    );
    expect(getUpcomingTargets(legacy, 3)).toEqual([]);
  });
});

describe('dates, streaks and activity', () => {
  it('formats local date keys and shifts days safely', () => {
    const date = new Date(2026, 11, 31, 23, 59);
    expect(toDateKey(date)).toBe('2026-12-31');
    expect(shiftDateKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDateKey('2027-03-01', -1)).toBe('2027-02-28');
    expect(parseDateKey('bad')).toBeNull();
    expect(parseDateKey('2026-12-19')?.getDate()).toBe(19);
  });

  it('counts current streak ending today, or yesterday when today is still empty', () => {
    const activity = { '2026-12-16': 2, '2026-12-17': 1, '2026-12-18': 4, '2026-12-19': 1 };
    expect(computeStreaks(activity, '2026-12-19')).toEqual({ current: 4, longest: 4, activeDays: 4 });
    expect(computeStreaks(activity, '2026-12-20')).toEqual({ current: 4, longest: 4, activeDays: 4 });
    expect(computeStreaks(activity, '2026-12-21')).toEqual({ current: 0, longest: 4, activeDays: 4 });
  });

  it('tracks longest streak independently of the current streak', () => {
    const activity = {
      '2026-11-01': 1,
      '2026-11-02': 1,
      '2026-11-03': 3,
      '2026-11-04': 1,
      '2026-11-05': 2,
      '2026-12-18': 1,
      '2026-12-19': 1,
    };
    expect(computeStreaks(activity, '2026-12-19')).toEqual({ current: 2, longest: 5, activeDays: 7 });
  });

  it('ignores zero, malformed and future activity entries', () => {
    const activity = { '2026-12-19': 1, '2026-12-20': 5, '2026-12-18': 0, bogus: 4, '2026-02-30': 2 };
    const info = computeStreaks(activity, '2026-12-19');
    expect(info.current).toBe(1);
    expect(info.longest).toBe(1);
    expect(info.activeDays).toBe(1);
    expect(computeStreaks({}, '2026-12-19')).toEqual({ current: 0, longest: 0, activeDays: 0 });
  });

  it('builds a sequential 28-day heatmap ending today', () => {
    const days = getRecentDays({ '2026-12-19': 3, '2026-12-01': 1 }, '2026-12-19', 28);
    expect(days).toHaveLength(28);
    expect(days[0].dateKey).toBe('2026-11-22');
    expect(days[27]).toEqual({ dateKey: '2026-12-19', count: 3 });
    expect(days.find((d) => d.dateKey === '2026-12-01')?.count).toBe(1);
    expect(days.filter((d) => d.count > 0)).toHaveLength(2);
  });

  it('formats relative timestamps', () => {
    const now = new Date(2026, 11, 19, 12, 0, 0).getTime();
    expect(formatRelativeTime(0, now)).toBe('—');
    expect(formatRelativeTime(now - 10_000, now)).toBe('just now');
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('5m ago');
    expect(formatRelativeTime(now - 3 * 3600_000, now)).toBe('3h ago');
    expect(formatRelativeTime(now - 2 * 86400_000, now)).toBe('2d ago');
    expect(formatRelativeTime(now - 20 * 86400_000, now)).toMatch(/\d/);
  });
});
