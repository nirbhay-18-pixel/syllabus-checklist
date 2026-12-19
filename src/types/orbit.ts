export type ExamId =
  | 'JEE_MAIN'
  | 'KIITEE'
  | 'LPUNEST'
  | 'GECET'
  | 'AEEE'
  | 'CUCET'
  | 'MET';

export type SubjectId =
  | 'Physics'
  | 'Chemistry'
  | 'Mathematics'
  | 'English'
  | 'Aptitude';

export type PcmSubjectId = 'Physics' | 'Chemistry' | 'Mathematics';

export type ClassLevel = 'Class 11' | 'Class 12' | 'General';

export type PriorityLevel = 'high' | 'medium' | 'core';

export type CoverageStatus =
  | 'confirmed_all_seven'
  | 'most_exams'
  | 'selected_exams'
  | 'not_verified';

export type NavSection =
  | 'overview'
  | 'exams'
  | 'tracker'
  | 'common'
  | 'progress'
  | 'settings';

export type StatusFilter =
  | 'all'
  | 'incomplete'
  | 'in_progress'
  | 'completed'
  | 'theory_done'
  | 'pyq_done'
  | 'revision_done';

export type SortOption = 'order' | 'name' | 'priority' | 'progress';

export interface ChapterDefinition {
  id: string;
  examId: ExamId;
  code: string;
  title: string;
  subject: SubjectId;
  classLevel: ClassLevel;
  priority: PriorityLevel;
  order: number;
  note?: string;
}

export interface ExamCoverageEntry {
  examId: ExamId;
  status: 'confirmed' | 'unverified' | 'omitted_or_variant';
  evidence: string;
  source: string;
}

export interface CommonChapterDefinition {
  id: string;
  code: string;
  title: string;
  subject: SubjectId;
  classLevel: ClassLevel;
  priority: PriorityLevel;
  order: number;
  isNonPcm?: boolean;
  coverageStatus: CoverageStatus;
  coverageSummary: string;
  examCoverage: ExamCoverageEntry[];
}

export interface ExamMeta {
  id: ExamId;
  name: string;
  fullName: string;
  shortDescription: string;
  patternSummary: string;
  accentHex: string;
  syllabusSource: string;
  syllabusStatus: 'verified' | 'unverified';
  subjects: SubjectId[];
  orbitalIndex: string;
}

export interface ChapterProgress {
  theoryDone: boolean;
  pyqCount: number;
  pyqDone: boolean;
  revisionDone: boolean;
  updatedAt?: string;
}

export interface ActivityEntry {
  id: string;
  scope: 'exam' | 'common';
  examId?: ExamId;
  chapterId: string;
  chapterTitle: string;
  subject: SubjectId;
  classLevel: ClassLevel;
  action: string;
  timestamp: string;
}

export interface StudyPreferences {
  reducedMotion: boolean;
  enable3D: boolean;
  lastExamId: ExamId;
}

export interface OrbitStorageState {
  schemaVersion: 2;
  /** Per-exam progress map: examProgress[examId][chapterId] */
  examProgress: Record<ExamId, Record<string, ChapterProgress>>;
  /** Common core & non-PCM common chapters progress map */
  commonProgress: Record<string, ChapterProgress>;
  /** Dates studied in YYYY-MM-DD format for accurate streak tracking */
  studyDates: string[];
  /** Recent update log for Recently Updated Chapters panel */
  recentActivity: ActivityEntry[];
  preferences: StudyPreferences;
}

export interface ProgressStats {
  totalChapters: number;
  fullyCompleted: number;
  inProgress: number;
  notStarted: number;
  theoryDone: number;
  pyqDone: number;
  revisionDone: number;
  totalPyqSolved: number;
  /** Weighted overall percentage: (theoryDone + pyqDone + revisionDone) / (total * 3) * 100 */
  overallPercent: number;
  theoryPercent: number;
  pyqPercent: number;
  revisionPercent: number;
}
