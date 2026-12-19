import raw from '../data/orbit.json';
import type {
  Chapter,
  CommonTopic,
  CoverageKey,
  ExamCode,
  ExamInfo,
  FlatChapter,
  OrbitData,
  SourceInfo,
} from './types';

export const orbitData = raw as unknown as OrbitData;
export const EXAM_CODES = orbitData.meta.examOrder;
export const exams: ExamInfo[] = orbitData.exams;
export const commonPcm: CommonTopic[] = orbitData.commonPcm;
export const commonFoundation: CommonTopic[] = orbitData.commonFoundation;
export const allCommonTopics: CommonTopic[] = [...commonPcm, ...commonFoundation];
export const sourceList: SourceInfo[] = EXAM_CODES.map((code) => orbitData.sources[code]);

export const examByCode = Object.fromEntries(exams.map((exam) => [exam.code, exam])) as Record<ExamCode, ExamInfo>;
export const topicById = Object.fromEntries(allCommonTopics.map((topic) => [topic.id, topic])) as Record<string, CommonTopic>;

export const SUBJECT_ORDER = ['Physics', 'Chemistry', 'Mathematics', 'English', 'Aptitude & Reasoning'];

/** Human-readable exam name for prose ("JEEMAIN" reads better as "JEE Main"). */
export function examDisplayName(code: ExamCode): string {
  return code === 'JEEMAIN' ? 'JEE Main' : code;
}

/** "A, B and C" for prose lists of exam codes. */
export function joinExamNames(codes: ExamCode[]): string {
  const names = codes.map(examDisplayName);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function flattenExam(exam: ExamInfo): FlatChapter[] {
  const result: FlatChapter[] = [];
  let globalOrder = 0;
  exam.subjects.forEach((subject, subjectOrder) => {
    subject.classes.forEach((cls, classOrder) => {
      cls.chapters.forEach((chapter) => {
        globalOrder += 1;
        result.push({
          ...chapter,
          exam: exam.code,
          subject: subject.name,
          cls: cls.name,
          examOrder: exam.order,
          subjectOrder,
          classOrder,
          globalOrder,
        });
      });
    });
  });
  return result;
}

export const flatChaptersByExam = Object.fromEntries(
  exams.map((exam) => [exam.code, flattenExam(exam)]),
) as Record<ExamCode, FlatChapter[]>;

export const allFlatChapters: FlatChapter[] = EXAM_CODES.flatMap((code) => flatChaptersByExam[code]);
export const totalChapters = allFlatChapters.length;

const chapterLookup = new Map<string, FlatChapter>();
for (const chapter of allFlatChapters) chapterLookup.set(`${chapter.exam}::${chapter.key}`, chapter);

export function getFlatChapter(exam: ExamCode, key: string): FlatChapter | undefined {
  return chapterLookup.get(`${exam}::${key}`);
}

export function getChapterByLookupKey(lookupKey: string): FlatChapter | undefined {
  return chapterLookup.get(lookupKey);
}

export function chapterContext(chapter: Pick<FlatChapter, 'cls' | 'subject'>): string {
  return `${chapter.cls} · ${chapter.subject}`;
}

export function chapterDomId(chapter: Pick<Chapter, 'id'>): string {
  return `chapter-${chapter.id}`;
}

export function topicDomId(topic: Pick<CommonTopic, 'id'>): string {
  return `topic-${topic.id}`;
}

/** Lightweight completion for metadata-only uses e.g. exam cards when charting data isn't needed. */
export function countExamChapters(exam: ExamInfo): number {
  return exam.subjects.reduce((total, subject) => total + subject.classes.reduce((sum, cls) => sum + cls.chapters.length, 0), 0);
}

export function getSubjectNames(exam: ExamInfo): string[] {
  return exam.subjects.map((subject) => subject.name);
}

export const coverageMeta: Record<CoverageKey, { label: string; short: string; description: string }> = {
  'all-confirmed': {
    label: orbitData.meta.verification.labels['all-confirmed'],
    short: 'All seven official 2027 syllabuses',
    description:
      'Reserved for topics explicitly confirmed in all seven official 2027 documents. Currently 0 — three exams have not published topic-wise 2027 syllabi yet.',
  },
  most: {
    label: orbitData.meta.verification.labels.most,
    short: '4 or more of 7 latest official editions',
    description:
      'Explicitly listed in at least four of the seven latest official syllabus documents (2027 where published, otherwise the latest official 2026 edition). Check each card for per-exam verification status.',
  },
  selected: {
    label: orbitData.meta.verification.labels.selected,
    short: '1–3 of 7 latest official editions',
    description:
      'Explicitly listed in one to three of the latest official syllabus documents available. A useful differentiator, not a universal topic.',
  },
  'not-verified': {
    label: orbitData.meta.verification.labels['not-verified'],
    short: 'No official inclusion evidence yet',
    description: 'No available official document explicitly lists this topic, or only unverified exam sections mention it.',
  },
};

export const priorityMeta: Record<'P1' | 'P2' | 'P3' | 'P4', { label: string; short: string }> = {
  P1: { label: 'Core priority', short: 'P1' },
  P2: { label: 'High priority', short: 'P2' },
  P3: { label: 'Targeted priority', short: 'P3' },
  P4: { label: 'Watchlist', short: 'P4' },
};
