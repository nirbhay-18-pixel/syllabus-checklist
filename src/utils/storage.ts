import { ALL_EXAM_IDS } from '../data/syllabus';
import {
  ActivityEntry,
  ChapterProgress,
  ExamId,
  OrbitStorageState,
  StudyPreferences,
} from '../types/orbit';

export const LEGACY_STORAGE_KEY = 'orbit_engineering_tracker_v1';
export const GUEST_STORAGE_KEY = 'orbit_engineering_tracker_guest_v2';
export const USER_STORAGE_KEY_PREFIX = 'orbit_engineering_tracker_user_';
export const STORAGE_KEY = GUEST_STORAGE_KEY;

/**
 * Returns a strictly scoped localStorage key so guest progress and every
 * authenticated Supabase account remain completely isolated in the same browser.
 */
export function getStorageKeyForUser(userId: string | null | undefined): string {
  if (!userId || typeof userId !== 'string') return GUEST_STORAGE_KEY;
  const sanitized = userId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!sanitized) return GUEST_STORAGE_KEY;
  return `${USER_STORAGE_KEY_PREFIX}${sanitized}_v2`;
}

/**
 * Reads any legacy unscoped v1 data without deleting or mutating it.
 * Used only to preserve guest progress — NEVER auto-merged into an authenticated account.
 */
export function readLegacyUnscopedState(): OrbitStorageState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    return migrateAndValidateState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function hasLegacyUnscopedState(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.localStorage.getItem(LEGACY_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function createEmptyChapterProgress(): ChapterProgress {
  return {
    theoryDone: false,
    pyqCount: 0,
    pyqDone: false,
    revisionDone: false,
  };
}

export function getDefaultPreferences(): StudyPreferences {
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    reducedMotion: prefersReduced,
    enable3D: true,
    lastExamId: 'JEE_MAIN',
  };
}

export function createEmptyState(): OrbitStorageState {
  return {
    schemaVersion: 2,
    examProgress: {
      JEE_MAIN: {},
      KIITEE: {},
      LPUNEST: {},
      GECET: {},
      AEEE: {},
      CUCET: {},
      MET: {},
    },
    commonProgress: {},
    studyDates: [],
    recentActivity: [],
    preferences: getDefaultPreferences(),
  };
}

function normalizeChapterProgress(raw: unknown): ChapterProgress {
  if (!raw || typeof raw !== 'object') return createEmptyChapterProgress();
  const obj = raw as Record<string, unknown>;
  const pyqRaw = Number(obj.pyqCount ?? obj.pyqs ?? 0);
  const pyqCount = Number.isFinite(pyqRaw) && pyqRaw >= 0 ? Math.floor(pyqRaw) : 0;
  return {
    theoryDone: Boolean(obj.theoryDone ?? obj.theory ?? false),
    pyqCount,
    pyqDone: Boolean(obj.pyqDone ?? obj.pyqCompleted ?? false),
    revisionDone: Boolean(obj.revisionDone ?? obj.revision ?? false),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}

/**
 * Backward-compatible migration parser for loaded or imported JSON.
 * Handles v1 legacy maps and v2 schema safely without losing user data.
 */
export function migrateAndValidateState(raw: unknown): OrbitStorageState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const base = createEmptyState();

  const rawExams = (obj.examProgress ?? obj.exams) as Record<string, unknown> | undefined;
  if (rawExams && typeof rawExams === 'object') {
    for (const examId of ALL_EXAM_IDS) {
      const bucket = rawExams[examId];
      if (bucket && typeof bucket === 'object') {
        for (const [chId, chVal] of Object.entries(bucket as Record<string, unknown>)) {
          base.examProgress[examId][chId] = normalizeChapterProgress(chVal);
        }
      }
    }
  }

  const rawCommon = (obj.commonProgress ?? obj.common) as Record<string, unknown> | undefined;
  if (rawCommon && typeof rawCommon === 'object') {
    for (const [chId, chVal] of Object.entries(rawCommon)) {
      base.commonProgress[chId] = normalizeChapterProgress(chVal);
    }
  }

  if (Array.isArray(obj.studyDates)) {
    const validDates = obj.studyDates.filter(
      (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
    );
    base.studyDates = Array.from(new Set(validDates)).sort();
  }

  if (Array.isArray(obj.recentActivity)) {
    base.recentActivity = obj.recentActivity
      .filter((item): item is ActivityEntry => {
        if (!item || typeof item !== 'object') return false;
        const a = item as Record<string, unknown>;
        return typeof a.chapterId === 'string' && typeof a.chapterTitle === 'string';
      })
      .slice(0, 24);
  }

  if (obj.preferences && typeof obj.preferences === 'object') {
    const p = obj.preferences as Record<string, unknown>;
    base.preferences = {
      reducedMotion: Boolean(p.reducedMotion),
      enable3D: p.enable3D !== false,
      lastExamId: ALL_EXAM_IDS.includes(p.lastExamId as ExamId)
        ? (p.lastExamId as ExamId)
        : 'JEE_MAIN',
    };
  }

  return base;
}

export function loadOrbitState(userId?: string | null): OrbitStorageState {
  if (typeof window === 'undefined') return createEmptyState();
  const key = getStorageKeyForUser(userId);
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return migrateAndValidateState(parsed) ?? createEmptyState();
    }
    // Only preserve legacy unscoped v1 progress under guest mode.
    // Authenticated accounts MUST start from their own scoped key or cloud state
    // so another student's local data can never leak across accounts.
    if (!userId) {
      const legacy = readLegacyUnscopedState();
      if (legacy) {
        return legacy;
      }
    }
    return createEmptyState();
  } catch {
    return createEmptyState();
  }
}

export function saveOrbitState(state: OrbitStorageState, userId?: string | null): boolean {
  if (typeof window === 'undefined') return false;
  const key = getStorageKeyForUser(userId);
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function formatLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Computes current consecutive daily study streak ending today or yesterday.
 */
export function computeStudyStreak(studyDates: string[], today: Date = new Date()): number {
  if (!studyDates.length) return 0;
  const dateSet = new Set(studyDates);
  const todayKey = formatLocalDateKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = formatLocalDateKey(yesterday);

  let cursor = new Date(today);
  if (dateSet.has(todayKey)) {
    // start from today
  } else if (dateSet.has(yesterdayKey)) {
    cursor = yesterday;
  } else {
    return 0;
  }

  let streak = 0;
  for (let i = 0; i < 3650; i++) {
    const key = formatLocalDateKey(cursor);
    if (dateSet.has(key)) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function exportOrbitJson(state: OrbitStorageState): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'Syllabus Checklist',
      ...state,
    },
    null,
    2
  );
}

export function parseImportedJson(
  jsonText: string
): { ok: true; state: OrbitStorageState } | { ok: false; error: string } {
  if (!jsonText.trim()) {
    return { ok: false, error: 'The selected file is empty.' };
  }
  try {
    const parsed = JSON.parse(jsonText);
    const hasKnownShape =
      parsed &&
      typeof parsed === 'object' &&
      ('examProgress' in parsed || 'commonProgress' in parsed || 'exams' in parsed || 'common' in parsed);
    if (!hasKnownShape) {
      return { ok: false, error: 'This JSON file does not match the Syllabus Checklist backup structure.' };
    }
    const migrated = migrateAndValidateState(parsed);
    if (!migrated) {
      return { ok: false, error: 'Unable to parse backup data.' };
    }
    return { ok: true, state: migrated };
  } catch {
    return { ok: false, error: 'Invalid JSON file format.' };
  }
}

export function recordActivity(
  state: OrbitStorageState,
  entry: Omit<ActivityEntry, 'id' | 'timestamp'>,
  now: Date = new Date()
): OrbitStorageState {
  const dateKey = formatLocalDateKey(now);
  const studyDates = state.studyDates.includes(dateKey)
    ? state.studyDates
    : [...state.studyDates, dateKey].sort();

  const newItem: ActivityEntry = {
    ...entry,
    id: `${entry.scope}-${entry.chapterId}-${now.getTime()}`,
    timestamp: now.toISOString(),
  };

  // Deduplicate immediate consecutive updates to the same chapter so list stays clean
  const filtered = state.recentActivity.filter(
    (a) => !(a.scope === entry.scope && a.examId === entry.examId && a.chapterId === entry.chapterId)
  );

  return {
    ...state,
    studyDates,
    recentActivity: [newItem, ...filtered].slice(0, 18),
  };
}
