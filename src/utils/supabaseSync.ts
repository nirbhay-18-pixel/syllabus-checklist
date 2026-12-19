import { ALL_EXAM_IDS } from '../data/syllabus';
import { ChapterProgress, OrbitStorageState } from '../types/orbit';
import { createEmptyChapterProgress, migrateAndValidateState } from './storage';
import { supabase } from '../lib/supabase';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface CloudTrackerRow {
  user_id: string;
  state: unknown;
  updated_at: string;
}

/**
 * Checks whether a storage state contains any actual study progress (checked chapters, PYQs, or activity).
 */
export function hasAnyProgress(state: OrbitStorageState): boolean {
  if (Object.keys(state.commonProgress).length > 0) return true;
  if (state.studyDates.length > 0) return true;
  for (const examId of ALL_EXAM_IDS) {
    const bucket = state.examProgress[examId];
    if (Object.keys(bucket).length > 0) return true;
  }
  return false;
}

function mergeChapterProgress(
  a: ChapterProgress | undefined,
  b: ChapterProgress | undefined
): ChapterProgress {
  if (!a && !b) return createEmptyChapterProgress();
  if (!a) return { ...b! };
  if (!b) return { ...a };

  const timeA = a.updatedAt ? Date.parse(a.updatedAt) : 0;
  const timeB = b.updatedAt ? Date.parse(b.updatedAt) : 0;
  const latest =
    Number.isFinite(timeB) && Number.isFinite(timeA) && timeB > timeA ? b.updatedAt : a.updatedAt;

  return {
    theoryDone: a.theoryDone || b.theoryDone,
    pyqCount: Math.max(a.pyqCount, b.pyqCount),
    pyqDone: a.pyqDone || b.pyqDone,
    revisionDone: a.revisionDone || b.revisionDone,
    updatedAt: latest ?? a.updatedAt ?? b.updatedAt,
  };
}

/**
 * Pure conflict-safe merge between local offline progress and cloud progress.
 * Keeps every completed checkmark, the highest PYQ count, all study dates,
 * and deduplicated recent activity sorted newest-first.
 */
export function mergeTrackerStates(
  local: OrbitStorageState,
  cloud: OrbitStorageState
): OrbitStorageState {
  const mergedExamProgress = {} as OrbitStorageState['examProgress'];
  for (const examId of ALL_EXAM_IDS) {
    const localBucket = local.examProgress[examId] ?? {};
    const cloudBucket = cloud.examProgress[examId] ?? {};
    const keys = new Set([...Object.keys(localBucket), ...Object.keys(cloudBucket)]);
    mergedExamProgress[examId] = {};
    for (const chId of keys) {
      mergedExamProgress[examId][chId] = mergeChapterProgress(localBucket[chId], cloudBucket[chId]);
    }
  }

  const commonKeys = new Set([
    ...Object.keys(local.commonProgress ?? {}),
    ...Object.keys(cloud.commonProgress ?? {}),
  ]);
  const mergedCommonProgress: Record<string, ChapterProgress> = {};
  for (const chId of commonKeys) {
    mergedCommonProgress[chId] = mergeChapterProgress(
      local.commonProgress[chId],
      cloud.commonProgress[chId]
    );
  }

  const studyDates = Array.from(new Set([...local.studyDates, ...cloud.studyDates])).sort();

  const activitySeen = new Set<string>();
  const recentActivity = [...local.recentActivity, ...cloud.recentActivity]
    .sort((x, y) => Date.parse(y.timestamp) - Date.parse(x.timestamp))
    .filter((entry) => {
      const k = `${entry.scope}:${entry.examId ?? ''}:${entry.chapterId}`;
      if (activitySeen.has(k)) return false;
      activitySeen.add(k);
      return true;
    })
    .slice(0, 18);

  return {
    schemaVersion: 2,
    examProgress: mergedExamProgress,
    commonProgress: mergedCommonProgress,
    studyDates,
    recentActivity,
    preferences: { ...local.preferences },
  };
}

async function assertActiveSessionMatches(expectedUserId: string): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }
  const cleanExpected = expectedUserId.trim();
  if (!cleanExpected) {
    throw new Error('Missing authenticated user ID.');
  }
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.user) {
    throw new Error('Your session has expired. Please sign in again.');
  }
  if (data.session.user.id !== cleanExpected) {
    throw new Error('Active account changed. Sync aborted to protect account data.');
  }
}

/**
 * Fetches the signed-in user's tracker state from Supabase `user_tracker_state`.
 * Returns null if no row exists yet.
 */
export async function fetchCloudTrackerState(
  userId: string
): Promise<{ state: OrbitStorageState; updatedAt: string } | null> {
  if (!supabase) return null;
  await assertActiveSessionMatches(userId);
  const { data, error } = await supabase
    .from('user_tracker_state')
    .select('user_id, state, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error('Could not load saved cloud progress.');
  }
  if (!data) return null;
  if (data.user_id !== userId) {
    throw new Error('Cloud record ownership mismatch. Sync aborted.');
  }

  const validated = migrateAndValidateState(data.state);
  if (!validated) return null;
  return { state: validated, updatedAt: data.updated_at };
}

/**
 * Upserts the signed-in user's tracker state to Supabase `user_tracker_state`.
 * Strictly scoped to `auth.uid()` by both client query, active session check, and PostgreSQL RLS.
 */
export async function pushCloudTrackerState(
  userId: string,
  state: OrbitStorageState
): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }
  await assertActiveSessionMatches(userId);
  const nowIso = new Date().toISOString();
  const { error } = await supabase.from('user_tracker_state').upsert(
    {
      user_id: userId,
      state,
      updated_at: nowIso,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error('Could not save progress to Supabase.');
  }
  return nowIso;
}
