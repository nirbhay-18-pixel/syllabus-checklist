import legacyCommonMapJson from '../data/legacy-common-map.json';
import { allCommonTopics, allFlatChapters, examByCode, totalChapters } from './data';
import {
  formatPercent,
  getChapterValue,
  getCommonItem,
  getExamStats,
  isCompleted,
  normalizeCommonItem,
  normalizeLegacyValue,
  sanitizeCount,
  toDateKey,
} from './stats';
import type {
  CommonItem,
  CommonStore,
  CommonTopic,
  ExamCode,
  FlatChapter,
  LastStudied,
  LegacyStore,
  LegacyValue,
  OrbitMeta,
  OrbitSettings,
  OrbitState,
  RecentEntry,
} from './types';

/** Legacy key and schema are preserved exactly. New data lives in two separate ORBIT keys. */
export const STORAGE_KEYS = {
  legacy: 'engEntranceTracker2027',
  common: 'orbitCommonCore2027',
  meta: 'orbitMeta2027',
} as const;

export const APP_BACKUP_ID = 'ORBIT';
export const APP_BACKUP_VERSION = 1;
export const RECENT_LIMIT = 24;

const legacyCommonMap = legacyCommonMapJson as Record<string, string[]>;
const EXAM_LIST = Object.keys(examByCode) as ExamCode[];

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & { dump(): Record<string, string> } {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? (data.get(key) as string) : null),
    setItem: (key, value) => {
      data.set(key, String(value));
    },
    removeItem: (key) => {
      data.delete(key);
    },
    dump: () => Object.fromEntries(data.entries()),
  };
}

export function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    /* Storage can be blocked in privacy modes; ORBIT still runs in-memory. */
  }
  return null;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isExamCode(value: unknown): value is ExamCode {
  return typeof value === 'string' && (EXAM_LIST as string[]).includes(value);
}

function readJson(storage: StorageLike | null, key: string): unknown {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function defaultSettings(lastExam: ExamCode = 'KIITEE'): OrbitSettings {
  return { lastExam, graphics: 'auto' };
}

export function defaultMeta(lastExam: ExamCode = 'KIITEE'): OrbitMeta {
  return {
    version: 1,
    activity: {},
    recent: [],
    lastStudied: null,
    settings: defaultSettings(lastExam),
  };
}

export function deriveCommonItemsFromLegacy(legacy: LegacyStore, now: number = Date.now()): Record<string, CommonItem> {
  const items: Record<string, CommonItem> = {};
  for (const [legacyKey, topicIds] of Object.entries(legacyCommonMap)) {
    if (legacy[legacyKey] !== true) continue;
    for (const id of topicIds) {
      items[id] = {
        theory: true,
        pyq: items[id]?.pyq ?? 0,
        pyqDone: items[id]?.pyqDone ?? false,
        revision: true,
        updatedAt: items[id]?.updatedAt ?? now,
      };
    }
  }
  return items;
}

export function seedCommonFromLegacy(legacy: LegacyStore, now: number = Date.now()): CommonStore {
  return {
    version: 1,
    seededFromLegacy: true,
    items: deriveCommonItemsFromLegacy(legacy, now),
  };
}

function isCommonStoreShape(raw: unknown): raw is CommonStore {
  return isPlainObject(raw) && isPlainObject(raw.items) && (raw.version === 1 || raw.version === undefined);
}

export function normalizeCommonStore(raw: unknown, now: number = Date.now()): CommonStore {
  if (!isCommonStoreShape(raw)) return { version: 1, seededFromLegacy: true, items: {} };
  const items: Record<string, CommonItem> = {};
  for (const [id, value] of Object.entries(raw.items)) {
    if (isPlainObject(value)) items[id] = normalizeCommonItem(value);
  }
  void now;
  return { version: 1, seededFromLegacy: raw.seededFromLegacy === true, items };
}

function normalizeActivity(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isPlainObject(raw)) return out;
  for (const [key, value] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    const count = typeof value === 'number' ? Math.floor(value) : 0;
    if (Number.isFinite(count) && count > 0) out[key] = count;
  }
  return out;
}

function normalizeRecentEntry(raw: unknown): RecentEntry | null {
  if (!isPlainObject(raw)) return null;
  if (raw.kind !== 'chapter' && raw.kind !== 'common') return null;
  if (typeof raw.id !== 'string' || typeof raw.title !== 'string' || typeof raw.context !== 'string') return null;
  if (raw.title.length === 0 || raw.title.length > 300) return null;
  const entry: RecentEntry = {
    id: raw.id.slice(0, 600),
    kind: raw.kind,
    title: raw.title.slice(0, 300),
    context: raw.context.slice(0, 200),
  };
  if (isExamCode(raw.exam)) entry.exam = raw.exam;
  if (typeof raw.key === 'string') entry.key = raw.key.slice(0, 500);
  if (typeof raw.topicId === 'string') entry.topicId = raw.topicId.slice(0, 80);
  if (entry.kind === 'chapter' && (!entry.exam || !entry.key)) return null;
  if (entry.kind === 'common' && !entry.topicId) return null;
  return entry;
}

function normalizeLastStudied(raw: unknown): LastStudied | null {
  const base = normalizeRecentEntry(raw);
  if (!base || !isPlainObject(raw)) return null;
  const ts = raw.timestamp;
  if (typeof ts !== 'number' || !Number.isFinite(ts) || ts <= 0) return null;
  return { ...base, timestamp: ts };
}

export function normalizeMeta(raw: unknown, fallbackLastExam: ExamCode = 'KIITEE'): OrbitMeta {
  const base = defaultMeta(fallbackLastExam);
  if (!isPlainObject(raw)) return base;
  const settingsRaw = isPlainObject(raw.settings) ? raw.settings : {};
  const lastExam = isExamCode(settingsRaw.lastExam) ? settingsRaw.lastExam : fallbackLastExam;
  const graphics = settingsRaw.graphics === 'static' ? 'static' : 'auto';
  const recent = Array.isArray(raw.recent)
    ? raw.recent.map(normalizeRecentEntry).filter((entry): entry is RecentEntry => entry !== null).slice(0, RECENT_LIMIT)
    : [];
  return {
    version: 1,
    activity: normalizeActivity(raw.activity),
    recent,
    lastStudied: normalizeLastStudied(raw.lastStudied),
    settings: { lastExam, graphics },
  };
}

export function loadOrbitState(storage: StorageLike | null = getBrowserStorage(), now: number = Date.now()): OrbitState {
  const legacyRaw = readJson(storage, STORAGE_KEYS.legacy);
  const legacy: LegacyStore = isPlainObject(legacyRaw) ? { ...legacyRaw } : {};

  const commonRaw = readJson(storage, STORAGE_KEYS.common);
  let common: CommonStore;
  const commonValid = isCommonStoreShape(commonRaw);
  if (commonValid) {
    common = normalizeCommonStore(commonRaw, now);
  } else {
    // First ORBIT load: carry legacy COMMON:: booleans into the detailed checklist without editing the legacy key.
    common = seedCommonFromLegacy(legacy, now);
    if (storage) {
      try {
        storage.setItem(STORAGE_KEYS.common, JSON.stringify(common));
      } catch {
        /* ignore quota / privacy errors */
      }
    }
  }

  const metaRaw = readJson(storage, STORAGE_KEYS.meta);
  let meta: OrbitMeta;
  if (isPlainObject(metaRaw)) {
    meta = normalizeMeta(metaRaw, 'KIITEE');
  } else {
    meta = defaultMeta('KIITEE');
    if (storage) {
      try {
        storage.setItem(STORAGE_KEYS.meta, JSON.stringify(meta));
      } catch {
        /* ignore quota / privacy errors */
      }
    }
  }
  return { legacy, common, meta };
}

export function persistState(storage: StorageLike | null, state: OrbitState): boolean {
  if (!storage) return false;
  try {
    // Leave an absent legacy key untouched on a clean first visit. It is created (or rewritten)
    // as soon as there is chapter/common progress to store, keeping existing legacy data verbatim.
    const legacyEmpty = Object.keys(state.legacy).length === 0;
    if (!legacyEmpty || storage.getItem(STORAGE_KEYS.legacy) !== null) {
      storage.setItem(STORAGE_KEYS.legacy, JSON.stringify(state.legacy));
    }
    storage.setItem(STORAGE_KEYS.common, JSON.stringify(state.common));
    storage.setItem(STORAGE_KEYS.meta, JSON.stringify(state.meta));
    return true;
  } catch {
    return false;
  }
}

// ---------- Pure mutations ----------

function recordUpdate(meta: OrbitMeta, entry: RecentEntry, now: number): OrbitMeta {
  const dateKey = toDateKey(now);
  const activity = { ...meta.activity, [dateKey]: sanitizeCount(meta.activity[dateKey]) + 1 };
  const recent = [entry, ...meta.recent.filter((item) => item.id !== entry.id)].slice(0, RECENT_LIMIT);
  const lastStudied: LastStudied = { ...entry, timestamp: now };
  return { ...meta, activity, recent, lastStudied };
}

function valuesEqual(a: LegacyValue, b: LegacyValue): boolean {
  return a.theory === b.theory && a.pyq === b.pyq && a.pyqDone === b.pyqDone && a.revision === b.revision;
}

export type ChapterPatch = Partial<LegacyValue>;
export type CommonPatch = Partial<Pick<CommonItem, 'theory' | 'pyq' | 'pyqDone' | 'revision'>>;

export function updateChapter(
  state: OrbitState,
  exam: ExamCode,
  chapter: FlatChapter,
  patch: ChapterPatch,
  now: number = Date.now(),
): OrbitState {
  const current = getChapterValue(state.legacy, chapter.key);
  const merged = normalizeLegacyValue({ ...current, ...patch });
  if (valuesEqual(current, merged)) return state;
  const legacy: LegacyStore = { ...state.legacy, [chapter.key]: merged };
  const entry: RecentEntry = {
    id: `chapter:${chapter.key}`,
    kind: 'chapter',
    exam,
    key: chapter.key,
    title: chapter.title,
    context: `${chapter.cls} · ${chapter.subject} · ${exam}`,
  };
  return { legacy, common: state.common, meta: recordUpdate(state.meta, entry, now) };
}

export function updateCommonTopic(
  state: OrbitState,
  topic: CommonTopic,
  patch: CommonPatch,
  now: number = Date.now(),
): OrbitState {
  const current = normalizeCommonItem(state.common.items[topic.id]);
  const merged = normalizeLegacyValue({ ...current, ...patch });
  if (valuesEqual(current, merged)) return state;
  const updatedItem: CommonItem = { ...merged, updatedAt: now };
  const items: Record<string, CommonItem> = { ...state.common.items, [topic.id]: updatedItem };
  const common: CommonStore = { ...state.common, version: 1, items };

  // Keep legacy COMMON:: booleans in sync so the old tracker remains accurate.
  const legacy: LegacyStore = { ...state.legacy };
  for (const legacyKey of topic.legacyKeys) {
    const linkedIds = legacyCommonMap[legacyKey] ?? [];
    const allComplete =
      linkedIds.length > 0 &&
      linkedIds.every((id) => isCompleted(id === topic.id ? updatedItem : normalizeCommonItem(items[id])));
    if (allComplete) legacy[legacyKey] = true;
    else if (legacyKey in legacy) legacy[legacyKey] = false;
  }

  const entry: RecentEntry = {
    id: `common:${topic.id}`,
    kind: 'common',
    topicId: topic.id,
    title: topic.name,
    context: topic.class ? `${topic.class} · ${topic.subject} · Common core` : `${topic.area} · Foundation`,
  };
  return { legacy, common, meta: recordUpdate(state.meta, entry, now) };
}

export function getExamChapterKeys(exam: ExamCode): string[] {
  return allFlatChapters.filter((chapter) => chapter.exam === exam).map((chapter) => chapter.key);
}

export function resetExamProgress(state: OrbitState, exam: ExamCode): OrbitState {
  const legacy: LegacyStore = { ...state.legacy };
  let removed = false;
  for (const chapter of allFlatChapters) {
    if (chapter.exam !== exam) continue;
    if (chapter.key in legacy) {
      delete legacy[chapter.key];
      removed = true;
    }
  }
  const recent = state.meta.recent.filter((entry) => !(entry.kind === 'chapter' && entry.exam === exam));
  const lastStudied =
    state.meta.lastStudied && state.meta.lastStudied.kind === 'chapter' && state.meta.lastStudied.exam === exam
      ? null
      : state.meta.lastStudied;
  if (!removed && recent.length === state.meta.recent.length && lastStudied === state.meta.lastStudied) return state;
  return {
    legacy,
    common: state.common,
    meta: { ...state.meta, recent, lastStudied },
  };
}

export function resetAllProgress(state: OrbitState): OrbitState {
  return {
    legacy: {},
    common: { version: 1, seededFromLegacy: true, items: {} },
    meta: defaultMeta(state.meta.settings.lastExam),
  };
}

export function setSettings(
  state: OrbitState,
  patch: Partial<OrbitSettings>,
): OrbitState {
  const nextSettings: OrbitSettings = {
    lastExam: patch.lastExam && isExamCode(patch.lastExam) ? patch.lastExam : state.meta.settings.lastExam,
    graphics: patch.graphics === 'static' || patch.graphics === 'auto' ? patch.graphics : state.meta.settings.graphics,
  };
  if (nextSettings.lastExam === state.meta.settings.lastExam && nextSettings.graphics === state.meta.settings.graphics) {
    return state;
  }
  return { ...state, meta: { ...state.meta, settings: nextSettings } };
}

// ---------- Backup / restore ----------

export interface OrbitBackup {
  app: typeof APP_BACKUP_ID;
  version: typeof APP_BACKUP_VERSION;
  exportedAt: string;
  data: {
    legacy: LegacyStore;
    common: CommonStore;
    meta: OrbitMeta;
  };
}

export function buildBackup(state: OrbitState, now: number = Date.now()): OrbitBackup {
  return {
    app: APP_BACKUP_ID,
    version: APP_BACKUP_VERSION,
    exportedAt: new Date(now).toISOString(),
    data: {
      legacy: state.legacy,
      common: state.common,
      meta: state.meta,
    },
  };
}

export function backupFilename(now: number = Date.now()): string {
  return `orbit-progress-${toDateKey(now)}.json`;
}

export type BackupParseResult =
  | { ok: true; state: OrbitState; kind: 'orbit' | 'legacy'; summary: string }
  | { ok: false; error: string };

function cloneShallowObjects(raw: Record<string, unknown>): LegacyStore {
  const out: LegacyStore = {};
  for (const [key, value] of Object.entries(raw)) {
    out[key] = isPlainObject(value) ? { ...value } : value;
  }
  return out;
}

export function parseBackupFile(
  text: string,
  now: number = Date.now(),
  fallbackSettings: OrbitSettings = defaultSettings(),
): BackupParseResult {
  if (typeof text !== 'string' || text.trim().length === 0) {
    return { ok: false, error: 'The backup file is empty.' };
  }
  if (text.length > 8_000_000) {
    return { ok: false, error: 'This backup file is too large to be an ORBIT or legacy progress backup.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Invalid backup file — it is not valid JSON.' };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Invalid backup file — expected a JSON object.' };
  }

  if ('app' in parsed) {
    if (parsed.app !== APP_BACKUP_ID) {
      return { ok: false, error: 'Unsupported backup file — unrecognised app identifier.' };
    }
    if (parsed.version !== APP_BACKUP_VERSION) {
      return { ok: false, error: `Unsupported ORBIT backup version: ${String(parsed.version)}.` };
    }
    const data = parsed.data;
    if (!isPlainObject(data) || !isPlainObject(data.legacy) || !isPlainObject(data.common) || !isPlainObject(data.meta)) {
      return { ok: false, error: 'Invalid ORBIT backup — missing legacy, common or meta data.' };
    }
    if (!isCommonStoreShape(data.common)) {
      return { ok: false, error: 'Invalid ORBIT backup — common checklist data is malformed.' };
    }
    const legacy = cloneShallowObjects(data.legacy);
    const common = normalizeCommonStore(data.common, now);
    const meta = normalizeMeta(data.meta, fallbackSettings.lastExam);
    const stats = countStateProgress({ legacy, common, meta });
    return {
      ok: true,
      kind: 'orbit',
      state: { legacy, common, meta },
      summary: `ORBIT backup restored — ${stats.completed}/${stats.chapters} chapters complete and ${stats.commonCompleted}/${stats.commonTotal} common topics complete.`,
    };
  }

  // Legacy flat backup: every top-level value is a chapter object or a COMMON:: boolean.
  const legacy: LegacyStore = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value === 'boolean') {
      legacy[key] = value;
    } else if (isPlainObject(value)) {
      legacy[key] = { ...value };
    } else {
      return {
        ok: false,
        error: 'Invalid backup file — expected legacy progress objects or true/false common flags.',
      };
    }
  }
  const meta = defaultMeta(fallbackSettings.lastExam);
  meta.settings.graphics = fallbackSettings.graphics;
  const common = seedCommonFromLegacy(legacy, now);
  const stats = countStateProgress({ legacy, common, meta });
  return {
    ok: true,
    kind: 'legacy',
    state: { legacy, common, meta },
    summary: `Legacy backup restored — ${stats.completed}/${stats.chapters} chapters complete. Legacy COMMON:: flags were carried into the new checklist.`,
  };
}

export interface StateProgressSummary {
  chapters: number;
  completed: number;
  theory: number;
  pyqQuestions: number;
  commonCompleted: number;
  commonTotal: number;
}

export function countStateProgress(state: OrbitState): StateProgressSummary {
  let completed = 0;
  let theory = 0;
  let pyqQuestions = 0;
  for (const chapter of allFlatChapters) {
    const value = getChapterValue(state.legacy, chapter.key);
    if (value.theory) theory += 1;
    if (isCompleted(value)) completed += 1;
    pyqQuestions += sanitizeCount(value.pyq);
  }
  let commonCompleted = 0;
  for (const topic of allCommonTopics) if (isCompleted(getCommonItem(state.common, topic.id))) commonCompleted += 1;
  return {
    chapters: totalChapters,
    completed,
    theory,
    pyqQuestions,
    commonCompleted,
    commonTotal: allCommonTopics.length,
  };
}

/** Human-readable debug string used in tests and the data-safety panel. */
export function describeProgress(exam: ExamCode, state: OrbitState): string {
  const stats = getExamStats(exam, state.legacy);
  return `${exam}: ${formatPercent(stats.completionPct)} complete (${stats.completed}/${stats.total})`;
}
