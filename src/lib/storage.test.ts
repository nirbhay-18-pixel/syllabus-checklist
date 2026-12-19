import { describe, expect, it } from 'vitest';
import { EXAM_CODES, allCommonTopics, allFlatChapters, commonFoundation, commonPcm, flatChaptersByExam, topicById } from './data';
import {
  APP_BACKUP_ID,
  APP_BACKUP_VERSION,
  RECENT_LIMIT,
  STORAGE_KEYS,
  backupFilename,
  buildBackup,
  countStateProgress,
  createMemoryStorage,
  defaultMeta,
  loadOrbitState,
  parseBackupFile,
  persistState,
  resetAllProgress,
  resetExamProgress,
  seedCommonFromLegacy,
  setSettings,
  updateChapter,
  updateCommonTopic,
  type StorageLike,
} from './storage';
import type { CommonTopic, ExamCode, LegacyStore, LegacyValue, OrbitState } from './types';

function value(patch: Partial<LegacyValue> = {}): LegacyValue {
  return { theory: false, pyq: 0, pyqDone: false, revision: false, ...patch };
}

const KINEMATICS_LEGACY_KEY = 'COMMON::Physics::Kinematics'; // maps to p11-02 and p11-03
const KINEMATICS_TOPICS = [
  topicById['p11-02'],
  topicById['p11-03'],
] as CommonTopic[];
const SINGLE_TOPIC = topicById['p11-01'];

function baseState(now = 1_800_000_000_000): OrbitState {
  return { legacy: {}, common: seedCommonFromLegacy({}, now), meta: defaultMeta('KIITEE') };
}

function legacyState(): { state: OrbitState; legacyKey: string; lpuKey: string; metKey: string } {
  const kiitee = flatChaptersByExam.KIITEE[0];
  const lpu = flatChaptersByExam.LPUNEST[0];
  const met = flatChaptersByExam.MET[0];
  const legacy: LegacyStore = {
    [kiitee.key]: value({ theory: true, revision: true, pyq: 12, pyqDone: true }),
    [lpu.key]: value({ theory: true, pyq: 4 }),
    [KINEMATICS_LEGACY_KEY]: true,
    'COMMON::Physics::Units and Measurements': true,
  };
  const state: OrbitState = {
    legacy,
    common: seedCommonFromLegacy(legacy, 1000),
    meta: defaultMeta('KIITEE'),
  };
  return { state, legacyKey: kiitee.key, lpuKey: lpu.key, metKey: met.key };
}

describe('loading, migration and persistence', () => {
  it('starts clean with no fake progress when storage is empty', () => {
    const storage = createMemoryStorage();
    const state = loadOrbitState(storage, 5000);
    expect(state.legacy).toEqual({});
    expect(state.common).toEqual({ version: 1, seededFromLegacy: true, items: {} });
    expect(state.meta).toEqual(defaultMeta('KIITEE'));
    expect(state.meta.activity).toEqual({});
    expect(state.meta.recent).toEqual([]);
    expect(state.meta.lastStudied).toBeNull();
    const dump = storage.dump();
    expect(JSON.parse(dump[STORAGE_KEYS.common])).toEqual(state.common);
    expect(JSON.parse(dump[STORAGE_KEYS.meta])).toEqual(state.meta);
  });

  it('works without storage (private mode) and returns defaults', () => {
    const state = loadOrbitState(null, 5000);
    expect(state.legacy).toEqual({});
    expect(state.common.items).toEqual({});
    expect(persistState(null, state)).toBe(false);
  });

  it('seeds the detailed checklist from legacy COMMON:: booleans without editing the legacy key', () => {
    const legacy: LegacyStore = {
      'COMMON::Physics::Units and Measurements': true,
      'COMMON::Physics::Kinematics': true,
      'COMMON::Physics::Laws of Motion': false,
      'KIITEE::Physics::Class 11::Units and Measurements': value({ theory: true, revision: true }),
    };
    const rawLegacy = JSON.stringify(legacy);
    const storage = createMemoryStorage({ [STORAGE_KEYS.legacy]: rawLegacy });
    const state = loadOrbitState(storage, 5000);

    expect(storage.getItem(STORAGE_KEYS.legacy)).toBe(rawLegacy);
    expect(state.common.seededFromLegacy).toBe(true);
    const seededIds = Object.keys(state.common.items).sort();
    expect(seededIds).toEqual(['p11-01', 'p11-02', 'p11-03'].sort());
    for (const id of seededIds) {
      expect(state.common.items[id]).toEqual({
        theory: true,
        pyq: 0,
        pyqDone: false,
        revision: true,
        updatedAt: 5000,
      });
    }
    expect(state.common.items['p11-04']).toBeUndefined();
    // Legacy progress itself is preserved verbatim.
    expect(state.legacy['KIITEE::Physics::Class 11::Units and Measurements']).toEqual(value({ theory: true, revision: true }));
    // The new detailed store was written so it will not be reseeded later.
    expect(JSON.parse(storage.dump()[STORAGE_KEYS.common]).seededFromLegacy).toBe(true);
  });

  it('never reseeds an existing detailed common store, even if legacy booleans change', () => {
    const existing = {
      version: 1,
      seededFromLegacy: true,
      items: { 'p11-01': { theory: true, pyq: 3, pyqDone: false, revision: false, updatedAt: 42 } },
    };
    const storage = createMemoryStorage({
      [STORAGE_KEYS.legacy]: JSON.stringify({
        'COMMON::Physics::Units and Measurements': true,
        'COMMON::Physics::Kinematics': true,
      }),
      [STORAGE_KEYS.common]: JSON.stringify(existing),
    });
    const state = loadOrbitState(storage, 9999);
    expect(state.common.items).toEqual(existing.items);
    expect(JSON.parse(storage.dump()[STORAGE_KEYS.common])).toEqual(existing);
  });

  it('recovers gracefully from corrupted JSON and malformed meta', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEYS.legacy]: '{not json',
      [STORAGE_KEYS.common]: '{"version": 1, "items": []}',
      [STORAGE_KEYS.meta]: JSON.stringify({
        version: 1,
        activity: { '2026-12-19': 2, '2026-12-18': 0, 'bad-key': 5, '2026-12-17': '3' },
        recent: [
          { id: 'chapter:a', kind: 'chapter', exam: 'MET', key: 'MET::x', title: 'Valid', context: 'ctx' },
          { id: 'chapter:b', kind: 'chapter', exam: 'FAKE', key: 'x', title: 'Bad exam', context: 'ctx' },
          { id: 'common:c', kind: 'common', topicId: 'p11-01', title: 'Topic', context: 'ctx' },
          { id: 'bad', kind: 'chapter', title: 'Missing refs', context: 'ctx' },
          'nonsense',
        ],
        lastStudied: { id: 'chapter:a', kind: 'chapter', exam: 'MET', key: 'MET::x', title: 'Valid', context: 'ctx', timestamp: 123 },
        settings: { lastExam: 'INVALID', graphics: 'ultra' },
      }),
    });
    const state = loadOrbitState(storage, 1000);
    expect(state.legacy).toEqual({});
    expect(state.common).toEqual({ version: 1, seededFromLegacy: true, items: {} });
    expect(state.meta.settings).toEqual({ lastExam: 'KIITEE', graphics: 'auto' });
    expect(state.meta.activity).toEqual({ '2026-12-19': 2 });
    expect(state.meta.recent.map((entry) => entry.id)).toEqual(['chapter:a', 'common:c']);
    expect(state.meta.lastStudied?.timestamp).toBe(123);
  });

  it('preserves an existing last-exam selection and valid graphics setting', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEYS.meta]: JSON.stringify({
        version: 1,
        activity: {},
        recent: [],
        lastStudied: null,
        settings: { lastExam: 'MET', graphics: 'static' },
      }),
    });
    const state = loadOrbitState(storage, 1000);
    expect(state.meta.settings).toEqual({ lastExam: 'MET', graphics: 'static' });
  });

  it('round-trips through persistState and loadOrbitState', () => {
    const { state } = legacyState();
    const next = updateChapter(state, 'KIITEE', flatChaptersByExam.KIITEE[0], { pyq: 15 }, 9000);
    const storage = createMemoryStorage();
    expect(persistState(storage, next)).toBe(true);
    const reloaded = loadOrbitState(storage, 10000);
    expect(reloaded).toEqual(next);
    expect(Object.keys(storage.dump()).sort()).toEqual(
      [STORAGE_KEYS.common, STORAGE_KEYS.legacy, STORAGE_KEYS.meta].sort(),
    );
  });

  it('does not create the legacy key while persisting a clean, empty first visit', () => {
    const storage = createMemoryStorage();
    const state = loadOrbitState(storage, 5000);
    expect(persistState(storage, state)).toBe(true);
    expect(storage.getItem(STORAGE_KEYS.legacy)).toBeNull();
    expect(Object.keys(storage.dump()).sort()).toEqual([STORAGE_KEYS.common, STORAGE_KEYS.meta].sort());

    // As soon as chapter progress exists, the legacy-schema key is written.
    const chapter = flatChaptersByExam.KIITEE[0];
    const next = updateChapter(state, 'KIITEE', chapter, { theory: true }, 6000);
    expect(persistState(storage, next)).toBe(true);
    expect(JSON.parse(storage.getItem(STORAGE_KEYS.legacy) || '{}')[chapter.key]).toEqual({
      theory: true,
      pyq: 0,
      pyqDone: false,
      revision: false,
    });
  });

  it('reports a failed write without throwing when storage quota is exceeded', () => {
    const broken: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    expect(persistState(broken, baseState())).toBe(false);
    const state = loadOrbitState(broken, 100);
    expect(state.common.items).toEqual({});
    expect(state.meta.activity).toEqual({});
  });
});

describe('chapter updates', () => {
  it('writes the legacy schema under the exact legacy chapter key', () => {
    const state = baseState();
    const chapter = flatChaptersByExam.KIITEE[0];
    const next = updateChapter(state, 'KIITEE', chapter, { theory: true, pyq: '12' as unknown as number, pyqDone: true }, 1_000);
    expect(next.legacy[chapter.key]).toEqual({ theory: true, pyq: 12, pyqDone: true, revision: false });
    expect(state.legacy[chapter.key]).toBeUndefined();
    expect(next.common).toBe(state.common);
  });

  it('marks a chapter complete only after both theory and revision', () => {
    const state = baseState();
    const chapter = flatChaptersByExam.CUCET[0];
    let next = updateChapter(state, 'CUCET', chapter, { theory: true }, 1_000);
    expect(countStateProgress(next).completed).toBe(0);
    next = updateChapter(next, 'CUCET', chapter, { revision: true }, 2_000);
    expect(countStateProgress(next).completed).toBe(1);
    next = updateChapter(next, 'CUCET', chapter, { theory: false }, 3_000);
    expect(countStateProgress(next).completed).toBe(0);
  });

  it('returns the same state reference when nothing actually changes', () => {
    const state = baseState();
    const chapter = flatChaptersByExam.MET[0];
    const changed = updateChapter(state, 'MET', chapter, { theory: true, pyq: 5 }, 1000);
    const again = updateChapter(changed, 'MET', chapter, { theory: true, pyq: 5 }, 2000);
    expect(again).toBe(changed);
    const emptyPatch = updateChapter(changed, 'MET', chapter, {}, 3000);
    expect(emptyPatch).toBe(changed);
    // The untouched chapter is also a no-op.
    expect(updateChapter(changed, 'MET', flatChaptersByExam.MET[1], {}, 3000)).toBe(changed);
  });

  it('records daily activity, recent items and last-studied metadata on each real edit', () => {
    const state = baseState();
    const chapterA = flatChaptersByExam.KIITEE[0];
    const chapterB = flatChaptersByExam.LPUNEST[0];
    const dayOne = new Date(2026, 11, 18, 10, 0, 0).getTime();
    const dayTwo = new Date(2026, 11, 19, 9, 0, 0).getTime();

    let next = updateChapter(state, 'KIITEE', chapterA, { theory: true }, dayOne);
    next = updateChapter(next, 'LPUNEST', chapterB, { pyq: 3 }, dayOne + 60_000);
    next = updateChapter(next, 'KIITEE', chapterA, { theory: false }, dayOne + 120_000);
    expect(next.meta.activity).toEqual({ '2026-12-18': 3 });
    expect(next.meta.recent.map((entry) => entry.id)).toEqual([
      `chapter:${chapterA.key}`,
      `chapter:${chapterB.key}`,
    ]);
    expect(next.meta.recent[0]).toMatchObject({
      kind: 'chapter',
      exam: 'KIITEE',
      key: chapterA.key,
      title: chapterA.title,
      context: 'Class 11 · Physics · KIITEE',
    });
    expect(next.meta.lastStudied).toMatchObject({
      id: `chapter:${chapterA.key}`,
      exam: 'KIITEE',
      key: chapterA.key,
      timestamp: dayOne + 120_000,
    });

    next = updateChapter(next, 'LPUNEST', chapterB, { pyq: 4 }, dayTwo);
    expect(next.meta.activity).toEqual({ '2026-12-18': 3, '2026-12-19': 1 });
    // Re-editing moves an item to the front without duplicating it.
    expect(next.meta.recent.map((entry) => entry.id)).toEqual([
      `chapter:${chapterB.key}`,
      `chapter:${chapterA.key}`,
    ]);
    expect(next.meta.lastStudied?.timestamp).toBe(dayTwo);
  });

  it('caps recent history at 24 unique items', () => {
    let state = baseState();
    let now = 1_000_000;
    for (let i = 0; i < 30; i += 1) {
      const chapter = allFlatChapters[i];
      state = updateChapter(state, chapter.exam, chapter, { pyq: i + 1 }, now);
      now += 1000;
    }
    expect(state.meta.recent).toHaveLength(RECENT_LIMIT);
    expect(new Set(state.meta.recent.map((entry) => entry.id)).size).toBe(RECENT_LIMIT);
    expect(state.meta.recent[0].key).toBe(allFlatChapters[29].key);
    expect(state.meta.recent[RECENT_LIMIT - 1].key).toBe(allFlatChapters[6].key);
  });
});

describe('common core checklist updates and legacy sync', () => {
  it('stores PYQ counts and completion flags on the detailed checklist item', () => {
    const state = baseState();
    const next = updateCommonTopic(state, SINGLE_TOPIC, { theory: true, pyq: 12 }, 5000);
    expect(next.common.items[SINGLE_TOPIC.id]).toEqual({
      theory: true,
      pyq: 12,
      pyqDone: false,
      revision: false,
      updatedAt: 5000,
    });
    expect(next.meta.recent[0]).toMatchObject({
      id: `common:${SINGLE_TOPIC.id}`,
      kind: 'common',
      topicId: SINGLE_TOPIC.id,
      title: SINGLE_TOPIC.name,
      context: 'Class 11 · Physics · Common core',
    });
    expect(next.meta.lastStudied?.kind).toBe('common');
    expect(Object.values(next.meta.activity)).toEqual([1]);
  });

  it('sets a legacy COMMON:: flag to true only when every linked topic is complete', () => {
    const state = baseState();
    const [first, second] = KINEMATICS_TOPICS;
    expect(first.legacyKeys).toContain(KINEMATICS_LEGACY_KEY);
    expect(second.legacyKeys).toContain(KINEMATICS_LEGACY_KEY);

    let next = updateCommonTopic(state, first, { theory: true, revision: true }, 1000);
    expect(next.common.items[first.id].theory && next.common.items[first.id].revision).toBe(true);
    // Second linked topic is still incomplete → flag must not be true.
    expect(next.legacy[KINEMATICS_LEGACY_KEY]).not.toBe(true);

    next = updateCommonTopic(next, second, { theory: true, revision: true }, 2000);
    expect(next.legacy[KINEMATICS_LEGACY_KEY]).toBe(true);

    // Unchecking revision on one linked topic flips the legacy flag back to false.
    next = updateCommonTopic(next, second, { revision: false }, 3000);
    expect(next.legacy[KINEMATICS_LEGACY_KEY]).toBe(false);
    // Chapter keys remain untouched.
    expect(Object.keys(next.legacy).every((key) => key.startsWith('COMMON::') || key.includes('::'))).toBe(true);
    expect(next.legacy['KIITEE::Physics::Class 11::Units and Measurements']).toBeUndefined();
  });

  it('does not invent a legacy key when a multi-topic group is only partially done', () => {
    const state = baseState();
    const next = updateCommonTopic(state, KINEMATICS_TOPICS[0], { theory: true, revision: true }, 1000);
    expect(KINEMATICS_LEGACY_KEY in next.legacy).toBe(false);
  });

  it('sets a single-topic legacy flag directly and preserves unrelated legacy keys', () => {
    const state = baseState();
    const stateWithLegacy: OrbitState = {
      ...state,
      legacy: { 'COMMON::Physics::Laws of Motion': true, 'COMMON::Physics::Work, Energy and Power': false },
    };
    const next = updateCommonTopic(stateWithLegacy, SINGLE_TOPIC, { theory: true, revision: true }, 1000);
    expect(next.legacy['COMMON::Physics::Units and Measurements']).toBe(true);
    expect(next.legacy['COMMON::Physics::Laws of Motion']).toBe(true);
    expect(next.legacy['COMMON::Physics::Work, Energy and Power']).toBe(false);
  });

  it('writes foundation items without touching legacy common flags', () => {
    const state = baseState();
    const topic = commonFoundation[0];
    const next = updateCommonTopic(state, topic, { theory: true, pyq: 5, pyqDone: true, revision: true }, 777);
    expect(next.common.items[topic.id]).toEqual({
      theory: true,
      pyq: 5,
      pyqDone: true,
      revision: true,
      updatedAt: 777,
    });
    expect(next.legacy).toEqual({});
    expect(next.meta.recent[0].context).toMatch(/Foundation$/);
  });

  it('is a no-op when a common patch does not change anything', () => {
    const state = baseState();
    const changed = updateCommonTopic(state, SINGLE_TOPIC, { pyq: 2 }, 1000);
    expect(updateCommonTopic(changed, SINGLE_TOPIC, { pyq: 2 }, 2000)).toBe(changed);
    expect(updateCommonTopic(changed, SINGLE_TOPIC, {}, 2000)).toBe(changed);
  });

  it('counts common progress separately for PCM and foundation', () => {
    const state = baseState();
    let next = updateCommonTopic(state, commonPcm[0], { theory: true, revision: true }, 1000);
    next = updateCommonTopic(next, commonFoundation[0], { theory: true, pyq: 6, pyqDone: true, revision: true }, 2000);
    const summary = countStateProgress(next);
    expect(summary.commonTotal).toBe(78);
    expect(summary.commonCompleted).toBe(2);
    expect(summary.chapters).toBe(445);
  });

  it('links legacy common keys only to valid PCM topics', () => {
    for (const topic of commonPcm) {
      expect(Array.isArray(topic.legacyKeys)).toBe(true);
      expect(topic.legacyKeys.every((key) => key.startsWith('COMMON::'))).toBe(true);
    }
    // 62 of the 66 PCM topics exist in the legacy 45-key checklist; the other 4 are new additions.
    expect(commonPcm.filter((topic) => topic.legacyKeys.length > 0)).toHaveLength(62);
    expect(new Set(commonPcm.flatMap((topic) => topic.legacyKeys)).size).toBe(45);
    for (const topic of commonFoundation) {
      expect(topic.legacyKeys).toEqual([]);
    }
  });
});

describe('settings, reset and backup', () => {
  it('updates settings immutably and ignores invalid values', () => {
    const state = baseState();
    const next = setSettings(state, { lastExam: 'AEEE' });
    expect(next.meta.settings.lastExam).toBe('AEEE');
    expect(next.meta.settings.graphics).toBe('auto');
    expect(setSettings(next, { lastExam: 'AEEE' })).toBe(next);
    expect(setSettings(next, { lastExam: 'BOGUS' as ExamCode }).meta.settings.lastExam).toBe('AEEE');
    const staticNext = setSettings(next, { graphics: 'static' });
    expect(staticNext.meta.settings).toEqual({ lastExam: 'AEEE', graphics: 'static' });
    expect(setSettings(staticNext, { graphics: 'ultra' as never }).meta.settings.graphics).toBe('static');
  });

  it('resets only the selected exam and leaves other exams and common core untouched', () => {
    const { state, legacyKey, lpuKey, metKey } = legacyState();
    let next = updateChapter(state, 'MET', flatChaptersByExam.MET[0], { theory: true }, 5000);
    next = updateCommonTopic(next, SINGLE_TOPIC, { theory: true, pyq: 4 }, 6000);

    const beforeKeys = Object.keys(next.legacy).sort();
    const reset = resetExamProgress(next, 'KIITEE');
    expect(reset.legacy[legacyKey]).toBeUndefined();
    expect(reset.legacy[lpuKey]).toBeDefined();
    expect(reset.legacy[metKey]).toBeDefined();
    expect(reset.legacy[KINEMATICS_LEGACY_KEY]).toBe(true);
    expect(reset.common).toBe(next.common);
    expect(reset.meta.activity).toEqual(next.meta.activity);
    expect(reset.meta.recent.some((entry) => entry.kind === 'chapter' && entry.exam === 'KIITEE')).toBe(false);
    expect(reset.meta.recent.some((entry) => entry.kind === 'common')).toBe(true);
    const removed = beforeKeys.filter((key) => !(key in reset.legacy));
    expect(removed.every((key) => key.startsWith('KIITEE::'))).toBe(true);
    expect(removed.length).toBeGreaterThan(0);
  });

  it('resets JEE Main progress without touching the six legacy exams or common core', () => {
    const { state, legacyKey, lpuKey } = legacyState();
    const jeeChapter = flatChaptersByExam.JEEMAIN[0];
    const jeeOther = flatChaptersByExam.JEEMAIN[24];
    let next = updateChapter(state, 'JEEMAIN', jeeChapter, { theory: true, revision: true, pyq: 8 }, 7000);
    next = updateChapter(next, 'JEEMAIN', jeeOther, { theory: true }, 7100);
    next = updateCommonTopic(next, SINGLE_TOPIC, { pyq: 4, pyqDone: true }, 7200);

    const reset = resetExamProgress(next, 'JEEMAIN');
    expect(reset.legacy[jeeChapter.key]).toBeUndefined();
    expect(reset.legacy[jeeOther.key]).toBeUndefined();
    expect(Object.keys(reset.legacy).some((key) => key.startsWith('JEEMAIN::'))).toBe(false);
    expect(reset.legacy[legacyKey]).toBeDefined();
    expect(reset.legacy[lpuKey]).toBeDefined();
    expect(reset.common).toBe(next.common);
    expect(reset.meta.lastStudied).toEqual(next.meta.lastStudied);
    expect(reset.meta.lastStudied?.kind).toBe('common');
    expect(reset.meta.recent.some((entry) => entry.exam === 'JEEMAIN' && entry.kind === 'chapter')).toBe(false);
    expect(reset.meta.recent.some((entry) => entry.kind === 'common')).toBe(true);
    expect(Object.keys(next.legacy).filter((key) => key.startsWith('JEEMAIN::'))).toHaveLength(2);

    // When the last-studied chapter belongs to JEE Main, resetting it clears the marker.
    const jeeOnly = updateChapter(baseState(), 'JEEMAIN', jeeChapter, { theory: true }, 8000);
    expect(resetExamProgress(jeeOnly, 'JEEMAIN').meta.lastStudied).toBeNull();
    expect(resetExamProgress(jeeOnly, 'MET')).toBe(jeeOnly);
  });

  it('returns the same state when resetting an exam with no saved progress', () => {
    const { state } = legacyState();
    const reset = resetExamProgress(state, 'MET');
    expect(reset).toBe(state);
  });

  it('clears the last-studied marker only when it belonged to the reset exam', () => {
    const { state } = legacyState();
    let next = updateChapter(state, 'GECET', flatChaptersByExam.GECET[0], { theory: true }, 5000);
    next = updateChapter(next, 'GECET', flatChaptersByExam.GECET[1], { theory: true }, 6000);
    const afterReset = resetExamProgress(next, 'GECET');
    expect(afterReset.meta.lastStudied).toBeNull();
    expect(afterReset.meta.recent.some((entry) => entry.exam === 'GECET' && entry.kind === 'chapter')).toBe(false);

    const lastStayed = resetExamProgress(next, 'AEEE');
    expect(lastStayed.meta.lastStudied?.exam).toBe('GECET');
  });

  it('resetAllProgress returns an empty, honest state', () => {
    const { state } = legacyState();
    const cleared = resetAllProgress(state);
    expect(cleared.legacy).toEqual({});
    expect(cleared.common).toEqual({ version: 1, seededFromLegacy: true, items: {} });
    expect(cleared.meta.activity).toEqual({});
    expect(cleared.meta.recent).toEqual([]);
    expect(cleared.meta.lastStudied).toBeNull();
    expect(cleared.meta.settings.lastExam).toBe('KIITEE');
  });

  it('builds an ORBIT backup envelope with the documented version and filename', () => {
    const { state } = legacyState();
    const now = new Date(2026, 11, 19, 14, 30).getTime();
    const backup = buildBackup(state, now);
    expect(backup.app).toBe(APP_BACKUP_ID);
    expect(backup.version).toBe(APP_BACKUP_VERSION);
    expect(backup.exportedAt).toBe(new Date(now).toISOString());
    expect(backup.data.legacy).toBe(state.legacy);
    expect(backup.data.common).toBe(state.common);
    expect(backup.data.meta).toBe(state.meta);
    expect(backupFilename(now)).toBe('orbit-progress-2026-12-19.json');
  });
});

describe('importing backups', () => {
  it('round-trips a full ORBIT backup', () => {
    const { state } = legacyState();
    let next = updateChapter(state, 'AEEE', flatChaptersByExam.AEEE[0], { theory: true, pyq: 9, pyqDone: true }, 7000);
    next = updateCommonTopic(next, SINGLE_TOPIC, { theory: true, pyq: 4, pyqDone: true, revision: true }, 8000);
    next = setSettings(next, { lastExam: 'CUCET', graphics: 'static' });
    const json = JSON.stringify(buildBackup(next, 9000));
    const parsed = parseBackupFile(json, 10_000, defaultMeta('MET').settings);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.kind).toBe('orbit');
    expect(parsed.state).toEqual(next);
    expect(parsed.summary).toMatch(/ORBIT backup restored/);
    expect(parsed.summary).toMatch(/1\/445 chapters complete/);
  });

  it('accepts a legacy flat backup with chapter objects and true/false COMMON flags', () => {
    const legacy: LegacyStore = {
      'KIITEE::Physics::Class 11::Units and Measurements': value({ theory: true, revision: true, pyq: 10, pyqDone: true }),
      'MET::Mathematics::Class 12::Probability and Statistics': value({ theory: true, pyq: 3 }),
      'COMMON::Physics::Units and Measurements': true,
      [KINEMATICS_LEGACY_KEY]: true,
      'COMMON::Physics::Laws of Motion': false,
    };
    const parsed = parseBackupFile(JSON.stringify(legacy), 4242, { lastExam: 'MET', graphics: 'static' });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.kind).toBe('legacy');
    expect(parsed.state.legacy).toEqual(legacy);
    expect(parsed.state.legacy).not.toBe(legacy);
    expect(parsed.state.meta.settings).toEqual({ lastExam: 'MET', graphics: 'static' });
    expect(parsed.state.meta.activity).toEqual({});
    expect(parsed.state.meta.recent).toEqual([]);
    expect(parsed.state.meta.lastStudied).toBeNull();
    expect(Object.keys(parsed.state.common.items).sort()).toEqual(['p11-01', 'p11-02', 'p11-03'].sort());
    for (const id of ['p11-01', 'p11-02', 'p11-03']) {
      expect(parsed.state.common.items[id]).toEqual({
        theory: true,
        pyq: 0,
        pyqDone: false,
        revision: true,
        updatedAt: 4242,
      });
    }
    expect(parsed.summary).toMatch(/Legacy backup restored/);
    expect(parsed.summary).toMatch(/1\/445 chapters complete/);
  });

  it('accepts an empty legacy object as a valid empty backup', () => {
    const parsed = parseBackupFile('{}', 123);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.kind).toBe('legacy');
    expect(parsed.state.legacy).toEqual({});
    expect(parsed.state.common.items).toEqual({});
  });

  it('rejects malformed, unsupported or oversized files with clear error messages', () => {
    const cases: Array<[string, RegExp]> = [
      ['', /empty/i],
      ['   ', /empty/i],
      ['{bad json', /not valid JSON/i],
      ['[]', /expected a JSON object/i],
      ['"text"', /expected a JSON object/i],
      ['null', /expected a JSON object/i],
      ['42', /expected a JSON object/i],
      [JSON.stringify({ 'KIITEE::Physics::Class 11::Kinematics': 5 }), /legacy progress objects/i],
      [JSON.stringify({ 'KIITEE::Physics::Class 11::Kinematics': null }), /legacy progress objects/i],
      [JSON.stringify({ app: 'SOMETHING', version: 1, data: {} }), /unrecognised app/i],
      [JSON.stringify({ app: 'ORBIT', version: 2, data: {} }), /version/i],
      [JSON.stringify({ app: 'ORBIT', version: 1, data: {} }), /missing legacy, common or meta/i],
      [
        JSON.stringify({ app: 'ORBIT', version: 1, data: { legacy: {}, common: { version: 1, items: [] }, meta: {} } }),
        /common checklist data is malformed/i,
      ],
      [JSON.stringify({ pad: 'x'.repeat(8_000_001) }), /too large/i],
    ];
    for (const [text, pattern] of cases) {
      const parsed = parseBackupFile(text, 1);
      expect(parsed.ok, text.slice(0, 60)).toBe(false);
      if (!parsed.ok) expect(parsed.error).toMatch(pattern);
    }
  });

  it('normalizes unusual values inside an ORBIT backup instead of trusting them blindly', () => {
    const backup = {
      app: 'ORBIT',
      version: 1,
      exportedAt: '2026-12-19T00:00:00.000Z',
      data: {
        legacy: {
          [flatChaptersByExam.KIITEE[0].key]: { theory: true, pyq: -4, pyqDone: 'yes', revision: true, junk: true },
        },
        common: {
          version: 1,
          seededFromLegacy: false,
          items: {
            'p11-01': { theory: true, pyq: '7', pyqDone: false, revision: true, updatedAt: 5 },
            bogus: 'not-an-object',
          },
        },
        meta: {
          version: 1,
          activity: { '2026-12-19': 2, extra: 1 },
          recent: [{ id: 'common:p11-01', kind: 'common', topicId: 'p11-01', title: 'Units', context: 'ctx' }],
          lastStudied: null,
          settings: { lastExam: 'MET', graphics: 'nonsense' },
        },
      },
    };
    const parsed = parseBackupFile(JSON.stringify(backup), 1);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.state.common.seededFromLegacy).toBe(false);
    expect(parsed.state.common.items['p11-01'].pyq).toBe(7);
    expect(parsed.state.common.items.bogus).toBeUndefined();
    expect(parsed.state.meta.settings).toEqual({ lastExam: 'MET', graphics: 'auto' });
    expect(parsed.state.meta.activity).toEqual({ '2026-12-19': 2 });
    expect(parsed.state.meta.recent).toHaveLength(1);
    expect(countStateProgress(parsed.state)).toMatchObject({ completed: 1, commonCompleted: 1 });
  });

  it('imported ORBIT state persists and reloads without reseeding', () => {
    const storage = createMemoryStorage();
    const { state } = legacyState();
    const parsed = parseBackupFile(JSON.stringify(buildBackup(state, 1000)), 2000);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(persistState(storage, parsed.state)).toBe(true);
    const reloaded = loadOrbitState(storage, 3000);
    expect(reloaded.legacy).toEqual(state.legacy);
    expect(reloaded.common.items).toEqual(state.common.items);
    expect(reloaded.meta).toEqual(state.meta);
  });

  it('covers every exam code in the generated data, including JEE Main', () => {
    expect(EXAM_CODES).toHaveLength(7);
    expect(EXAM_CODES[EXAM_CODES.length - 1]).toBe('JEEMAIN');
    expect(EXAM_CODES.every((code) => flatChaptersByExam[code].length > 0)).toBe(true);
    expect(flatChaptersByExam.JEEMAIN).toHaveLength(67);
    expect(allCommonTopics.length).toBe(commonPcm.length + commonFoundation.length);
  });
});
