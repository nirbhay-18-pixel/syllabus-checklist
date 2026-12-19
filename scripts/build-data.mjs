import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { physicsTopics, chemistryTopics } from './data-pcm-a.mjs';
import { mathematicsTopics, foundationTopics } from './data-pcm-b.mjs';
import { jeemainChapters, jeemainCoverage } from './data-jeemain.mjs';
import {
  CHECK_DATE,
  EXAM_ORDER,
  examInfo,
  sources,
  COVERAGE_LABELS,
  legacyChapterMap,
  legacyCommonMap,
} from './data-meta.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const legacy = JSON.parse(fs.readFileSync(path.join(root, 'legacy/legacy-data.json'), 'utf8'));

const TIER_LABELS = {
  P1: 'Core priority',
  P2: 'High priority',
  P3: 'Targeted priority',
  P4: 'Watchlist',
};

function buildTopic(raw, stream, legacyKeyMap) {
  const coverage = {};
  for (const code of EXAM_ORDER) {
    const src = sources[code];
    let base;
    if (raw.included && raw.included[code]) {
      base = { status: 'included', evidence: raw.included[code] };
    } else if (raw.notes && raw.notes[code]) {
      base = { status: raw.notes[code].status, evidence: raw.notes[code].evidence };
    } else {
      base = {
        status: 'not-listed',
        evidence: `No explicit match for this topic was found in the ${src.edition} official ${code} syllabus (${src.title}).`,
      };
    }
    if (!['included', 'not-listed', 'unverified'].includes(base.status)) {
      throw new Error(`Bad coverage status for ${raw.id}/${code}: ${base.status}`);
    }
    coverage[code] = {
      ...base,
      source: {
        code,
        title: src.title,
        edition: src.edition,
        status: src.status,
        statusLabel: src.statusLabel,
        url: src.url,
      },
    };
  }

  const inclusionCount = EXAM_ORDER.filter((c) => coverage[c].status === 'included').length;
  const verified2027Count = EXAM_ORDER.filter(
    (c) => coverage[c].status === 'included' && sources[c].status === 'verified-2027',
  ).length;
  const unverifiedCount = EXAM_ORDER.filter((c) => coverage[c].status === 'unverified').length;
  const includedInVerified2027 = EXAM_ORDER.filter(
    (c) => coverage[c].status === 'included' && sources[c].status === 'verified-2027',
  );
  const includedInProvisional = EXAM_ORDER.filter(
    (c) => coverage[c].status === 'included' && sources[c].status !== 'verified-2027',
  );
  const allConfirmed = EXAM_ORDER.every(
    (c) => coverage[c].status === 'included' && sources[c].status === 'verified-2027',
  );

  // Rules for seven exams: confirmed-all requires every verified-2027 source to include it;
  // "most" is a majority (>= 4 of 7); "selected" is 1–3.
  let coverageKey;
  if (allConfirmed) coverageKey = 'all-confirmed';
  else if (inclusionCount >= 4) coverageKey = 'most';
  else if (inclusionCount >= 1) coverageKey = 'selected';
  else coverageKey = 'not-verified';

  const priorityTier = inclusionCount >= 6 ? 'P1' : inclusionCount === 5 ? 'P2' : inclusionCount >= 3 ? 'P3' : 'P4';

  const legacyKeys = Object.entries(legacyKeyMap)
    .filter(([, ids]) => ids.includes(raw.id))
    .map(([key]) => key);

  return {
    id: raw.id,
    stream, // 'PCM' | 'FOUNDATION'
    area: raw.area || raw.subject,
    subject: raw.subject,
    class: raw.class ?? null,
    name: raw.name,
    coverage,
    inclusionCount,
    verified2027Count,
    includedInVerified2027,
    includedInProvisional,
    unverifiedCount,
    allConfirmed,
    coverageKey,
    coverageLabel: COVERAGE_LABELS[coverageKey],
    priorityTier,
    priorityLabel: TIER_LABELS[priorityTier],
    priorityScore: inclusionCount * 100 + verified2027Count * 10 + (raw.class === 'Class 12' ? 1 : 0),
    legacyKeys,
  };
}

// Merge the JEE Main 2027 Paper 1 decisions into the shared PCM + foundation topic list.
function withJeemainCoverage(topic) {
  const cov = jeemainCoverage[topic.id];
  if (!cov) throw new Error(`Missing JEEMAIN coverage for common topic ${topic.id}`);
  const included = { ...(topic.included || {}) };
  const notes = { ...(topic.notes || {}) };
  if (cov.status === 'included') included.JEEMAIN = cov.evidence;
  else notes.JEEMAIN = { status: cov.status, evidence: cov.evidence };
  return { ...topic, included, notes };
}

const pcmTopics = [...physicsTopics, ...chemistryTopics, ...mathematicsTopics].map((t) => withJeemainCoverage(t)).map((t, i) => ({
  ...buildTopic(t, 'PCM', legacyCommonMap),
  order: i + 1,
}));
const otherTopics = foundationTopics.map((t) => withJeemainCoverage(t)).map((t, i) => ({
  ...buildTopic(t, 'FOUNDATION', legacyCommonMap),
  order: i + 1,
}));
const allTopics = [...pcmTopics, ...otherTopics];
const topicById = Object.fromEntries(allTopics.map((t) => [t.id, t]));
for (const id of Object.keys(jeemainCoverage)) {
  if (!topicById[id]) throw new Error(`JEEMAIN coverage references unknown common topic ${id}`);
}

// ---- Integrity checks that fail the build rather than ship bad data ----
const expectedPcm = { 'Physics|Class 11': 10, 'Physics|Class 12': 12, 'Chemistry|Class 11': 9, 'Chemistry|Class 12': 10, 'Mathematics|Class 11': 12, 'Mathematics|Class 12': 13 };
for (const [key, count] of Object.entries(expectedPcm)) {
  const [subject, cls] = key.split('|');
  const actual = pcmTopics.filter((t) => t.subject === subject && t.class === cls).length;
  if (actual !== count) throw new Error(`Expected ${count} topics for ${key}, got ${actual}`);
}
if (pcmTopics.length !== 66) throw new Error(`Expected 66 PCM topics, got ${pcmTopics.length}`);
for (const t of allTopics) {
  for (const code of EXAM_ORDER) if (!t.coverage[code]?.evidence) throw new Error(`Missing evidence ${t.id}/${code}`);
}
for (const [key, ids] of Object.entries(legacyCommonMap)) {
  if (!legacy.common || !Object.values(legacy.common).some((v) => typeof v === 'string' && v.split('|').some((n) => `COMMON::${key.split('::')[1]}::${n}` === key))) {
    throw new Error(`Legacy common mapping key not found in legacy data: ${key}`);
  }
  for (const id of ids) if (!topicById[id]) throw new Error(`Unknown common topic id in map: ${id}`);
}

// ---- Chapters, preserving every legacy string and its key ----
let legacyChapters = 0;
let totalChapters = 0;
const exams = EXAM_ORDER.map((code, examOrder) => {
  const legacyExam = legacy.exams[code];
  if (!legacyExam && code !== 'JEEMAIN') throw new Error(`Exam ${code} missing from legacy data`);
  const info = examInfo[code];
  // The six legacy exams keep their original stored strings; JEE Main is built from its own module.
  const chapterSource =
    code === 'JEEMAIN'
      ? Object.fromEntries(
          Object.entries(jeemainChapters).map(([subject, classes]) => [
            subject,
            Object.fromEntries(Object.entries(classes).map(([cls, titles]) => [cls, titles.join('|')])),
          ]),
        )
      : legacyExam;
  const subjects = Object.entries(chapterSource).map(([subject, classes], subjectOrder) => {
    const builtClasses = Object.entries(classes).map(([cls, chapterString]) => {
      const titles = chapterString.split('|');
      const chapters = titles.map((title, i) => {
        totalChapters += 1;
        if (code !== 'JEEMAIN') legacyChapters += 1;
        const key = [code, subject, cls, title].join('::');
        const mapKey = `${subject}|${cls}|${title}`;
        const mappedCommonIds = legacyChapterMap[mapKey] || [];
        for (const id of mappedCommonIds) if (!topicById[id]) throw new Error(`Unknown mapped topic ${id} for ${mapKey}`);
        const mappedTopics = mappedCommonIds.map((id) => topicById[id]);
        let priority = null;
        if (mappedTopics.length) {
          const best = mappedTopics.reduce((a, b) => (b.priorityScore > a.priorityScore ? b : a));
          const bestInclusion = Math.max(...mappedTopics.map((t) => t.inclusionCount));
          const tier = bestInclusion >= 6 ? 'P1' : bestInclusion === 5 ? 'P2' : bestInclusion >= 3 ? 'P3' : 'P4';
          priority = {
            tier,
            label: TIER_LABELS[tier],
            inclusionCount: bestInclusion,
            mappedCount: mappedTopics.length,
            score: best.priorityScore + (mappedTopics.length - 1) * 3,
          };
        }
        return {
          id: `${code}-${subject.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${cls.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${String(i + 1).padStart(2, '0')}`,
          index: i + 1,
          no: String(i + 1).padStart(2, '0'),
          title,
          key,
          mappedCommonIds,
          priority,
        };
      });
      return { name: cls, chapters };
    });
    return { name: subject, order: subjectOrder, classes: builtClasses };
  });
  return { ...info, order: examOrder, subjects };
});

if (legacyChapters !== 378) throw new Error(`Expected 378 legacy chapters, got ${legacyChapters}`);
if (totalChapters !== 445) throw new Error(`Expected 445 chapters including JEE Main, got ${totalChapters}`);
const legacyCommonCount = Object.values(legacy.common).reduce((n, str) => n + str.split('|').length, 0);
const legacyCommonKeys = Object.entries(legacy.common).flatMap(([subject, str]) => str.split('|').map((ch) => `COMMON::${subject}::${ch}`));
for (const key of legacyCommonKeys) if (!legacyCommonMap[key]) throw new Error(`Unmapped legacy common key: ${key}`);

const labelCounts = Object.fromEntries(Object.keys(COVERAGE_LABELS).map((k) => [k, allTopics.filter((t) => t.coverageKey === k).length]));

const output = {
  meta: {
    app: 'ORBIT',
    version: 1,
    checkDate: CHECK_DATE,
    examOrder: EXAM_ORDER,
    totalChapters,
    legacyExamCount: EXAM_ORDER.length,
    legacyCommonBooleanCount: legacyCommonCount,
    chapterCounts: Object.fromEntries(exams.map((e) => [e.code, e.subjects.reduce((n, s) => n + s.classes.reduce((m, c) => m + c.chapters.length, 0), 0)])),
    verification: {
      verified2027: EXAM_ORDER.filter((c) => sources[c].status === 'verified-2027'),
      provisional2026: EXAM_ORDER.filter((c) => sources[c].status !== 'verified-2027'),
      confirmedAllCount: labelCounts['all-confirmed'],
      disk: {
        title: 'Syllabus verification notes',
        summary: 'KIITEE, LPUNEST, CUCET and JEE Main were checked against their official 2027 syllabus documents. GECET, AEEE and MET had no topic-wise 2027 syllabus published on their official sites on 19 December 2026; their coverage is checked against the latest official 2026 editions and marked provisional. No topic is labelled “Confirmed in all seven official syllabuses” until all seven official 2027 documents confirm it.',
      },
      labels: COVERAGE_LABELS,
      labelCounts,
    },
  },
  sources,
  exams,
  commonPcm: pcmTopics,
  commonFoundation: otherTopics,
};

fs.mkdirSync(path.join(root, 'src/data'), { recursive: true });
fs.writeFileSync(path.join(root, 'src/data/orbit.json'), JSON.stringify(output, null, 2), 'utf8');
fs.writeFileSync(path.join(root, 'src/data/legacy-reference.json'), JSON.stringify(legacy, null, 2), 'utf8');
fs.writeFileSync(path.join(root, 'src/data/legacy-common-map.json'), JSON.stringify(legacyCommonMap, null, 2), 'utf8');

console.log('Built src/data/orbit.json');
console.log('Chapters per exam:', output.meta.chapterCounts, 'total', totalChapters);
console.log('PCM topics:', pcmTopics.length, 'Foundation topics:', otherTopics.length);
console.log('Coverage label counts:', labelCounts);
console.log('Verified 2027:', output.meta.verification.verified2027.join(', '), '| Provisional 2026:', output.meta.verification.provisional2026.join(', '));
console.log('Topics by inclusion count:', EXAM_ORDER.map((c) => `${c}:${allTopics.filter((t) => t.coverage[c].status === 'included').length}`).join(' '));
