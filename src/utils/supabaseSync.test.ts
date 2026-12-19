import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyState,
  getStorageKeyForUser,
  GUEST_STORAGE_KEY,
  LEGACY_STORAGE_KEY,
  loadOrbitState,
  saveOrbitState,
} from './storage';
import { hasAnyProgress, mergeTrackerStates } from './supabaseSync';
import { isSafeBrowserSupabaseKey, isValidSupabaseUrl } from '../lib/supabase';

test('isValidSupabaseUrl accepts HTTPS and localhost only and rejects unsafe schemes', () => {
  assert.equal(isValidSupabaseUrl('https://abcdefgh.supabase.co'), true);
  assert.equal(isValidSupabaseUrl('http://localhost:54321'), true);
  assert.equal(isValidSupabaseUrl('http://127.0.0.1:54321'), true);
  assert.equal(isValidSupabaseUrl('http://example.com'), false);
  assert.equal(isValidSupabaseUrl('javascript:alert(1)'), false);
  assert.equal(isValidSupabaseUrl(''), false);
  assert.equal(isValidSupabaseUrl(undefined), false);
});

test('hasAnyProgress accurately distinguishes blank vs populated tracker states', () => {
  const empty = createEmptyState();
  assert.equal(hasAnyProgress(empty), false);

  const withExam = createEmptyState();
  withExam.examProgress.JEE_MAIN['jm-phy-1'] = {
    theoryDone: true,
    pyqCount: 15,
    pyqDone: false,
    revisionDone: false,
  };
  assert.equal(hasAnyProgress(withExam), true);
});

test('mergeTrackerStates preserves all completed checks, max PYQ count, study dates, and deduplicates activity', () => {
  const local = createEmptyState();
  local.examProgress.JEE_MAIN['jm-phy-1'] = {
    theoryDone: true,
    pyqCount: 20,
    pyqDone: false,
    revisionDone: true,
    updatedAt: '2026-12-10T10:00:00.000Z',
  };
  local.commonProgress['cc-phy-1'] = {
    theoryDone: false,
    pyqCount: 12,
    pyqDone: false,
    revisionDone: false,
  };
  local.studyDates = ['2026-12-10', '2026-12-11'];
  local.recentActivity = [
    {
      id: 'a1',
      scope: 'exam',
      examId: 'JEE_MAIN',
      chapterId: 'jm-phy-1',
      chapterTitle: 'Electrostatics',
      subject: 'Physics',
      classLevel: 'Class 12',
      action: 'Updated PYQs',
      timestamp: '2026-12-11T09:00:00.000Z',
    },
  ];
  local.preferences.lastExamId = 'MET';

  const cloud = createEmptyState();
  cloud.examProgress.JEE_MAIN['jm-phy-1'] = {
    theoryDone: false,
    pyqCount: 35,
    pyqDone: true,
    revisionDone: false,
    updatedAt: '2026-12-12T10:00:00.000Z',
  };
  cloud.examProgress.KIITEE['ki-math-1'] = {
    theoryDone: true,
    pyqCount: 10,
    pyqDone: true,
    revisionDone: false,
  };
  cloud.commonProgress['cc-phy-1'] = {
    theoryDone: true,
    pyqCount: 8,
    pyqDone: true,
    revisionDone: false,
  };
  cloud.studyDates = ['2026-12-11', '2026-12-12'];
  cloud.recentActivity = [
    {
      id: 'a2',
      scope: 'exam',
      examId: 'JEE_MAIN',
      chapterId: 'jm-phy-1',
      chapterTitle: 'Electrostatics',
      subject: 'Physics',
      classLevel: 'Class 12',
      action: 'Completed PYQs',
      timestamp: '2026-12-12T11:00:00.000Z',
    },
  ];

  const merged = mergeTrackerStates(local, cloud);
  assert.equal(merged.examProgress.JEE_MAIN['jm-phy-1'].theoryDone, true);
  assert.equal(merged.examProgress.JEE_MAIN['jm-phy-1'].pyqCount, 35);
  assert.equal(merged.examProgress.JEE_MAIN['jm-phy-1'].pyqDone, true);
  assert.equal(merged.examProgress.JEE_MAIN['jm-phy-1'].revisionDone, true);
  assert.equal(merged.examProgress.JEE_MAIN['jm-phy-1'].updatedAt, '2026-12-12T10:00:00.000Z');
  assert.equal(merged.examProgress.KIITEE['ki-math-1'].theoryDone, true);
  assert.equal(merged.commonProgress['cc-phy-1'].theoryDone, true);
  assert.equal(merged.commonProgress['cc-phy-1'].pyqCount, 12);
  assert.deepEqual(merged.studyDates, ['2026-12-10', '2026-12-11', '2026-12-12']);
  assert.equal(merged.recentActivity.length, 1);
  assert.equal(merged.recentActivity[0].action, 'Completed PYQs');
  assert.equal(merged.preferences.lastExamId, 'MET');
});

test('isSafeBrowserSupabaseKey allows publishable/anon keys and rejects secret or service_role keys', () => {
  assert.equal(isSafeBrowserSupabaseKey('sb_publishable_example_key_123456'), true);
  assert.equal(isSafeBrowserSupabaseKey('sb_secret_example_key_123456789'), false);
  assert.equal(isSafeBrowserSupabaseKey('short'), false);
  assert.equal(isSafeBrowserSupabaseKey(''), false);
  assert.equal(isSafeBrowserSupabaseKey(undefined), false);

  const encodeSegment = (obj: object) =>
    Buffer.from(JSON.stringify(obj)).toString('base64url');
  const anonJwt = `${encodeSegment({ alg: 'HS256', typ: 'JWT' })}.${encodeSegment({ role: 'anon' })}.sig`;
  const serviceJwt = `${encodeSegment({ alg: 'HS256', typ: 'JWT' })}.${encodeSegment({ role: 'service_role' })}.sig`;

  assert.equal(isSafeBrowserSupabaseKey(anonJwt), true);
  assert.equal(isSafeBrowserSupabaseKey(serviceJwt), false);
});

test('getStorageKeyForUser strictly isolates guest and authenticated accounts', () => {
  assert.equal(getStorageKeyForUser(null), GUEST_STORAGE_KEY);
  assert.equal(getStorageKeyForUser(undefined), GUEST_STORAGE_KEY);
  assert.equal(getStorageKeyForUser('   '), GUEST_STORAGE_KEY);

  const keyA = getStorageKeyForUser('user-a-uuid-1111');
  const keyB = getStorageKeyForUser('user-b-uuid-2222');
  assert.notEqual(keyA, keyB);
  assert.notEqual(keyA, GUEST_STORAGE_KEY);
  assert.notEqual(keyA, LEGACY_STORAGE_KEY);
  assert.ok(keyA.includes('user-a-uuid-1111'));
  assert.ok(!getStorageKeyForUser('bad/key:chars').includes('/'));
});

test('cross-account localStorage isolation prevents Student A data and legacy v1 data from leaking to Student B', () => {
  const store = new Map<string, string>();
  const previousWindow = (globalThis as Record<string, unknown>).window;
  (globalThis as Record<string, unknown>).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };

  try {
    // Seed legacy unscoped v1 progress
    const legacyState = createEmptyState();
    legacyState.examProgress.MET['met-phy-1'] = {
      theoryDone: true,
      pyqCount: 5,
      pyqDone: false,
      revisionDone: false,
    };
    store.set(LEGACY_STORAGE_KEY, JSON.stringify(legacyState));

    // Guest mode preserves legacy v1 data without deleting it
    const guestLoaded = loadOrbitState(null);
    assert.equal(guestLoaded.examProgress.MET['met-phy-1'].theoryDone, true);
    assert.ok(store.has(LEGACY_STORAGE_KEY));

    // Student A signs in and completes chapters
    const stateA = loadOrbitState('student-a');
    assert.equal(hasAnyProgress(stateA), false); // legacy data MUST NOT leak into Student A
    stateA.examProgress.JEE_MAIN['jm-phy-1'] = {
      theoryDone: true,
      pyqCount: 40,
      pyqDone: true,
      revisionDone: true,
    };
    assert.equal(saveOrbitState(stateA, 'student-a'), true);

    // Student B signs in on the same browser
    const stateB = loadOrbitState('student-b');
    assert.equal(hasAnyProgress(stateB), false); // Student A data MUST NOT leak into Student B
    assert.equal(stateB.examProgress.JEE_MAIN['jm-phy-1'], undefined);
    assert.equal(stateB.examProgress.MET['met-phy-1'], undefined);

    // Reloading Student A still returns Student A's progress intact
    const reloadedA = loadOrbitState('student-a');
    assert.equal(reloadedA.examProgress.JEE_MAIN['jm-phy-1'].pyqCount, 40);
  } finally {
    if (previousWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = previousWindow;
    }
  }
});
