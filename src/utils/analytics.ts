import {
  ChapterDefinition,
  ChapterProgress,
  ClassLevel,
  CommonChapterDefinition,
  ExamId,
  OrbitStorageState,
  PriorityLevel,
  ProgressStats,
  SortOption,
  StatusFilter,
  SubjectId,
} from '../types/orbit';
import { COMMON_NON_PCM_CHAPTERS, COMMON_PCM_CHAPTERS, EXAM_CHAPTERS, EXAMS } from '../data/syllabus';
import { createEmptyChapterProgress } from './storage';

const PRIORITY_RANK: Record<PriorityLevel, number> = {
  high: 0,
  core: 1,
  medium: 2,
};

export function getChapterProgress(
  map: Record<string, ChapterProgress> | undefined,
  chapterId: string
): ChapterProgress {
  return map?.[chapterId] ?? createEmptyChapterProgress();
}

export function getChapterCompletionState(
  p: ChapterProgress
): 'completed' | 'in_progress' | 'not_started' {
  if (p.theoryDone && p.pyqDone && p.revisionDone) return 'completed';
  if (p.theoryDone || p.pyqDone || p.revisionDone || p.pyqCount > 0) return 'in_progress';
  return 'not_started';
}

export function getChapterCompletionPercent(p: ChapterProgress): number {
  const done = (p.theoryDone ? 1 : 0) + (p.pyqDone ? 1 : 0) + (p.revisionDone ? 1 : 0);
  return Math.round((done / 3) * 100);
}

export function computeStatsForChapters(
  chapters: Array<{ id: string }>,
  progressMap: Record<string, ChapterProgress> | undefined
): ProgressStats {
  const totalChapters = chapters.length;
  let fullyCompleted = 0;
  let inProgress = 0;
  let notStarted = 0;
  let theoryDone = 0;
  let pyqDone = 0;
  let revisionDone = 0;
  let totalPyqSolved = 0;

  for (const ch of chapters) {
    const p = getChapterProgress(progressMap, ch.id);
    if (p.theoryDone) theoryDone++;
    if (p.pyqDone) pyqDone++;
    if (p.revisionDone) revisionDone++;
    totalPyqSolved += Number.isFinite(p.pyqCount) && p.pyqCount > 0 ? p.pyqCount : 0;

    const status = getChapterCompletionState(p);
    if (status === 'completed') fullyCompleted++;
    else if (status === 'in_progress') inProgress++;
    else notStarted++;
  }

  const denom = totalChapters > 0 ? totalChapters : 1;
  const overallPercent =
    totalChapters === 0
      ? 0
      : Math.round(((theoryDone + pyqDone + revisionDone) / (totalChapters * 3)) * 100);

  return {
    totalChapters,
    fullyCompleted,
    inProgress,
    notStarted,
    theoryDone,
    pyqDone,
    revisionDone,
    totalPyqSolved,
    overallPercent,
    theoryPercent: totalChapters === 0 ? 0 : Math.round((theoryDone / denom) * 100),
    pyqPercent: totalChapters === 0 ? 0 : Math.round((pyqDone / denom) * 100),
    revisionPercent: totalChapters === 0 ? 0 : Math.round((revisionDone / denom) * 100),
  };
}

export function computeExamStats(state: OrbitStorageState, examId: ExamId): ProgressStats {
  return computeStatsForChapters(EXAM_CHAPTERS[examId], state.examProgress[examId]);
}

export function computeCommonPcmStats(state: OrbitStorageState): ProgressStats {
  return computeStatsForChapters(COMMON_PCM_CHAPTERS, state.commonProgress);
}

export function computeCommonNonPcmStats(state: OrbitStorageState): ProgressStats {
  return computeStatsForChapters(COMMON_NON_PCM_CHAPTERS, state.commonProgress);
}

/**
 * Computes aggregate preparation across all 7 exams (strictly real saved checklist data).
 */
export function computeAllExamsAggregateStats(state: OrbitStorageState): ProgressStats {
  let totalChapters = 0;
  let fullyCompleted = 0;
  let inProgress = 0;
  let notStarted = 0;
  let theoryDone = 0;
  let pyqDone = 0;
  let revisionDone = 0;
  let totalPyqSolved = 0;

  for (const exam of EXAMS) {
    const s = computeExamStats(state, exam.id);
    totalChapters += s.totalChapters;
    fullyCompleted += s.fullyCompleted;
    inProgress += s.inProgress;
    notStarted += s.notStarted;
    theoryDone += s.theoryDone;
    pyqDone += s.pyqDone;
    revisionDone += s.revisionDone;
    totalPyqSolved += s.totalPyqSolved;
  }

  const denom = totalChapters > 0 ? totalChapters : 1;
  return {
    totalChapters,
    fullyCompleted,
    inProgress,
    notStarted,
    theoryDone,
    pyqDone,
    revisionDone,
    totalPyqSolved,
    overallPercent:
      totalChapters === 0
        ? 0
        : Math.round(((theoryDone + pyqDone + revisionDone) / (totalChapters * 3)) * 100),
    theoryPercent: totalChapters === 0 ? 0 : Math.round((theoryDone / denom) * 100),
    pyqPercent: totalChapters === 0 ? 0 : Math.round((pyqDone / denom) * 100),
    revisionPercent: totalChapters === 0 ? 0 : Math.round((revisionDone / denom) * 100),
  };
}

export function computeSubjectBreakdown(
  state: OrbitStorageState,
  scope: 'all_exams' | 'common_pcm' | ExamId
): Array<{ subject: SubjectId; stats: ProgressStats }> {
  const subjects: SubjectId[] =
    scope === 'common_pcm'
      ? ['Physics', 'Chemistry', 'Mathematics']
      : scope === 'all_exams'
        ? ['Physics', 'Chemistry', 'Mathematics', 'English', 'Aptitude']
        : EXAMS.find((e) => e.id === scope)?.subjects ?? ['Physics', 'Chemistry', 'Mathematics'];

  return subjects.map((subject) => {
    if (scope === 'common_pcm') {
      const ch = COMMON_PCM_CHAPTERS.filter((c) => c.subject === subject);
      return { subject, stats: computeStatsForChapters(ch, state.commonProgress) };
    }
    if (scope === 'all_exams') {
      let totalChapters = 0;
      let fullyCompleted = 0;
      let inProgress = 0;
      let notStarted = 0;
      let theoryDone = 0;
      let pyqDone = 0;
      let revisionDone = 0;
      let totalPyqSolved = 0;
      for (const exam of EXAMS) {
        const ch = EXAM_CHAPTERS[exam.id].filter((c) => c.subject === subject);
        const s = computeStatsForChapters(ch, state.examProgress[exam.id]);
        totalChapters += s.totalChapters;
        fullyCompleted += s.fullyCompleted;
        inProgress += s.inProgress;
        notStarted += s.notStarted;
        theoryDone += s.theoryDone;
        pyqDone += s.pyqDone;
        revisionDone += s.revisionDone;
        totalPyqSolved += s.totalPyqSolved;
      }
      const denom = totalChapters > 0 ? totalChapters : 1;
      return {
        subject,
        stats: {
          totalChapters,
          fullyCompleted,
          inProgress,
          notStarted,
          theoryDone,
          pyqDone,
          revisionDone,
          totalPyqSolved,
          overallPercent:
            totalChapters === 0
              ? 0
              : Math.round(((theoryDone + pyqDone + revisionDone) / (totalChapters * 3)) * 100),
          theoryPercent: totalChapters === 0 ? 0 : Math.round((theoryDone / denom) * 100),
          pyqPercent: totalChapters === 0 ? 0 : Math.round((pyqDone / denom) * 100),
          revisionPercent: totalChapters === 0 ? 0 : Math.round((revisionDone / denom) * 100),
        },
      };
    }
    const ch = EXAM_CHAPTERS[scope].filter((c) => c.subject === subject);
    return { subject, stats: computeStatsForChapters(ch, state.examProgress[scope]) };
  });
}

export function computeClassBreakdown(state: OrbitStorageState): {
  class11: ProgressStats;
  class12: ProgressStats;
} {
  const c11: Array<{ id: string }> = [];
  const c12: Array<{ id: string }> = [];
  const mergedMap: Record<string, ChapterProgress> = {};

  for (const ch of COMMON_PCM_CHAPTERS) {
    mergedMap[ch.id] = getChapterProgress(state.commonProgress, ch.id);
    if (ch.classLevel === 'Class 11') c11.push(ch);
    else if (ch.classLevel === 'Class 12') c12.push(ch);
  }

  for (const exam of EXAMS) {
    for (const ch of EXAM_CHAPTERS[exam.id]) {
      const key = `${exam.id}:${ch.id}`;
      mergedMap[key] = getChapterProgress(state.examProgress[exam.id], ch.id);
      if (ch.classLevel === 'Class 11') c11.push({ id: key });
      else if (ch.classLevel === 'Class 12') c12.push({ id: key });
    }
  }

  return {
    class11: computeStatsForChapters(c11, mergedMap),
    class12: computeStatsForChapters(c12, mergedMap),
  };
}

export function filterAndSortChapters<
  T extends Pick<
    ChapterDefinition | CommonChapterDefinition,
    'id' | 'title' | 'subject' | 'classLevel' | 'priority' | 'order'
  >,
>(
  chapters: T[],
  progressMap: Record<string, ChapterProgress> | undefined,
  opts: {
    search: string;
    subject: SubjectId | 'all';
    classLevel: ClassLevel | 'all';
    status: StatusFilter;
    priority: PriorityLevel | 'all';
    sort: SortOption;
  }
): T[] {
  const q = opts.search.trim().toLowerCase();

  const filtered = chapters.filter((ch) => {
    if (opts.subject !== 'all' && ch.subject !== opts.subject) return false;
    if (opts.classLevel !== 'all' && ch.classLevel !== opts.classLevel) return false;
    if (opts.priority !== 'all' && ch.priority !== opts.priority) return false;
    if (q && !ch.title.toLowerCase().includes(q) && !ch.subject.toLowerCase().includes(q)) {
      return false;
    }

    if (opts.status !== 'all') {
      const p = getChapterProgress(progressMap, ch.id);
      const state = getChapterCompletionState(p);
      if (opts.status === 'incomplete' && state === 'completed') return false;
      if (opts.status === 'in_progress' && state !== 'in_progress') return false;
      if (opts.status === 'completed' && state !== 'completed') return false;
      if (opts.status === 'theory_done' && !p.theoryDone) return false;
      if (opts.status === 'pyq_done' && !p.pyqDone) return false;
      if (opts.status === 'revision_done' && !p.revisionDone) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (opts.sort === 'name') return a.title.localeCompare(b.title);
    if (opts.sort === 'priority') {
      const d = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      return d !== 0 ? d : a.order - b.order;
    }
    if (opts.sort === 'progress') {
      const pa = getChapterCompletionPercent(getChapterProgress(progressMap, a.id));
      const pb = getChapterCompletionPercent(getChapterProgress(progressMap, b.id));
      return pb !== pa ? pb - pa : a.order - b.order;
    }
    return a.order - b.order;
  });
}

export function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Not studied yet';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}
