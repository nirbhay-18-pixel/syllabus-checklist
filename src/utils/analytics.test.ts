import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAllExamsAggregateStats,
  computeCommonPcmStats,
  computeExamStats,
  computeStatsForChapters,
  filterAndSortChapters,
} from './analytics';
import {
  computeStudyStreak,
  createEmptyState,
  exportOrbitJson,
  migrateAndValidateState,
  parseImportedJson,
  recordActivity,
} from './storage';
import {
  ALL_EXAM_IDS,
  COMMON_NON_PCM_CHAPTERS,
  COMMON_PCM_CHAPTERS,
  EXAM_CHAPTERS,
  EXAMS,
} from '../data/syllabus';

test('syllabus integrity: all 7 exams (incl. JEE Main) and complete 76 Common Core PCM chapters exist', () => {
  assert.equal(EXAMS.length, 7);
  assert.equal(ALL_EXAM_IDS.length, 7);
  assert.ok(EXAMS.some((e) => e.id === 'JEE_MAIN' && e.name === 'JEE Main'));

  // Verify JEE Main covers every single Physics, Chemistry & Mathematics NTA unit (no omissions)
  const jeePhy = EXAM_CHAPTERS.JEE_MAIN.filter((c) => c.subject === 'Physics');
  const jeeChe = EXAM_CHAPTERS.JEE_MAIN.filter((c) => c.subject === 'Chemistry');
  const jeeMat = EXAM_CHAPTERS.JEE_MAIN.filter((c) => c.subject === 'Mathematics');
  assert.equal(jeePhy.length, 29);
  assert.equal(jeeChe.length, 22);
  assert.equal(jeeMat.length, 25);
  assert.ok(jeePhy.some((c) => /Experimental Skills/i.test(c.title)));
  assert.ok(jeePhy.some((c) => /Electromagnetic Waves/i.test(c.title)));
  assert.ok(jeePhy.some((c) => /Kinetic Theory/i.test(c.title)));
  assert.ok(jeeChe.some((c) => /Practical Chemistry/i.test(c.title)));
  assert.ok(jeeChe.some((c) => /p-Block Elements/i.test(c.title)));
  assert.ok(jeeChe.some((c) => /Purification/i.test(c.title)));
  assert.ok(jeeMat.some((c) => /Vector Algebra/i.test(c.title)));
  assert.ok(jeeMat.some((c) => /Three-Dimensional Geometry/i.test(c.title)));

  // Verify previously missing chapters are now present across all other exams
  assert.ok(EXAM_CHAPTERS.KIITEE.some((c) => /Nuclear Chemistry/i.test(c.title)));
  assert.ok(EXAM_CHAPTERS.KIITEE.some((c) => /Kinetic Theory/i.test(c.title)));
  assert.ok(EXAM_CHAPTERS.LPUNEST.some((c) => /Electromagnetic Waves/i.test(c.title)));
  assert.ok(EXAM_CHAPTERS.LPUNEST.some((c) => /Solid State/i.test(c.title)));
  assert.ok(EXAM_CHAPTERS.AEEE.some((c) => /Sets, Relations and Functions/i.test(c.title)));
  assert.ok(EXAM_CHAPTERS.AEEE.some((c) => /Mathematical Reasoning/i.test(c.title)));
  assert.ok(EXAM_CHAPTERS.AEEE.some((c) => /Electromagnetic Waves/i.test(c.title)));
  assert.ok(EXAM_CHAPTERS.CUCET.some((c) => /d- and f-Block/i.test(c.title)));
  assert.ok(EXAM_CHAPTERS.CUCET.some((c) => /Electromagnetic Waves/i.test(c.title)));
  assert.ok(EXAM_CHAPTERS.MET.some((c) => /Solid State/i.test(c.title)));
  assert.ok(EXAM_CHAPTERS.MET.some((c) => /Surface Chemistry/i.test(c.title)));
  assert.ok(EXAM_CHAPTERS.MET.some((c) => /Electromagnetic Waves/i.test(c.title)));
  assert.ok(EXAM_CHAPTERS.MET.some((c) => /Mathematical Induction/i.test(c.title)));

  // Common Core PCM exact counts
  assert.equal(COMMON_PCM_CHAPTERS.length, 76);
  assert.equal(COMMON_PCM_CHAPTERS.filter((c) => c.subject === 'Physics' && c.classLevel === 'Class 11').length, 14);
  assert.equal(COMMON_PCM_CHAPTERS.filter((c) => c.subject === 'Physics' && c.classLevel === 'Class 12').length, 15);
  assert.equal(COMMON_PCM_CHAPTERS.filter((c) => c.subject === 'Chemistry' && c.classLevel === 'Class 11').length, 10);
  assert.equal(COMMON_PCM_CHAPTERS.filter((c) => c.subject === 'Chemistry' && c.classLevel === 'Class 12').length, 12);
  assert.equal(COMMON_PCM_CHAPTERS.filter((c) => c.subject === 'Mathematics' && c.classLevel === 'Class 11').length, 12);
  assert.equal(COMMON_PCM_CHAPTERS.filter((c) => c.subject === 'Mathematics' && c.classLevel === 'Class 12').length, 13);
  assert.ok(COMMON_NON_PCM_CHAPTERS.length >= 6);
});

test('syllabus honesty: no chapter falsely claims confirmed in all seven syllabuses while GECET is unverified', () => {
  for (const ch of [...COMMON_PCM_CHAPTERS, ...COMMON_NON_PCM_CHAPTERS]) {
    assert.notEqual(
      ch.coverageStatus,
      'confirmed_all_seven',
      `Chapter ${ch.title} must not falsely claim all 7 official syllabuses are verified`
    );
    assert.equal(ch.examCoverage.length, 7);
    const gecet = ch.examCoverage.find((e) => e.examId === 'GECET');
    assert.equal(gecet?.status, 'unverified');
  }
});

test('progress math calculates theory, PYQ count, completion, and revision accurately', () => {
  const chapters = [{ id: 'a' }, { id: 'b' }];
  const stats = computeStatsForChapters(chapters, {
    a: { theoryDone: true, pyqCount: 42, pyqDone: true, revisionDone: true },
    b: { theoryDone: true, pyqCount: 15, pyqDone: false, revisionDone: false },
  });

  assert.equal(stats.totalChapters, 2);
  assert.equal(stats.fullyCompleted, 1);
  assert.equal(stats.inProgress, 1);
  assert.equal(stats.notStarted, 0);
  assert.equal(stats.theoryDone, 2);
  assert.equal(stats.pyqDone, 1);
  assert.equal(stats.revisionDone, 1);
  assert.equal(stats.totalPyqSolved, 57);
  // (2 + 1 + 1) / (2 * 3) = 4/6 = 67%
  assert.equal(stats.overallPercent, 67);
});

test('exam progress remains strictly isolated between JEE Main, other exams, and common core', () => {
  const state = createEmptyState();
  const jeeFirst = EXAM_CHAPTERS.JEE_MAIN[0].id;
  state.examProgress.JEE_MAIN[jeeFirst] = {
    theoryDone: true,
    pyqCount: 35,
    pyqDone: true,
    revisionDone: true,
  };

  assert.equal(computeExamStats(state, 'JEE_MAIN').fullyCompleted, 1);
  assert.equal(computeExamStats(state, 'KIITEE').fullyCompleted, 0);
  assert.equal(computeExamStats(state, 'LPUNEST').fullyCompleted, 0);
  assert.equal(computeCommonPcmStats(state).fullyCompleted, 0);
  assert.equal(computeAllExamsAggregateStats(state).totalPyqSolved, 35);
});

test('filter and sort chapters handle search, status, class, and priority ordering', () => {
  const list = [
    { id: '1', title: 'Waves', subject: 'Physics' as const, classLevel: 'Class 11' as const, priority: 'medium' as const, order: 1 },
    { id: '2', title: 'Electrostatics', subject: 'Physics' as const, classLevel: 'Class 12' as const, priority: 'high' as const, order: 2 },
    { id: '3', title: 'Solutions', subject: 'Chemistry' as const, classLevel: 'Class 12' as const, priority: 'high' as const, order: 3 },
  ];
  const progress = {
    '2': { theoryDone: true, pyqCount: 10, pyqDone: true, revisionDone: true },
  };

  const incompleteHigh = filterAndSortChapters(list, progress, {
    search: '',
    subject: 'all',
    classLevel: 'Class 12',
    status: 'incomplete',
    priority: 'high',
    sort: 'name',
  });
  assert.equal(incompleteHigh.length, 1);
  assert.equal(incompleteHigh[0].id, '3');

  const searchRes = filterAndSortChapters(list, progress, {
    search: 'electro',
    subject: 'Physics',
    classLevel: 'all',
    status: 'completed',
    priority: 'all',
    sort: 'order',
  });
  assert.equal(searchRes.length, 1);
  assert.equal(searchRes[0].title, 'Electrostatics');
});

test('study streak counts consecutive days ending today or yesterday', () => {
  const ref = new Date('2026-12-18T12:00:00Z');
  assert.equal(computeStudyStreak(['2026-12-16', '2026-12-17', '2026-12-18'], ref), 3);
  assert.equal(computeStudyStreak(['2026-12-16', '2026-12-17'], ref), 2);
  assert.equal(computeStudyStreak(['2026-12-14', '2026-12-15'], ref), 0);
});

test('legacy 6-exam localStorage state migrates safely with empty JEE_MAIN bucket', () => {
  const legacy = {
    schemaVersion: 2,
    examProgress: {
      KIITEE: { 'kiitee-phy-01': { theoryDone: true, pyqCount: 12, pyqDone: false, revisionDone: false } },
      LPUNEST: {},
      GECET: {},
      AEEE: {},
      CUCET: {},
      MET: {},
    },
    commonProgress: {},
    studyDates: ['2026-12-18'],
    recentActivity: [],
    preferences: { reducedMotion: false, enable3D: true, lastExamId: 'KIITEE' },
  };
  const migrated = migrateAndValidateState(legacy);
  assert.ok(migrated);
  assert.deepEqual(migrated!.examProgress.JEE_MAIN, {});
  assert.equal(migrated!.examProgress.KIITEE['kiitee-phy-01'].pyqCount, 12);
  assert.equal(migrated!.preferences.lastExamId, 'KIITEE');
});

test('JSON export and import round-trip preserves user progress and rejects malformed input', () => {
  let state = createEmptyState();
  const chId = EXAM_CHAPTERS.MET[0].id;
  state.examProgress.MET[chId] = {
    theoryDone: true,
    pyqCount: 24,
    pyqDone: false,
    revisionDone: true,
  };
  state = recordActivity(
    state,
    {
      scope: 'exam',
      examId: 'MET',
      chapterId: chId,
      chapterTitle: EXAM_CHAPTERS.MET[0].title,
      subject: 'Physics',
      classLevel: 'Class 11',
      action: 'Updated PYQ count (24)',
    },
    new Date('2026-12-18T10:00:00Z')
  );

  const exported = exportOrbitJson(state);
  assert.equal(JSON.parse(exported).app, 'Syllabus Checklist');

  const imported = parseImportedJson(exported);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.state.examProgress.MET[chId].pyqCount, 24);
    assert.equal(imported.state.examProgress.MET[chId].revisionDone, true);
    assert.equal(imported.state.recentActivity.length, 1);
  }

  const legacyExported = JSON.stringify({ ...JSON.parse(exported), app: 'ORBIT' });
  const legacyImported = parseImportedJson(legacyExported);
  assert.equal(legacyImported.ok, true);
  if (legacyImported.ok) {
    assert.equal(legacyImported.state.examProgress.MET[chId].pyqCount, 24);
  }

  const bad = parseImportedJson('{"hello":"world"}');
  assert.equal(bad.ok, false);
  if (!bad.ok) {
    assert.match(bad.error, /Syllabus Checklist/);
  }
});
