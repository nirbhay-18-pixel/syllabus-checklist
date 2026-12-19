import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyState } from './storage';
import { hasAnyProgress, mergeTrackerStates } from './supabaseSync';
import { isValidSupabaseUrl } from '../lib/supabase';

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
