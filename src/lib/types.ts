export type ExamCode = 'KIITEE' | 'LPUNEST' | 'GECET' | 'AEEE' | 'CUCET' | 'MET' | 'JEEMAIN';
export type ClassName = 'Class 11' | 'Class 12';
export type CoverageStatus = 'included' | 'not-listed' | 'unverified';
export type CoverageKey = 'all-confirmed' | 'most' | 'selected' | 'not-verified';
export type PriorityTier = 'P1' | 'P2' | 'P3' | 'P4';
export type Stream = 'PCM' | 'FOUNDATION';

export interface TopicSourceRef {
  code: ExamCode;
  title: string;
  edition: string;
  status: 'verified-2027' | 'provisional-2026';
  statusLabel: string;
  url: string;
}

export interface TopicCoverage {
  status: CoverageStatus;
  evidence: string;
  source: TopicSourceRef;
}

export interface CommonTopic {
  id: string;
  stream: Stream;
  area: string;
  subject: string;
  class: ClassName | null;
  name: string;
  coverage: Record<ExamCode, TopicCoverage>;
  inclusionCount: number;
  verified2027Count: number;
  includedInVerified2027: ExamCode[];
  includedInProvisional: ExamCode[];
  unverifiedCount: number;
  allConfirmed: boolean;
  coverageKey: CoverageKey;
  coverageLabel: string;
  priorityTier: PriorityTier;
  priorityLabel: string;
  priorityScore: number;
  legacyKeys: string[];
  order: number;
}

export interface ChapterPriority {
  tier: PriorityTier;
  label: string;
  inclusionCount: number;
  mappedCount: number;
  score: number;
}

export interface Chapter {
  id: string;
  index: number;
  no: string;
  title: string;
  key: string;
  mappedCommonIds: string[];
  priority: ChapterPriority | null;
}

export interface ClassGroup {
  name: ClassName;
  chapters: Chapter[];
}

export interface SubjectGroup {
  name: string;
  order: number;
  classes: ClassGroup[];
}

export interface ExamInfo {
  code: ExamCode;
  fullName: string;
  shortName: string;
  description: string;
  accent: string;
  accentRgb: string;
  monogram: string;
  order: number;
  subjects: SubjectGroup[];
}

export interface SourceInfo {
  code: ExamCode;
  status: 'verified-2027' | 'provisional-2026';
  statusLabel: string;
  title: string;
  edition: string;
  published: string;
  url: string;
  home: string;
  note: string;
}

export interface OrbitData {
  meta: {
    app: string;
    version: number;
    checkDate: string;
    examOrder: ExamCode[];
    totalChapters: number;
    legacyExamCount: number;
    legacyCommonBooleanCount: number;
    chapterCounts: Record<ExamCode, number>;
    verification: {
      verified2027: ExamCode[];
      provisional2026: ExamCode[];
      confirmedAllCount: number;
      disk: { title: string; summary: string };
      labels: Record<CoverageKey, string>;
      labelCounts: Record<CoverageKey, number>;
    };
  };
  sources: Record<ExamCode, SourceInfo>;
  exams: ExamInfo[];
  commonPcm: CommonTopic[];
  commonFoundation: CommonTopic[];
}

// ---- Progress data ----

export interface LegacyValue {
  theory: boolean;
  pyq: number;
  pyqDone: boolean;
  revision: boolean;
}

/** Raw flat map kept under the legacy key `engEntranceTracker2027`. */
export type LegacyStore = Record<string, unknown>;

export interface CommonItem extends LegacyValue {
  updatedAt: number;
}

export interface CommonStore {
  version: 1;
  seededFromLegacy: boolean;
  items: Record<string, CommonItem>;
}

export type RecentKind = 'chapter' | 'common';

export interface RecentEntry {
  id: string;
  kind: RecentKind;
  exam?: ExamCode;
  key?: string;
  topicId?: string;
  title: string;
  context: string;
}

export interface LastStudied extends RecentEntry {
  timestamp: number;
}

export interface OrbitSettings {
  lastExam: ExamCode;
  graphics: 'auto' | 'static';
}

export interface OrbitMeta {
  version: 1;
  activity: Record<string, number>;
  recent: RecentEntry[];
  lastStudied: LastStudied | null;
  settings: OrbitSettings;
}

export interface OrbitState {
  legacy: LegacyStore;
  common: CommonStore;
  meta: OrbitMeta;
}

export interface FlatChapter extends Chapter {
  exam: ExamCode;
  subject: string;
  cls: ClassName;
  examOrder: number;
  subjectOrder: number;
  classOrder: number;
  globalOrder: number;
}

export interface ProgressStats {
  total: number;
  started: number;
  completed: number;
  theory: number;
  pyqDone: number;
  revision: number;
  pyqQuestions: number;
  completionPct: number;
  theoryPct: number;
  pyqPct: number;
  revisionPct: number;
}

export interface TargetItem {
  chapter: FlatChapter;
  value: LegacyValue;
  missing: string[];
}
