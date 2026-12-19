import { describe, expect, it } from 'vitest';
import legacyRef from '../data/legacy-reference.json';
import legacyCommonMap from '../data/legacy-common-map.json';
import {
  EXAM_CODES,
  allCommonTopics,
  allFlatChapters,
  commonFoundation,
  commonPcm,
  coverageMeta,
  examByCode,
  exams,
  flatChaptersByExam,
  getFlatChapter,
  orbitData,
  priorityMeta,
  sourceList,
  topicById,
  totalChapters,
} from './data';
import type { CoverageKey, ExamCode } from './types';

const ALLOWED_LABELS: Record<CoverageKey, string> = {
  'all-confirmed': 'Confirmed in all seven official syllabuses',
  most: 'Included in most exams',
  selected: 'Included in selected exams',
  'not-verified': 'Not verified yet',
};

const SEVEN_EXAMS: ExamCode[] = ['KIITEE', 'LPUNEST', 'GECET', 'AEEE', 'CUCET', 'MET', 'JEEMAIN'];
const VERIFIED_2027: ExamCode[] = ['KIITEE', 'LPUNEST', 'CUCET', 'JEEMAIN'];
const PROVISIONAL_2026: ExamCode[] = ['GECET', 'AEEE', 'MET'];

type LegacyRef = {
  exams: Record<string, Record<string, Record<string, string>>>;
  common: Record<string, string>;
};
const legacy = legacyRef as unknown as LegacyRef;

describe('exam chapter dataset', () => {
  it('preserves all 378 legacy chapter rows and adds 67 JEE Main chapters (445 total)', () => {
    expect(exams).toHaveLength(7);
    expect(EXAM_CODES).toEqual(SEVEN_EXAMS);
    expect(totalChapters).toBe(445);
    expect(allFlatChapters).toHaveLength(445);

    const counts = Object.fromEntries(EXAM_CODES.map((code) => [code, flatChaptersByExam[code].length]));
    expect(counts).toEqual({
      KIITEE: 64,
      LPUNEST: 61,
      GECET: 68,
      AEEE: 57,
      CUCET: 70,
      MET: 58,
      JEEMAIN: 67,
    });
    expect(orbitData.meta.chapterCounts).toEqual(counts);
    expect(orbitData.meta.legacyExamCount).toBe(7);
    expect(orbitData.meta.totalChapters).toBe(445);
  });

  it('adds JEE Main Paper 1 (B.E./B.Tech.) as an independent PCM-only exam', () => {
    const jee = examByCode.JEEMAIN;
    expect(jee.fullName).toBe('Joint Entrance Examination (Main)');
    expect(jee.order).toBe(6);
    expect(jee.subjects.map((subject) => subject.name)).toEqual(['Physics', 'Chemistry', 'Mathematics']);
    expect(
      jee.subjects.map((subject) => subject.classes.reduce((sum, cls) => sum + cls.chapters.length, 0)),
    ).toEqual([21, 23, 23]);
    expect(jee.subjects.every((subject) => subject.classes.map((cls) => cls.name).join() === 'Class 11,Class 12')).toBe(true);
    expect(flatChaptersByExam.JEEMAIN.some((c) => c.subject === 'English' || c.subject === 'Aptitude & Reasoning')).toBe(false);

    const allKeys = allFlatChapters.map((chapter) => chapter.key);
    expect(new Set(allKeys).size).toBe(allKeys.length);
    for (const chapter of allFlatChapters) {
      expect(chapter.key.startsWith(`${chapter.exam}::${chapter.subject}::${chapter.cls}::`)).toBe(true);
    }
  });

  it('keeps English and Aptitude & Reasoning subjects and both PCM class groups', () => {
    const subjectNames = new Set(allFlatChapters.map((chapter) => chapter.subject));
    expect(subjectNames).toEqual(new Set(['Physics', 'Chemistry', 'Mathematics', 'English', 'Aptitude & Reasoning']));

    expect(flatChaptersByExam.LPUNEST.some((c) => c.subject === 'English' && c.cls === 'Class 11')).toBe(true);
    expect(flatChaptersByExam.GECET.some((c) => c.subject === 'Aptitude & Reasoning' && c.cls === 'Class 12')).toBe(true);
    expect(flatChaptersByExam.KIITEE.some((c) => c.subject === 'English')).toBe(false);

    for (const code of EXAM_CODES) {
      const pcm = flatChaptersByExam[code].filter((c) => ['Physics', 'Chemistry', 'Mathematics'].includes(c.subject));
      expect(pcm.some((c) => c.cls === 'Class 11')).toBe(true);
      expect(pcm.some((c) => c.cls === 'Class 12')).toBe(true);
    }
  });

  it('keeps all six legacy exams row-for-row against the extracted reference, with JEE Main appended', () => {
    const legacyExams = exams.filter((exam) => exam.code !== 'JEEMAIN');
    expect(legacyExams).toHaveLength(6);
    for (const exam of legacyExams) {
      const legacyExam = legacy.exams[exam.code];
      expect(Object.keys(legacyExam)).toEqual(exam.subjects.map((subject) => subject.name));
      exam.subjects.forEach((subject, subjectIndex) => {
        expect(subject.order).toBe(subjectIndex);
        const legacySubject = legacyExam[subject.name];
        expect(Object.keys(legacySubject)).toEqual(subject.classes.map((cls) => cls.name));
        subject.classes.forEach((cls) => {
          expect(cls.chapters.map((c) => c.title)).toEqual(legacySubject[cls.name].split('|'));
        });
      });
    }

    const legacyRows = Object.entries(legacy.exams).flatMap(([exam, subjects]) =>
      Object.entries(subjects).flatMap(([subject, classes]) =>
        Object.entries(classes).flatMap(([cls, titles]) =>
          titles.split('|').map((title) => `${exam}::${subject}::${cls}::${title}`),
        ),
      ),
    );
    expect(legacyRows).toHaveLength(378);
    expect(allFlatChapters.filter((c) => c.exam !== 'JEEMAIN').map((c) => c.key)).toEqual(legacyRows);
    expect(exams[exams.length - 1].code).toBe('JEEMAIN');
    expect(legacy.exams.JEEMAIN).toBeUndefined();
  });

  it('numbers chapters sequentially inside every subject/class group with lookup support', () => {
    for (const chapter of allFlatChapters) {
      expect(chapter.no).toBe(String(chapter.index).padStart(2, '0'));
      expect(chapter.index).toBeGreaterThanOrEqual(1);
      expect(chapter.title.length).toBeGreaterThan(0);
      expect(getFlatChapter(chapter.exam, chapter.key)).toBe(chapter);
      expect(chapter.mappedCommonIds.every((id) => id in topicById)).toBe(true);
    }
    for (const exam of exams) {
      for (const subject of exam.subjects) {
        for (const cls of subject.classes) {
          expect(cls.chapters.map((c) => c.index)).toEqual(cls.chapters.map((_, i) => i + 1));
        }
      }
    }
  });

  it('defines names, descriptions and restrained exam identities for every exam', () => {
    const expectedFullNames: Record<ExamCode, string> = {
      KIITEE: 'Kalinga Institute of Industrial Technology Entrance Examination',
      LPUNEST: 'Lovely Professional University National Entrance and Scholarship Test',
      GECET: 'Graphic Era Common Entrance Test',
      AEEE: 'Amrita Entrance Examination – Engineering',
      CUCET: 'Chandigarh University Common Entrance Test',
      MET: 'Manipal Entrance Test',
      JEEMAIN: 'Joint Entrance Examination (Main)',
    };
    expect(Object.keys(expectedFullNames)).toHaveLength(7);
    for (const exam of exams) {
      expect(exam.fullName).toBe(expectedFullNames[exam.code]);
      expect(exam.description.length).toBeGreaterThan(30);
      expect(exam.accent).toMatch(/^#[0-9a-f]{6}$/i);
      expect(exam.accentRgb).toMatch(/^\d{1,3}, \d{1,3}, \d{1,3}$/);
      expect(exam.monogram).toBe(exam.code[0]);
      expect(examByCode[exam.code]).toBe(exam);
    }
  });
});

describe('common core topics', () => {
  it('contains exactly 66 PCM topics and 12 separate foundation topics', () => {
    expect(commonPcm).toHaveLength(66);
    expect(commonFoundation).toHaveLength(12);
    expect(allCommonTopics).toHaveLength(78);
    expect(new Set(allCommonTopics.map((topic) => topic.id)).size).toBe(78);
    expect(commonPcm.every((topic) => topic.stream === 'PCM' && topic.class !== null)).toBe(true);
    expect(commonFoundation.every((topic) => topic.stream === 'FOUNDATION' && topic.class === null)).toBe(true);
    const pcmAreas = new Set(commonPcm.map((topic) => topic.area));
    expect(pcmAreas).toEqual(new Set(['Physics', 'Chemistry', 'Mathematics']));
    const foundationAreas = new Set(commonFoundation.map((topic) => topic.area));
    expect(foundationAreas.size).toBe(2);
    expect([...foundationAreas].join(' ')).toMatch(/English/);
    expect([...foundationAreas].join(' ')).toMatch(/Aptitude/);
  });

  it('uses only the four allowed coverage labels with matching keys and counts', () => {
    for (const topic of allCommonTopics) {
      expect(ALLOWED_LABELS[topic.coverageKey]).toBe(topic.coverageLabel);
      const includes = EXAM_CODES.filter((code) => topic.coverage[code].status === 'included');
      expect(topic.inclusionCount).toBe(includes.length);

      const covered = EXAM_CODES.filter((code) => topic.coverage[code].status !== 'not-listed').length;
      const expectedKey: CoverageKey =
        topic.allConfirmed ? 'all-confirmed' : covered >= 4 ? 'most' : covered >= 1 ? 'selected' : 'not-verified';
      expect(topic.coverageKey).toBe(expectedKey);
    }
    expect(Object.values(coverageMeta).map((meta) => meta.label)).toEqual(Object.values(ALLOWED_LABELS));
  });

  it('never claims all-seven confirmation while three exams are provisional', () => {
    expect(orbitData.meta.verification.verified2027).toEqual(VERIFIED_2027);
    expect(orbitData.meta.verification.provisional2026).toEqual(PROVISIONAL_2026);
    expect(orbitData.meta.verification.confirmedAllCount).toBe(0);
    const labelCounts: Record<CoverageKey, number> = {
      'all-confirmed': 0,
      most: 0,
      selected: 0,
      'not-verified': 0,
    };
    for (const topic of allCommonTopics) {
      labelCounts[topic.coverageKey] += 1;
      expect(topic.coverageKey).not.toBe('all-confirmed');
      expect(topic.allConfirmed).toBe(false);
      expect(topic.verified2027Count).toBeLessThanOrEqual(4);
      expect([...topic.includedInVerified2027].sort()).toEqual(
        includesOf(topic, 'included').filter((code) => VERIFIED_2027.includes(code)).sort(),
      );
      expect([...topic.includedInProvisional].sort()).toEqual(
        includesOf(topic, 'included').filter((code) => PROVISIONAL_2026.includes(code)).sort(),
      );
    }
    expect(labelCounts).toEqual(orbitData.meta.verification.labelCounts);
    expect(labelCounts['all-confirmed']).toBe(0);
    expect(labelCounts.most).toBe(69);
    expect(labelCounts.selected).toBe(9);
    expect(labelCounts['not-verified']).toBe(0);
  });

  it('applies the JEE Main 2027 Paper 1 coverage honestly to every common-core topic', () => {
    expect(orbitData.sources.JEEMAIN.status).toBe('verified-2027');
    expect(orbitData.sources.JEEMAIN.edition).toBe('2027');
    expect(orbitData.sources.JEEMAIN.title).toMatch(/JEE \(Main\) 2027.*Paper 1/);
    expect(orbitData.sources.JEEMAIN.url).toMatch(/^https:\/\/cdnbbsr\.s3waas\.gov\.in\/.*\.pdf$/);

    // Paper 1 lists Physics, Chemistry and Mathematics: every PCM topic is included except Linear Programming.
    const notListedPcm = commonPcm.filter((topic) => topic.coverage.JEEMAIN.status !== 'included');
    expect(notListedPcm.map((topic) => topic.id)).toEqual(['m12-12']);
    expect(topicById['m12-12'].coverage.JEEMAIN.status).toBe('not-listed');
    expect(topicById['m12-12'].coverage.JEEMAIN.evidence).toMatch(/Linear Programming/);
    expect(topicById['p11-08'].coverage.JEEMAIN.evidence).toMatch(/Unit 8 — Thermodynamics.*Unit 9 — Kinetic Theory/);
    expect(topicById['m11-01'].coverage.JEEMAIN.status).toBe('included');
    expect(topicById['m12-13'].coverage.JEEMAIN.status).toBe('included');
    for (const topic of commonPcm.filter((t) => t.coverage.JEEMAIN.status === 'included')) {
      expect(topic.coverage.JEEMAIN.evidence).toMatch(/Unit \d+/);
      expect(topic.coverage.JEEMAIN.source.url).toBe(orbitData.sources.JEEMAIN.url);
    }

    // Paper 1 has no English or aptitude section (those belong to Paper 2A B.Arch.).
    for (const topic of commonFoundation) {
      expect(topic.coverage.JEEMAIN.status, topic.id).toBe('not-listed');
      expect(topic.coverage.JEEMAIN.evidence).toMatch(/Paper 1/);
    }
    expect(topicById['apt-01'].coverage.JEEMAIN.evidence).toMatch(/Paper 2A \(B\.Arch\.\)/);
    expect(topicById['eng-01'].coverage.JEEMAIN.evidence).toMatch(/Physics, Chemistry and Mathematics only/);

    // Every JEE Main chapter mapped to a common topic gets a priority badge; unmapped chapters stay unlabelled.
    const jeeChapters = flatChaptersByExam.JEEMAIN;
    expect(jeeChapters.filter((chapter) => chapter.mappedCommonIds.length > 0).length).toBe(61);
    expect(jeeChapters.filter((chapter) => chapter.priority !== null).length).toBe(61);
    expect(jeeChapters.find((chapter) => chapter.title === 'Experimental Skills')!.priority).toBeNull();
  });

  it('records evidence, status and official source for every exam of every topic', () => {
    const verified = new Set<ExamCode>(VERIFIED_2027);
    for (const topic of allCommonTopics) {
      for (const code of EXAM_CODES) {
        const coverage = topic.coverage[code];
        expect(coverage, `${topic.id} ${code}`).toBeTruthy();
        expect(['included', 'not-listed', 'unverified']).toContain(coverage.status);
        expect(coverage.evidence.trim().length).toBeGreaterThanOrEqual(5);
        expect(coverage.evidence).not.toMatch(/^(n\/a|none|unknown|todo|tbd)$/i);
        expect(coverage.source.code).toBe(code);
        expect(coverage.source.title.length).toBeGreaterThan(5);
        expect(coverage.source.url).toMatch(/^https:\/\//);
        expect(coverage.source.status).toBe(verified.has(code) ? 'verified-2027' : 'provisional-2026');
        expect(coverage.source.edition).toBe(verified.has(code) ? '2027' : '2026');
        expect(coverage.source.statusLabel.length).toBeGreaterThan(5);
        expect(coverage.source.url).toBe(orbitData.sources[code].url);
      }
    }
  });

  it('publishes seven official sources with honest verification status', () => {
    expect(sourceList).toHaveLength(7);
    const statuses = Object.fromEntries(sourceList.map((source) => [source.code, source.status]));
    expect(statuses).toEqual({
      KIITEE: 'verified-2027',
      LPUNEST: 'verified-2027',
      GECET: 'provisional-2026',
      AEEE: 'provisional-2026',
      CUCET: 'verified-2027',
      MET: 'provisional-2026',
      JEEMAIN: 'verified-2027',
    });
    expect(orbitData.meta.verification.disk.summary).toMatch(/JEE Main/);
    expect(orbitData.meta.verification.disk.summary).toMatch(/all seven official/i);
    for (const source of sourceList) {
      expect(source.url).toMatch(/^https:\/\//);
      expect(source.note.length).toBeGreaterThan(30);
      expect(source.published.length).toBeGreaterThan(3);
      expect(source.home).toMatch(/^https:\/\//);
    }
    expect(orbitData.meta.verification.disk.summary).toMatch(/provisional/i);
  });

  it('assigns priority tiers that agree with inclusion counts and scores', () => {
    for (const topic of allCommonTopics) {
      expect(Object.keys(priorityMeta)).toContain(topic.priorityTier);
      expect(topic.priorityLabel).toBe(priorityMeta[topic.priorityTier].label);
      expect(topic.priorityScore).toBeGreaterThan(0);
      if (topic.priorityTier === 'P1') expect(topic.inclusionCount).toBeGreaterThanOrEqual(6);
      if (topic.priorityTier === 'P2') expect(topic.inclusionCount).toBe(5);
      if (topic.priorityTier === 'P3') expect([3, 4]).toContain(topic.inclusionCount);
      if (topic.priorityTier === 'P4') expect(topic.inclusionCount).toBeLessThanOrEqual(2);
    }
  });

  it('keeps every legacy COMMON boolean mapped to valid topics', () => {
    const map = legacyCommonMap as Record<string, string[]>;
    const legacyCommonKeys = Object.entries(legacy.common).flatMap(([subject, titles]) =>
      titles.split('|').map((title) => `COMMON::${subject}::${title}`),
    );
    expect(legacyCommonKeys).toHaveLength(45);
    expect(Object.keys(map).sort()).toEqual([...legacyCommonKeys].sort());
    const usedIds = new Set<string>();
    for (const [key, ids] of Object.entries(map)) {
      expect(ids.length).toBeGreaterThan(0);
      for (const id of ids) {
        const topic = topicById[id];
        expect(topic, `${key} -> ${id}`).toBeTruthy();
        expect(topic.stream).toBe('PCM');
        expect(topic.legacyKeys).toContain(key);
        usedIds.add(id);
      }
    }
    // Every mapped topic lists exactly the legacy keys the map links to it.
    for (const topic of allCommonTopics) {
      const expectedKeys = Object.entries(map)
        .filter(([, ids]) => ids.includes(topic.id))
        .map(([key]) => key)
        .sort();
      expect([...topic.legacyKeys].sort()).toEqual(expectedKeys);
    }
    expect(legacyCommonMapSize()).toBeGreaterThanOrEqual(45);
    expect(usedIds.size).toBeGreaterThan(0);
  });

  it('gives PCM chapters priority only when mapped to a P1–P3 topic', () => {
    for (const chapter of allFlatChapters) {
      if (!chapter.priority) {
        expect(chapter.mappedCommonIds).toHaveLength(0);
        continue;
      }
      const mapped = chapter.mappedCommonIds.map((id) => topicById[id]);
      const top = Math.max(...mapped.map((topic) => topic.inclusionCount));
      expect(chapter.priority.inclusionCount).toBe(top);
      expect(chapter.priority.mappedCount).toBe(mapped.length);
      expect(chapter.priority.tier).toBe(mapped.find((topic) => topic.inclusionCount === top)?.priorityTier);
    }
  });
});

function includesOf(topic: (typeof allCommonTopics)[number], status: string): ExamCode[] {
  return EXAM_CODES.filter((code) => topic.coverage[code].status === status);
}

function legacyCommonMapSize(): number {
  return Object.keys(legacyCommonMap as Record<string, string[]>).length;
}
