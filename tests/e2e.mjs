/**
 * ORBIT end-to-end verification.
 *
 * Runs against the production build (`npm run build` first, then `npm run test:e2e`).
 * Uses a locally installed Chrome/Edge through playwright-core — no browser download required.
 * Set CHROME_PATH to override browser discovery, ORBIT_URL to target an already-running server,
 * ORBIT_E2E_OUT to choose the screenshot directory.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const { chromium } = require('playwright-core');

const OUT = process.env.ORBIT_E2E_OUT || path.join(os.tmpdir(), 'opencode', 'orbit-e2e');
fs.mkdirSync(OUT, { recursive: true });

const PORT = Number(process.env.ORBIT_E2E_PORT || 4173);
const BASE = (process.env.ORBIT_URL || `http://127.0.0.1:${PORT}`).replace(/\/$/, '');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'orbit.json'), 'utf8'));
const LEGACY_REF = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'legacy-reference.json'), 'utf8'));
const LEGACY_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'legacy-common-map.json'), 'utf8'));

const KEYS = { legacy: 'engEntranceTracker2027', common: 'orbitCommonCore2027', meta: 'orbitMeta2027' };
const SEED_FLAG = '__orbitE2E_seeded__';
const ALLOWED_LABELS = new Set([
  'Confirmed in all seven official syllabuses',
  'Included in most exams',
  'Included in selected exams',
  'Not verified yet',
]);

// ---------------------------------------------------------------------------
// Tiny test harness
// ---------------------------------------------------------------------------

let passed = 0;
const failures = [];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function eq(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}\n        expected: ${JSON.stringify(expected)}\n        actual:   ${JSON.stringify(actual)}`);
  }
}

function deepEq(actual, expected, message) {
  if (!isDeepStrictEqual(actual, expected)) {
    const a = JSON.stringify(actual);
    const b = JSON.stringify(expected);
    throw new Error(`${message}\n        expected: ${b?.slice(0, 500)}\n        actual:   ${a?.slice(0, 500)}`);
  }
}

async function step(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (error) {
    failures.push({ name, error });
    console.log(`  FAIL  ${name}\n        ${String(error?.message || error).split('\n').join('\n        ')}`);
  }
}

function section(title) {
  console.log(`\n=== ${title} ===`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const normalize = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();

async function textOf(locator) {
  return normalize(await locator.first().textContent());
}

async function waitFor(fn, { timeout = 8000, interval = 80, label = 'condition' } = {}) {
  const started = Date.now();
  let last;
  while (Date.now() - started < timeout) {
    try {
      const value = await fn();
      if (value) return value;
      last = value;
    } catch (error) {
      last = error?.message || error;
    }
    await sleep(interval);
  }
  throw new Error(`Timed out waiting for ${label} (last: ${JSON.stringify(last)})`);
}

async function waitText(locator, expected, timeout = 8000) {
  const started = Date.now();
  let last = '';
  while (Date.now() - started < timeout) {
    last = normalize(await locator.first().textContent().catch(() => ''));
    if (typeof expected === 'string' ? last.includes(expected) : expected.test(last)) return last;
    await sleep(70);
  }
  throw new Error(`Expected text ${JSON.stringify(String(expected))} but last saw ${JSON.stringify(last)}`);
}

async function waitCount(locator, expected, timeout = 8000) {
  const started = Date.now();
  let last = -1;
  while (Date.now() - started < timeout) {
    last = await locator.count();
    if (last === expected) return last;
    await sleep(70);
  }
  throw new Error(`Expected ${expected} elements, last saw ${last}`);
}

// ---------------------------------------------------------------------------
// Browser helpers
// ---------------------------------------------------------------------------

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe') : null,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) throw new Error('No local Chrome/Edge found. Set CHROME_PATH to a Chromium-based executable.');
  return found;
}

function watchPage(page, { ignoreRequestFailed = false, allowConsole = [] } = {}) {
  const issues = [];
  page.on('pageerror', (error) => issues.push(`pageerror: ${error.message}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (allowConsole.some((pattern) => pattern.test(text))) return;
    issues.push(`console.error: ${text.slice(0, 320)}`);
  });
  page.on('requestfailed', (request) => {
    if (ignoreRequestFailed) return;
    const failure = request.failure()?.errorText || '';
    if (failure.includes('ERR_ABORTED')) return;
    issues.push(`requestfailed: ${request.url()} ${failure}`);
  });
  return issues;
}

function memorySeedScript(legacyObject) {
  return ({ legacy, key, flag }) => {
    try {
      if (!localStorage.getItem(flag)) {
        if (legacy !== null) localStorage.setItem(key, legacy);
        localStorage.setItem(flag, '1');
      }
    } catch {
      /* ignore */
    }
  };
}

async function seedLegacy(context, legacyObject) {
  await context.addInitScript(memorySeedScript(legacyObject), {
    legacy: legacyObject === null ? null : JSON.stringify(legacyObject),
    key: KEYS.legacy,
    flag: SEED_FLAG,
  });
}

async function readStore(page) {
  return page.evaluate(
    ({ keys }) => {
      const parse = (key) => {
        const raw = localStorage.getItem(key);
        return raw === null ? null : JSON.parse(raw);
      };
      return { legacy: parse(keys.legacy), common: parse(keys.common), meta: parse(keys.meta) };
    },
    { keys: KEYS },
  );
}

async function localTodayKey(page) {
  return page.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
}

async function setCheck(scope, ariaLabel, wanted) {
  const input = scope.locator(`input[aria-label="${ariaLabel}"]`).first();
  if ((await input.isChecked()) !== wanted) {
    await scope.locator(`label.check-control:has(input[aria-label="${ariaLabel}"]) .checkbox-ui`).first().click();
  }
}

async function setToggle(labelLocator, wanted) {
  const input = labelLocator.locator('input[type="checkbox"]').first();
  if ((await input.isChecked()) !== wanted) {
    await labelLocator.locator('.toggle-ui').first().click();
  }
}

async function clickExamTab(page, code) {
  await page.locator(`#exam-tab-${code}`).click();
  await waitFor(async () => (await page.locator('#tracker-panel').getAttribute('data-exam')) === code, {
    label: `tracker to switch to ${code}`,
  });
}

// ---------------------------------------------------------------------------
// Server management
// ---------------------------------------------------------------------------

async function serverAlive() {
  try {
    const response = await fetch(BASE + '/', { signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch {
    return false;
  }
}

async function ensureServer() {
  if (await serverAlive()) return null;
  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    { cwd: ROOT, stdio: 'ignore', windowsHide: true },
  );
  const started = Date.now();
  while (Date.now() - started < 30000) {
    if (await serverAlive()) return child;
    await sleep(250);
  }
  child.kill();
  throw new Error(`Preview server did not start at ${BASE}`);
}

// ---------------------------------------------------------------------------
// Dataset-derived expectations
// ---------------------------------------------------------------------------

const allChapters = [];
for (const exam of DATA.exams) {
  let globalOrder = 0;
  for (const subject of exam.subjects) {
    for (const cls of subject.classes) {
      for (const chapter of cls.chapters) {
        globalOrder += 1;
        allChapters.push({
          ...chapter,
          exam: exam.code,
          subject: subject.name,
          cls: cls.name,
          globalOrder: globalOrder + exam.order * 1000,
        });
      }
    }
  }
}

const chapterCounts = Object.fromEntries(DATA.exams.map((exam) => [exam.code, exam.subjects.reduce((sum, s) => sum + s.classes.reduce((n, c) => n + c.chapters.length, 0), 0)]));
const TOTAL = allChapters.length;
const PRIORITY_CHAPTERS = allChapters.filter((c) => c.priority && c.priority.tier !== 'P4');
const SUBJECT_TOTALS = {};
for (const chapter of allChapters) SUBJECT_TOTALS[chapter.subject] = (SUBJECT_TOTALS[chapter.subject] || 0) + 1;
const pcmTopics = DATA.commonPcm;
const foundationTopics = DATA.commonFoundation;
const allTopics = [...pcmTopics, ...foundationTopics];

const K1 = 'KIITEE::Physics::Class 11::Units and Measurements';
const K2 = 'KIITEE::Physics::Class 11::Kinematics';
const K3 = 'KIITEE::Physics::Class 11::Laws of Motion';
const L1 = 'LPUNEST::Physics::Class 11::Units and Measurements';
const E1 = 'MET::English::Class 11::Grammar Fundamentals';

const SEED = {
  [K1]: { theory: true, pyq: 12, pyqDone: true, revision: true },
  [K2]: { theory: true, pyq: 5, pyqDone: false, revision: false },
  [L1]: { theory: true, pyq: 0, pyqDone: false, revision: true },
  [E1]: { theory: true, pyq: 3, pyqDone: true, revision: false },
  'COMMON::Physics::Units and Measurements': true,
  'COMMON::Physics::Kinematics': true,
  'COMMON::Physics::Laws of Motion': false,
};

// ---------------------------------------------------------------------------
// Suite 1 — Content, structure and fresh-state controls
// ---------------------------------------------------------------------------

async function suiteContent(browser) {
  section('Suite 1 — Content, structure, filters, common core, progress (fresh state)');
  const context = await browser.newContext({ viewport: { width: 1440, height: 940 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const issues = watchPage(page);

  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.chapter-card');

  await step('hero heading, subtitle and CTA are exact', async () => {
    eq(await textOf(page.locator('#hero-title')), 'YOUR NEXT MISSION STARTS HERE.', 'hero heading');
    eq(await textOf(page.locator('.hero__subtitle')), 'One syllabus. Multiple opportunities. One destination.', 'hero subtitle');
    eq(await textOf(page.locator('.hero__cta')), 'ENTER YOUR STUDY UNIVERSE', 'hero CTA');
  });

  await step('local fonts are bundled, loaded and applied', async () => {
    await page.evaluate(() => document.fonts.ready);
    const fonts = await page.evaluate(() => ({
      title: getComputedStyle(document.querySelector('#hero-title')).fontFamily,
      body: getComputedStyle(document.body).fontFamily,
      mono: getComputedStyle(document.querySelector('.telemetry-cell__value')).fontFamily,
      sgReady: document.fonts.check('600 32px "Space Grotesk Variable"'),
      interReady: document.fonts.check('400 16px "Inter Variable"'),
      monoReady: document.fonts.check('500 16px "JetBrains Mono Variable"'),
    }));
    assert(fonts.title.includes('Space Grotesk Variable'), `heading font: ${fonts.title}`);
    assert(fonts.body.includes('Inter Variable'), `body font: ${fonts.body}`);
    assert(fonts.mono.includes('JetBrains Mono Variable'), `mono font: ${fonts.mono}`);
    assert(fonts.sgReady && fonts.interReady && fonts.monoReady, `font faces not ready: ${JSON.stringify(fonts)}`);
  });

  await step('fresh state shows honest zero progress on the homepage overview', async () => {
    const cells = page.locator('.hero-telemetry .telemetry-cell');
    eq(await cells.count(), 5, 'telemetry cells');
    const values = [];
    for (let i = 0; i < 5; i += 1) values.push(await textOf(cells.nth(i).locator('.telemetry-cell__value')));
    deepEq(values, ['0%', '445', '0', '0', '0'], 'telemetry values');
    eq(await textOf(cells.nth(0).locator('.telemetry-cell__caption')), '0 / 445 chapters complete', 'overall caption');
    eq(await textOf(page.locator('.planet-glass__value')), '0%', 'planet glass percent');
    eq(await textOf(page.locator('.planet-glass--orbit .planet-glass__caption')), '0 of 445 chapters complete', 'planet glass caption');
    const store = await readStore(page);
    eq(store.legacy, null, 'legacy key untouched on a clean first visit');
    eq(store.common.seededFromLegacy, true, 'common seeded flag');
    eq(Object.keys(store.common.items).length, 0, 'no fake common progress');
    eq(Object.keys(store.meta.activity).length, 0, 'no fake activity');
    eq(store.meta.recent.length, 0, 'no fake recent items');
  });

  await step('navigation exposes the six required sections in order', async () => {
    const labels = await page.locator('.site-nav__links .site-nav__link').allInnerTexts();
    deepEq(labels.map(normalize), ['Overview', 'Exams', 'Chapter Tracker', 'Common Chapters', 'Progress', 'Settings'], 'nav labels');
    const ids = await page.locator('.site-nav__links a').evaluateAll((els) => els.map((el) => el.getAttribute('href')));
    deepEq(ids, ['#overview', '#exams', '#tracker', '#common', '#progress', '#settings'], 'nav anchors');
    eq(await page.locator('.site-nav__toggle').isVisible(), false, 'mobile toggle hidden on desktop');
  });

  await step('exams section lists seven real exams with preserved counts and JEE Main Paper 1', async () => {
    eq(await textOf(page.locator('#exams-title')), 'Seven trajectories. One control room.', 'exams heading');
    eq(await textOf(page.locator('.section-aside-card__value')), '7', 'exam tracks aside value');
    assert((await textOf(page.locator('.section-aside-card'))).includes('445 mapped chapters in total'), 'aside chapter total');
    eq(await page.locator('.exam-card').count(), 7, 'exam cards');
    const codes = await page.locator('.exam-card').evaluateAll((els) => els.map((el) => el.dataset.exam));
    deepEq(codes, ['KIITEE', 'LPUNEST', 'GECET', 'AEEE', 'CUCET', 'MET', 'JEEMAIN'], 'exam codes');
    const expectedNames = {
      KIITEE: 'Kalinga Institute of Industrial Technology Entrance Examination',
      LPUNEST: 'Lovely Professional University National Entrance and Scholarship Test',
      GECET: 'Graphic Era Common Entrance Test',
      AEEE: 'Amrita Entrance Examination – Engineering',
      CUCET: 'Chandigarh University Common Entrance Test',
      MET: 'Manipal Entrance Test',
      JEEMAIN: 'Joint Entrance Examination (Main)',
    };
    for (const exam of DATA.exams) {
      const card = page.locator(`.exam-card[data-exam="${exam.code}"]`);
      eq(await textOf(card.locator('.exam-card__full')), expectedNames[exam.code], `${exam.code} full name`);
      assert((await textOf(card.locator('.exam-card__desc'))).length > 30, `${exam.code} description`);
      eq(normalize((await textOf(card.locator('.exam-card__counts'))).replace('/', ' / ')), `0 completed / ${chapterCounts[exam.code]} chapters`, `${exam.code} counts`);
      eq(await textOf(card.locator('.exam-card__pct')), '0%', `${exam.code} progress percent`);
      eq(await card.locator('.exam-card__hit').getAttribute('aria-label'), `Open ${exam.code} chapter tracker — ${expectedNames[exam.code]}`, `${exam.code} card button label`);
    }
    const jeeCard = page.locator('.exam-card[data-exam="JEEMAIN"]');
    eq(await textOf(jeeCard.locator('.exam-card__index')), 'MISSION 07', 'JEE Main mission number');
    assert((await textOf(jeeCard.locator('.source-chip'))).includes('2027 syllabus'), 'JEE Main card verified 2027 chip');
    assert((await textOf(jeeCard.locator('.exam-card__short'))).includes('NTA · National'), 'JEE Main short name');
    eq(await textOf(jeeCard.locator('.exam-card__desc')).then((t) => t.includes('NITs, IIITs and GFTIs') && t.includes('gateway to JEE Advanced')), true, 'JEE Main description');
    const bodyText = normalize(await page.locator('body').innerText());
    assert(/JEE Main/.test(bodyText), 'JEE Main must appear in ORBIT');
    assert(bodyText.includes('KIITEE, LPUNEST, CUCET and JEE Main are checked against their official 2027 syllabuses'), 'exam footnote names the four verified sources');
    assert(bodyText.includes('GECET, AEEE and MET are checked against the latest official 2026 editions'), 'exam footnote names the three provisional sources');
  });

  await step('clicking an exam card opens that exam’s tracker and remembers it', async () => {
    await page.locator('.exam-card[data-exam="GECET"] .exam-card__hit').click();
    await waitFor(async () => (await page.locator('#tracker-panel').getAttribute('data-exam')) === 'GECET', { label: 'tracker exam GECET' });
    eq(await page.locator('#exam-tab-GECET').getAttribute('aria-selected'), 'true', 'GECET tab selected');
    eq((await readStore(page)).meta.settings.lastExam, 'GECET', 'lastExam stored');
    const top = await page.locator('#tracker').evaluate((el) => el.getBoundingClientRect().top);
    assert(top > -80 && top < 320, `tracker should be scrolled into view, top=${top}`);
    eq(await page.locator('.tracker-panel .chapter-card').count(), 68, 'GECET chapter cards');
    await clickExamTab(page, 'KIITEE');
  });

  await step('tracker renders the exact chapter card anatomy', async () => {
    eq(await page.locator('.tracker-panel .chapter-card').count(), 64, 'KIITEE chapter cards');
    eq(await page.locator('.tracker-panel .subject-section').count(), 3, 'KIITEE subject sections');
    const first = page.locator('#chapter-KIITEE-physics-class-11-01');
    eq(await first.locator('.chapter-card__no').innerText(), 'CHAPTER 01', 'chapter number label');
    eq(await first.locator('.chapter-card__title').innerText(), 'Units and Measurements', 'chapter title');
    eq(await textOf(first.locator('.chapter-card__meta')), 'Class 11 · Physics', 'chapter meta');
    const labels = (await first.locator('.checklist__label').allInnerTexts()).map(normalize);
    deepEq(labels, ['THEORY', 'PYQ PRACTICE', 'REVISION'], 'checklist labels');
    eq(await first.locator('input[aria-label="Theory completed"]').count(), 1, 'theory checkbox');
    eq(await first.locator('input[aria-label="PYQ practice completed"]').count(), 1, 'PYQ done checkbox');
    eq(await first.locator('input[aria-label="Revision completed"]').count(), 1, 'revision checkbox');
    const pyq = first.locator('input.pyq-input');
    eq(await pyq.getAttribute('type'), 'number', 'PYQ input type');
    eq(await pyq.getAttribute('min'), '0', 'PYQ input min');
    await setCanonicalExamTabs(page);
  });

  await step('each exam tab shows its own complete, unmerged chapter list', async () => {
    const expectations = {
      KIITEE: { count: 64, subjects: ['Physics', 'Chemistry', 'Mathematics'] },
      LPUNEST: { count: 61, subjects: ['Physics', 'Chemistry', 'Mathematics', 'English'] },
      GECET: { count: 68, subjects: ['Physics', 'Chemistry', 'Mathematics', 'Aptitude & Reasoning'] },
      AEEE: { count: 57, subjects: ['Physics', 'Chemistry', 'Mathematics', 'English'] },
      CUCET: { count: 70, subjects: ['Physics', 'Chemistry', 'Mathematics', 'English', 'Aptitude & Reasoning'] },
      MET: { count: 58, subjects: ['Physics', 'Chemistry', 'Mathematics', 'English'] },
      JEEMAIN: { count: 67, subjects: ['Physics', 'Chemistry', 'Mathematics'] },
    };
    for (const [code, expected] of Object.entries(expectations)) {
      await clickExamTab(page, code);
      eq(await page.locator('.tracker-panel .chapter-card').count(), expected.count, `${code} card count`);
      const subjects = await page.locator('.tracker-panel .subject-section').evaluateAll((els) => els.map((el) => el.dataset.subject));
      deepEq(subjects, expected.subjects, `${code} subject sections`);
      eq(await textOf(page.locator('[data-testid="tracker-count"]')), `Showing ${expected.count} of ${expected.count} chapters`, `${code} count label`);
      const keys = await page.locator('.tracker-panel .chapter-card').evaluateAll((els) => els.map((el) => el.dataset.chapterKey));
      assert(keys.every((key) => key.startsWith(`${code}::`)), `${code} keys must be scoped to the exam`);
    }
    await page.locator('#exam-tab-JEEMAIN').focus();
    await page.keyboard.press('ArrowRight');
    await waitFor(async () => (await page.locator('#tracker-panel').getAttribute('data-exam')) === 'KIITEE', { label: 'wrap to KIITEE' });
    await waitFor(async () => (await page.evaluate(() => document.activeElement?.id)) === 'exam-tab-KIITEE', { label: 'arrow key focus wraps to KIITEE' });
    eq(await page.locator('#exam-tab-KIITEE').getAttribute('tabindex'), '0', 'roving tabindex moved to KIITEE');
    await page.keyboard.press('ArrowLeft');
    await waitFor(async () => (await page.locator('#tracker-panel').getAttribute('data-exam')) === 'JEEMAIN', { label: 'wrap back to JEEMAIN' });
    await waitFor(async () => (await page.evaluate(() => document.activeElement?.id)) === 'exam-tab-JEEMAIN', { label: 'arrow left focus wraps to JEEMAIN' });
    await clickExamTab(page, 'KIITEE');
  });

  await step('JEE Main tracker renders its Paper 1 chapter list with mapped priorities', async () => {
    await clickExamTab(page, 'JEEMAIN');
    const panel = page.locator('#tracker-panel');
    eq(await panel.getAttribute('data-exam'), 'JEEMAIN', 'JEE Main tab active');
    assert((await textOf(panel.locator('.tracker-head__title'))).startsWith('JEEMAIN chapter tracker'), 'JEE Main tracker title');
    assert((await textOf(panel.locator('.tracker-head__full'))).includes('Joint Entrance Examination (Main)'), 'JEE Main tracker full name');
    const sections = await panel.locator('.subject-section').evaluateAll((els) =>
      els.map((el) => ({
        subject: el.dataset.subject,
        classes: el.querySelectorAll('.class-group').length,
        cards: el.querySelectorAll('.chapter-card').length,
        mapped: [...el.querySelectorAll('.chapter-card')].filter((card) => card.querySelector('.priority-chip')).length,
      })),
    );
    deepEq(
      sections,
      [
        { subject: 'Physics', classes: 2, cards: 21, mapped: 18 },
        { subject: 'Chemistry', classes: 2, cards: 23, mapped: 20 },
        { subject: 'Mathematics', classes: 2, cards: 23, mapped: 23 },
      ],
      'JEE Main subject counts',
    );
    const first = panel.locator('#chapter-JEEMAIN-physics-class-11-01');
    eq(await first.locator('.chapter-card__title').innerText(), 'Units and Measurements', 'JEE Main first chapter');
    eq(await textOf(first.locator('.chapter-card__meta')), 'Class 11 · Physics', 'JEE Main first chapter meta');
    eq(await textOf(first.locator('.priority-chip')), 'P1 · Core priority', 'JEE Main first chapter priority');
    assert(
      (await first.locator('.priority-chip').getAttribute('title')).includes('Listed in 7 of 7 latest official syllabus editions'),
      'JEE Main priority title explains 7 of 7 editions',
    );
    const titles = await panel.locator('.chapter-card__title').allInnerTexts();
    for (const expected of [
      'Experimental Skills',
      'p-Block Elements (Groups 13–14)',
      'p-Block Elements (Groups 15–18)',
      'Principles Related to Practical Chemistry',
      'Probability',
      'Three-Dimensional Geometry',
    ]) {
      assert(titles.includes(expected), `JEE Main chapter present: ${expected}`);
    }
    const unified = panel.locator('.chapter-card[data-chapter-title="Experimental Skills"]');
    eq(await unified.locator('.priority-chip').count(), 0, 'unmapped JEE Main chapter has no priority chip');
    eq(await panel.locator('.chapter-card .priority-chip').count(), 61, '61 JEE Main chapters mapped to common-core priorities');
    await clickExamTab(page, 'KIITEE');
  });

  await step('tracker search, class, subject and status filters work', async () => {
    const search = page.locator('#tracker-search');
    const countText = page.locator('[data-testid="tracker-count"]');
    await search.fill('Kinematics');
    await waitText(countText, 'Showing 1 of 64 chapters');
    eq(await page.locator('.tracker-panel .chapter-card').count(), 1, 'search result count');
    await page.locator('.control-field__clear[aria-label="Clear chapter search"]').click();
    await waitText(countText, 'Showing 64 of 64 chapters');

    await search.fill('zzzz-no-chapter');
    await page.waitForSelector('.tracker-empty');
    assert((await textOf(page.locator('.tracker-empty h4'))).includes('No chapters match these filters'), 'empty state title');
    await page.locator('.tracker-empty button').click();
    await waitText(countText, 'Showing 64 of 64 chapters');
    eq(await search.inputValue(), '', 'search cleared by empty-state button');

    await page.selectOption('#tracker-class', 'Class 11');
    await waitText(countText, 'Showing 31 of 64 chapters');
    eq(await page.locator('.tracker-panel .class-group').count(), 3, 'three Class 11 groups');
    const classLabels = () =>
      page.locator('.tracker-panel .class-group__label').evaluateAll((els) => els.map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim()));
    deepEq(await classLabels(), ['Class 11', 'Class 11', 'Class 11'], 'only class 11 groups');
    await page.selectOption('#tracker-class', 'Class 12');
    await waitText(countText, 'Showing 33 of 64 chapters');
    deepEq(await classLabels(), ['Class 12', 'Class 12', 'Class 12'], 'only class 12 groups');

    await page.selectOption('#tracker-class', 'ALL');
    await page.selectOption('#tracker-subject', 'Chemistry');
    await waitText(countText, 'Showing 24 of 64 chapters');
    eq(await page.locator('.tracker-panel .subject-section').count(), 1, 'only chemistry section');
    eq(await page.locator('.tracker-panel .subject-section').getAttribute('data-subject'), 'Chemistry', 'chemistry section');
    await page.selectOption('#tracker-class', 'Class 11');
    await waitText(countText, 'Showing 12 of 64 chapters');
    await page.selectOption('#tracker-class', 'ALL');
    await page.selectOption('#tracker-subject', 'ALL');
    await waitText(countText, 'Showing 64 of 64 chapters');

    await page.selectOption('#tracker-status', 'not-started');
    await waitText(countText, 'Showing 64 of 64 chapters');
    await page.selectOption('#tracker-status', 'in-progress');
    await page.waitForSelector('.tracker-empty');
    await page.selectOption('#tracker-status', 'all');
    await waitText(countText, 'Showing 64 of 64 chapters');
  });

  await step('sorting by name, priority and priority-only filter are accurate', async () => {
    const physics11 = DATA.exams[0].subjects[0].classes[0].chapters;
    const byName = [...physics11].sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }))[0].title;
    const byPriority = [...physics11].sort((a, b) => {
      const sa = a.priority?.score ?? -1;
      const sb = b.priority?.score ?? -1;
      return sb !== sa ? sb - sa : a.index - b.index;
    })[0].title;

    await page.selectOption('#tracker-sort', 'name');
    const firstPhysics11 = page.locator('.subject-section[data-subject="Physics"] .class-group[data-class="Class 11"] .chapter-card__title');
    eq(normalize(await firstPhysics11.first().textContent()), byName, 'A–Z first chapter in Physics Class 11');

    await page.selectOption('#tracker-sort', 'priority');
    eq(normalize(await firstPhysics11.first().textContent()), byPriority, 'priority first chapter in Physics Class 11');

    await page.selectOption('#tracker-sort', 'syllabus');
    eq(normalize(await firstPhysics11.first().textContent()), physics11[0].title, 'syllabus order restored');

    const expectedPriority = allChapters.filter((c) => c.exam === 'KIITEE' && c.priority && c.priority.tier !== 'P4').length;
    const toggle = page.locator('.tracker-controls label.toggle-control');
    await setToggle(toggle, true);
    await waitText(page.locator('[data-testid="tracker-count"]'), `Showing ${expectedPriority} of 64 chapters`);
    eq(await page.locator('.tracker-panel .chapter-card').count(), expectedPriority, 'priority-only card count');
    await setToggle(toggle, false);
    await waitText(page.locator('[data-testid="tracker-count"]'), 'Showing 64 of 64 chapters');
  });

  await step('subject sections collapse/expand individually and in bulk', async () => {
    const physics = page.locator('.tracker-panel .subject-section[data-subject="Physics"]');
    const head = physics.locator('.subject-section__head');
    await head.click();
    eq(await head.getAttribute('aria-expanded'), 'false', 'physics collapsed aria');
    eq(await physics.locator('.chapter-card').count(), 0, 'physics cards hidden');
    await head.click();
    eq(await head.getAttribute('aria-expanded'), 'true', 'physics expanded aria');
    assert((await physics.locator('.chapter-card').count()) > 0, 'physics cards visible again');

    await page.locator('.tracker-controls__actions button', { hasText: 'Collapse all' }).click();
    await waitCount(page.locator('.tracker-panel .chapter-card'), 0);
    eq(await page.locator('.tracker-panel .subject-section.is-collapsed').count(), 3, 'all 3 subjects collapsed');
    await page.locator('.tracker-controls__actions button', { hasText: 'Expand all' }).click();
    await waitCount(page.locator('.tracker-panel .chapter-card'), 64);
  });

  await step('common core exact title, 66 PCM topics, separate foundation, labels and priority', async () => {
    eq(await textOf(page.locator('#common-title')), 'COMMON CORE — THE MOST IMPORTANT CHAPTERS', 'common H2 exact');
    const commonText = normalize(await page.locator('#common').innerText());
    assert(commonText.includes('not an official universal syllabus'), 'disclaimer text present');
    assert(commonText.includes('initial'), 'initial priority list wording present');
    eq(await page.locator('.common-stream[data-stream="PCM"] .topic-card').count(), 66, 'PCM topic cards');
    eq(await page.locator('.common-stream[data-stream="FOUNDATION"] .topic-card').count(), 12, 'foundation topic cards');

    const legend = page.locator('.coverage-legend__item');
    eq(await legend.count(), 4, 'legend items');
    const legendRows = [];
    for (let i = 0; i < 4; i += 1) {
      legendRows.push({
        text: await textOf(legend.nth(i).locator('b')),
        label: normalize((await legend.nth(i).innerText()).replace(/\d+$/, '')),
      });
    }
    deepEq(legendRows.map((r) => r.text), ['0', '65', '1', '0'], 'PCM coverage counts');
    deepEq(
      legendRows.map((r) => r.label),
      [
        'Confirmed in all seven official syllabuses',
        'Included in most exams',
        'Included in selected exams',
        'Not verified yet',
      ],
      'coverage legend labels',
    );

    const topicsInfo = await page.locator('.common-stream[data-stream="PCM"] .topic-card').evaluateAll((els) =>
      els.map((el) => ({
        id: el.dataset.topicId,
        coverage: el.dataset.coverage,
        badge: el.querySelector('.coverage-badge')?.textContent?.replace(/\s+/g, ' ').trim(),
        dots: el.querySelectorAll('.exam-dot').length,
        priority: el.querySelector('.priority-chip')?.textContent?.replace(/\s+/g, ' ').trim(),
      })),
    );
    const counts = { most: 0, selected: 0, all: 0, none: 0 };
    for (const topic of topicsInfo) {
      assert(ALLOWED_LABELS.has(topic.badge), `bad label ${topic.badge}`);
      assert(topic.coverage !== 'all-confirmed', `${topic.id} must not claim all-seven confirmation`);
      if (topic.coverage === 'most') counts.most += 1;
      else if (topic.coverage === 'selected') counts.selected += 1;
      else if (topic.coverage === 'all-confirmed') counts.all += 1;
      else counts.none += 1;
      eq(topic.dots, 7, `${topic.id} exam dots`);
      assert(/^P[1-4] · /.test(topic.priority), `${topic.id} priority chip`);
    }
    deepEq(counts, { most: 65, selected: 1, all: 0, none: 0 }, 'PCM label distribution');
    eq(topicsInfo.find((t) => t.id === 'p11-01').badge, 'Included in most exams', 'p11-01 label');
    eq(topicsInfo.find((t) => t.id === 'm12-12').badge, 'Included in selected exams', 'm12-12 label');
    const p11Coverage = normalize(await textOf(page.locator('#topic-p11-01 .coverage-count')));
    assert(p11Coverage.includes('7/7 listed') && p11Coverage.includes('4 verified 2027') && p11Coverage.includes('3 provisional'), `p11-01 coverage count: ${p11Coverage}`);
    const m12Coverage = normalize(await textOf(page.locator('#topic-m12-12 .coverage-count')));
    assert(m12Coverage.includes('1/7 listed') && m12Coverage.includes('verified 2027') && !m12Coverage.includes('provisional'), `m12-12 coverage count: ${m12Coverage}`);

    // Foundation stays strictly separate from PCM.
    const foundationBlock = page.locator('#foundation');
    assert(await foundationBlock.isVisible(), 'foundation block visible');
    eq(await textOf(foundationBlock.locator('#foundation-title')), 'ENGLISH, VERBAL ABILITY & APTITUDE', 'foundation heading');
    const pcmText = normalize(await page.locator('.common-stream[data-stream="PCM"]').innerText());
    for (const topic of foundationTopics) assert(!pcmText.includes(topic.name), `foundation topic ${topic.name} leaked into PCM`);
    const foundationText = normalize(await foundationBlock.innerText());
    assert(foundationText.includes('Grammar & Language Use') && foundationText.includes('Data Interpretation'), 'foundation topics rendered');
    const foundationIds = await page.locator('.common-stream[data-stream="FOUNDATION"] .topic-card').evaluateAll((els) => els.map((el) => el.dataset.topicId));
    assert(foundationIds.every((id) => id.startsWith('eng-') || id.startsWith('apt-')), 'foundation ids');
    assert(topicsInfo.every((t) => !foundationIds.includes(t.id)), 'no id overlap between PCM and foundation');
  });

  await step('topic evidence drawer shows all seven exams, evidence and verified/provisional sources', async () => {
    const card = page.locator('#topic-p11-01');
    eq(await card.locator('.evidence-toggle').getAttribute('aria-expanded'), 'false', 'evidence initially closed');
    await card.locator('.evidence-toggle').click();
    const evidence = page.locator('#evidence-p11-01');
    await evidence.waitFor({ state: 'visible' });
    eq(await card.locator('.evidence-toggle').getAttribute('aria-expanded'), 'true', 'evidence expanded');
    eq(await evidence.locator('.evidence__row').count(), 7, 'seven evidence rows');
    const intro = normalize(await textOf(evidence.locator('.evidence__intro')));
    assert(intro.includes('7/7 listed · 4 verified 2027 · 3 provisional 2026'), `evidence intro: ${intro}`);
    const rows = await evidence.locator('.evidence__row').evaluateAll((els) =>
      els.map((el) => ({
        exam: el.querySelector('.evidence__exam strong')?.textContent?.trim(),
        status: el.querySelector('.evidence-status')?.textContent?.replace(/\s+/g, ' ').trim(),
        edition: el.querySelector('.evidence__edition')?.textContent?.replace(/\s+/g, ' ').trim(),
        text: el.querySelector('.evidence__text')?.textContent?.trim(),
        link: el.querySelector('.evidence__source a')?.getAttribute('href'),
        target: el.querySelector('.evidence__source a')?.getAttribute('target'),
        rel: el.querySelector('.evidence__source a')?.getAttribute('rel'),
      })),
    );
    deepEq(rows.map((r) => r.exam), ['KIITEE', 'LPUNEST', 'GECET', 'AEEE', 'CUCET', 'MET', 'JEEMAIN'], 'evidence exam order');
    for (const row of rows) {
      assert(row.text.length >= 5, `${row.exam} evidence text`);
      eq(row.link, DATA.sources[row.exam].url, `${row.exam} official link`);
      eq(row.target, '_blank', `${row.exam} link target`);
      assert(row.rel.includes('noopener'), `${row.exam} rel`);
      if (['KIITEE', 'LPUNEST', 'CUCET', 'JEEMAIN'].includes(row.exam)) assert(row.edition.includes('2027 edition · Verified 2027'), `${row.exam} verified edition`);
      else assert(row.edition.includes('2026 edition · Provisional 2026 check'), `${row.exam} provisional edition`);
    }
    const jeeRow = rows.find((row) => row.exam === 'JEEMAIN');
    eq(jeeRow.status, 'Included', 'JEE Main p11-01 status');
    assert(jeeRow.text.includes('Unit 1 — Units and Measurements'), `JEE Main p11-01 evidence: ${jeeRow.text}`);
    assert(jeeRow.link.startsWith('https://cdnbbsr.s3waas.gov.in/') && jeeRow.link.endsWith('.pdf'), `JEE Main official PDF link: ${jeeRow.link}`);
    assert((await textOf(evidence)).includes('GECET, AEEE and MET rows use the latest official 2026 editions'), 'provisional caveat note');

    // Linear Programming is the one PCM topic JEE Main Paper 1 does not list.
    await page.locator('#topic-m12-12 .evidence-toggle').click();
    const lpEvidence = page.locator('#evidence-m12-12');
    await lpEvidence.waitFor({ state: 'visible' });
    eq(await lpEvidence.locator('.evidence__row').count(), 7, 'Linear Programming evidence rows');
    const lpJee = normalize(await lpEvidence.locator('.evidence__row').nth(6).innerText());
    assert(lpJee.includes('JEEMAIN') && /not listed/i.test(lpJee) && lpJee.includes('Linear Programming'), `JEE Main Linear Programming row: ${lpJee}`);
    assert(lpJee.includes('2027 edition · Verified 2027'), 'JEE Main Linear Programming row still cites the verified 2027 source');
    await page.locator('#topic-m12-12 .evidence-toggle').click();
    await waitCount(page.locator('#evidence-m12-12'), 0);

    // Foundation topics are not listed in JEE Main Paper 1 (aptitude belongs to Paper 2A B.Arch.).
    await page.locator('#topic-apt-01 .evidence-toggle').click();
    const aptEvidence = page.locator('#evidence-apt-01');
    await aptEvidence.waitFor({ state: 'visible' });
    const aptJee = normalize(await aptEvidence.locator('.evidence__row').nth(6).innerText());
    assert(aptJee.includes('JEEMAIN') && /not listed/i.test(aptJee) && aptJee.includes('Paper 2A (B.Arch.)'), `JEE Main aptitude row: ${aptJee}`);
    await page.locator('#topic-apt-01 .evidence-toggle').click();
    await waitCount(page.locator('#evidence-apt-01'), 0);

    await card.locator('.evidence-toggle').click();
    await waitCount(page.locator('#evidence-p11-01'), 0);
  });

  await step('sources & method drawer lists seven official documents and method caveats', async () => {
    const toggle = page.locator('.verify__toggle');
    eq(await toggle.getAttribute('aria-expanded'), 'false', 'sources closed');
    const verifyText = normalize(await page.locator('.verify').innerText());
    assert(verifyText.includes('4 of 7 syllabuses are verified for 2027. Three are provisional.'), `verify heading: ${verifyText.slice(0, 200)}`);
    assert(verifyText.includes('KIITEE, LPUNEST, CUCET and JEE Main were checked against their official 2027 documents.'), 'verify paragraph names the four verified sources');
    assert(verifyText.includes('GECET, AEEE and MET had no topic-wise 2027 syllabus published'), 'verify paragraph names the three provisional sources');
    assert(verifyText.includes('no topic is labelled “Confirmed in all seven official syllabuses” yet.'), 'verify paragraph states no all-seven confirmation');
    assert(verifyText.includes('2027 verified: KIITEE · LPUNEST · GECET') === false, 'verified list excludes GECET');
    assert(verifyText.includes('2027 verified: KIITEE · LPUNEST · CUCET · JEEMAIN'), 'verified status list');
    assert(verifyText.includes('Provisional 2026 check: GECET · AEEE · MET'), 'provisional status list');
    await toggle.click();
    await page.locator('#verify-drawer').waitFor({ state: 'visible' });
    eq(await page.locator('#verify-drawer .source-card').count(), 7, 'source cards');
    const links = await page.locator('#verify-drawer .source-card a').evaluateAll((els) => els.map((el) => ({ href: el.href, rel: el.rel, target: el.target })));
    eq(links.length, 7, 'official source links');
    for (const link of links) {
      assert(link.href.startsWith('https://'), `source https: ${link.href}`);
      eq(link.target, '_blank', 'source link target');
      assert(link.rel.includes('noopener'), 'source link rel');
    }
    const jeeSource = page.locator('#verify-drawer .source-card', { hasText: 'Syllabus for JEE (Main) 2027' });
    eq(await jeeSource.count(), 1, 'JEE Main source card');
    assert((await textOf(jeeSource)).includes('JEEMAIN') && (await textOf(jeeSource)).includes('Paper 1 (B.E./B.Tech.)'), 'JEE Main source title');
    assert((await textOf(jeeSource)).includes('2027 official — verified'), 'JEE Main source verified chip');
    eq(await jeeSource.locator('a').getAttribute('href'), DATA.sources.JEEMAIN.url, 'JEE Main source link');
    const drawerText = normalize(await page.locator('#verify-drawer').innerText());
    assert(drawerText.includes('Currently 0 topics'), 'zero confirmed topics stated');
    assert(drawerText.includes('not an official universal syllabus'), 'method disclaimer');
    assert(drawerText.includes('4 or more of the 7 latest official syllabus editions'), `most-exams rule stated: ${drawerText.slice(0, 300)}`);
    assert(drawerText.includes('1–3 of the 7 latest official syllabus editions'), 'selected-exams rule stated');
    assert(drawerText.includes('Confirmed in all seven official syllabuses'), 'all-seven rule badge stated');
    await toggle.click();
    await waitCount(page.locator('#verify-drawer'), 0);
  });

  await step('common PCM and foundation filters, search and collapse work independently', async () => {
    const pcm = page.locator('.common-stream[data-stream="PCM"]');
    const results = pcm.locator('.common-results');
    const expectedMotion = pcmTopics.filter((t) => t.name.toLowerCase().includes('motion')).length;
    await pcm.locator('#common-search-PCM').fill('motion');
    await waitText(results, `Showing ${expectedMotion} of 66 PCM topics`);
    eq(await pcm.locator('.topic-card').count(), expectedMotion, 'motion search count');
    await pcm.locator('.control-field__clear[aria-label="Clear topic search"]').click();
    await waitText(results, 'Showing 66 of 66 PCM topics');

    await pcm.locator('#common-coverage-PCM').selectOption('selected');
    await waitText(results, 'Showing 1 of 66 PCM topics');
    deepEq(await pcm.locator('.topic-card').evaluateAll((els) => els.map((el) => el.dataset.topicId)), ['m12-12'], 'selected-exam-only topic');
    await pcm.locator('#common-coverage-PCM').selectOption('all');

    const class12Count = pcmTopics.filter((t) => t.class === 'Class 12').length;
    await pcm.locator('#common-class-PCM').selectOption('Class 12');
    await waitText(results, `Showing ${class12Count} of 66 PCM topics`);
    await pcm.locator('#common-class-PCM').selectOption('ALL');

    const chemCount = pcmTopics.filter((t) => t.area === 'Chemistry').length;
    await pcm.locator('.common-tab', { hasText: 'Chemistry' }).click();
    await waitText(results, `Showing ${chemCount} of 66 PCM topics`);
    await pcm.locator('.common-tab', { hasText: 'All PCM' }).click();
    await waitText(results, 'Showing 66 of 66 PCM topics');

    await pcm.locator('.common-results__actions button', { hasText: 'Collapse all' }).click();
    await waitCount(pcm.locator('.topic-card'), 0);
    await pcm.locator('.common-results__actions button', { hasText: 'Expand all' }).click();
    await waitCount(pcm.locator('.topic-card'), 66);

    const foundation = page.locator('.common-stream[data-stream="FOUNDATION"]');
    await foundation.locator('#common-search-FOUNDATION').fill('grammar');
    await waitText(foundation.locator('.common-results'), 'Showing 1 of 12 foundation topics');
    deepEq(await foundation.locator('.topic-card').evaluateAll((els) => els.map((el) => el.dataset.topicId)), ['eng-01'], 'foundation search result');
    await foundation.locator('.control-field__clear[aria-label="Clear topic search"]').click();
    await waitText(foundation.locator('.common-results'), 'Showing 12 of 12 foundation topics');
  });

  await step('progress dashboard renders real zero-state analytics from saved data', async () => {
    eq(await textOf(page.locator('.analytics-hero .p-ring__pct')), '0%', 'overall ring');
    assert((await textOf(page.locator('.analytics-hero__ring-copy h3'))).includes('0 of 445 chapters complete'), 'overall heading');
    const kpis = {};
    for (const el of await page.locator('.analytics-hero__kpis .kpi').all()) {
      kpis[await el.getAttribute('data-kpi')] = await textOf(el.locator('.kpi__value'));
    }
    deepEq(kpis, {
      'total-chapters': '445',
      'chapters-completed': '0',
      'completed-theory': '0',
      'completed-pyq': '0',
      'completed-revisions': '0',
      'total-pyq-questions': '0',
    }, 'KPI values');
    eq(await textOf(page.locator('.analytics-hero__kpis .kpi[data-kpi="total-chapters"] .kpi__caption')), 'Across all seven exam syllabuses', 'total chapters KPI caption');

    eq(await page.locator('.subject-bar').count(), 5, 'subject rows');
    for (const [subject, total] of Object.entries(SUBJECT_TOTALS)) {
      const row = page.locator(`.subject-bar[data-subject-progress="${subject}"]`);
      assert((await textOf(row.locator('.subject-bar__nums'))).includes(`0 / ${total} chapters complete`), `${subject} total`);
      eq(await textOf(row.locator('.subject-bar__pct')), '0%', `${subject} pct`);
    }
    const classCounts = await page.locator('.class-card').evaluateAll((els) => els.map((el) => el.querySelector('.class-card__count')?.textContent?.replace(/\s+/g, ' ').trim()));
    deepEq(classCounts, ['0 of 219 chapters complete', '0 of 226 chapters complete'], 'class split totals');
    eq((await textOf(page.locator('.analytics-panel', { hasText: 'Class 11 vs Class 12' }).locator('.analytics-panel__head .panel-count'))), '445 chapters', 'class split panel total');
    // Class 11/12 totals must add up to the 445 mapped chapters (378 legacy + 67 JEE Main).
    eq(await page.locator('.exam-progress-row').count(), 7, 'exam progress rows');
    for (const exam of DATA.exams) {
      const row = page.locator(`.exam-progress-row[data-exam-progress="${exam.code}"]`);
      assert((await textOf(row.locator('.exam-progress-row__nums'))).includes(`0/${chapterCounts[exam.code]} complete`), `${exam.code} row total`);
    }
    const commonProgress = normalize(await page.locator('.common-progress').innerText());
    assert(commonProgress.includes('0 of 66 priority topics complete'), 'common PCM count');
    assert(commonProgress.includes('0/12 complete'), 'foundation count');

    const countLine = await textOf(page.locator('.incomplete-panel__count'));
    assert(countLine.includes(`${PRIORITY_CHAPTERS.length} incomplete priority chapters across all seven exams`), `incomplete count line: ${countLine}`);
    eq(PRIORITY_CHAPTERS.length, 378, 'priority chapters including 61 JEE Main chapters');
    eq(PRIORITY_CHAPTERS.filter((c) => c.exam === 'JEEMAIN').length, 61, 'JEE Main priority chapters');
    eq(await page.locator('.incomplete-row').count(), 8, 'first 8 incomplete rows');
    const moreButton = page.locator('.incomplete-panel__more button');
    eq(await textOf(moreButton), `Show all ${PRIORITY_CHAPTERS.length} incomplete chapters`, 'show all button label');
    await moreButton.click();
    eq(await page.locator('.incomplete-row').count(), PRIORITY_CHAPTERS.length, 'all incomplete rows shown');
    eq(await textOf(page.locator('.incomplete-panel__more button')), 'Show first 8', 'show first 8 label');
    await page.locator('.incomplete-panel__more button').click();
    eq(await page.locator('.incomplete-row').count(), 8, 'collapsed back to 8 rows');

    const priorityToggle = page.locator('.incomplete-panel label.toggle-control');
    await setToggle(priorityToggle, false);
    await waitText(page.locator('.incomplete-panel__count'), `${TOTAL} incomplete chapters across all seven exams`);
    assert((await textOf(page.locator('.incomplete-panel__count'))).includes(`${TOTAL} incomplete chapters across all seven exams`), 'all 445 incomplete');
    await setToggle(priorityToggle, true);
    const jeePriority = PRIORITY_CHAPTERS.filter((c) => c.exam === 'JEEMAIN').length;
    await page.selectOption('#incomplete-exam', 'JEEMAIN');
    await waitText(page.locator('.incomplete-panel__count'), `${jeePriority} incomplete priority chapters in JEEMAIN`);
    const jeeFirstRow = await page.locator('.incomplete-row').first().getAttribute('aria-label');
    assert(jeeFirstRow.startsWith('Open JEEMAIN '), `JEE Main incomplete row: ${jeeFirstRow}`);
    const metPriority = PRIORITY_CHAPTERS.filter((c) => c.exam === 'MET').length;
    await page.selectOption('#incomplete-exam', 'MET');
    await waitText(page.locator('.incomplete-panel__count'), `${metPriority} incomplete priority chapters in MET`);
    await page.selectOption('#incomplete-exam', 'ALL');
  });

  await step('settings show preserved storage keys, backup summary and system facts', async () => {
    const settingsText = normalize(await page.locator('#settings').innerText());
    for (const key of Object.values(KEYS)) assert(settingsText.includes(key), `storage key ${key} visible`);
    assert(settingsText.includes('Connected — saves instantly'), 'storage status fact');
    assert(/current hero scene/i.test(settingsText) && settingsText.includes('Static illustration'), 'scene fact reflects reduced-motion static illustration');
    assert(/reduced motion/i.test(settingsText) && settingsText.includes('decorative motion disabled'), 'reduced motion fact');
    eq(await page.locator('.graphics-option').count(), 2, 'graphics radio options');
    eq(await page.locator('#reset-exam-select option').count(), 7, 'reset exam options');
    eq(await page.locator('#reset-exam-select option').last().innerText(), 'JEEMAIN — NTA · National', 'reset exam options include JEE Main');
    assert(settingsText.includes('No Supabase, no login'), 'local-only statement');
    const backupText = normalize(await page.locator('.backup-format').innerText());
    assert(backupText.includes('0 / 445 chapters complete') && backupText.includes('0 / 78 common topics'), `backup summary: ${backupText}`);
  });

  await step('no console errors, page errors or failed requests on fresh load', async () => {
    deepEq(issues, [], 'browser issues');
  });

  await context.close();
}

async function setCanonicalExamTabs(page) {
  // Helper kept for readability: the tracker is already on KIITEE at this point.
  const exam = await page.locator('#tracker-panel').getAttribute('data-exam');
  eq(exam, 'KIITEE', 'tracker should be on KIITEE');
}

// ---------------------------------------------------------------------------
// Suite 2 — Seeded legacy migration, persistence, sync, progress, import/export, reset
// ---------------------------------------------------------------------------

async function suiteFunctional(browser) {
  section('Suite 2 — Legacy migration, checklist persistence, common sync, progress, backup/import/reset');
  const context = await browser.newContext({ viewport: { width: 1440, height: 940 }, reducedMotion: 'reduce' });
  await seedLegacy(context, SEED);
  const page = await context.newPage();
  const issues = watchPage(page);

  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#chapter-KIITEE-physics-class-11-01');
  const today = await localTodayKey(page);

  await step('legacy flat data seeds the detailed common checklist without altering legacy keys', async () => {
    const store = await readStore(page);
    deepEq(store.legacy, SEED, 'legacy store preserved verbatim');
    eq(store.common.version, 1, 'common version');
    eq(store.common.seededFromLegacy, true, 'seeded flag');
    deepEq(Object.keys(store.common.items).sort(), ['p11-01', 'p11-02', 'p11-03'], 'seeded common topic ids');
    for (const id of ['p11-01', 'p11-02', 'p11-03']) {
      const item = store.common.items[id];
      eq(item.theory, true, `${id} theory seeded`);
      eq(item.revision, true, `${id} revision seeded`);
      eq(item.pyq, 0, `${id} pyq default`);
      eq(item.pyqDone, false, `${id} pyqDone default`);
    }
    eq(store.meta.activity[today] ?? 0, 0, 'seeding must not fake study activity');
  });

  await step('homepage overview, exam cards and tracker show seeded legacy progress', async () => {
    const cells = page.locator('.hero-telemetry .telemetry-cell');
    const values = [];
    for (let i = 0; i < 5; i += 1) values.push(await textOf(cells.nth(i).locator('.telemetry-cell__value')));
    deepEq(values, ['0.4%', '445', '4', '2', '2'], 'overview values');
    eq(await textOf(cells.nth(0).locator('.telemetry-cell__caption')), '2 / 445 chapters complete', 'overview caption');
    eq(await textOf(page.locator('.planet-glass__value')), '0.4%', 'planet glass value');

    const cardCounts = await page.locator('.exam-card').evaluateAll((els) =>
      Object.fromEntries(
        els.map((el) => [
          el.dataset.exam,
          (el.querySelector('.exam-card__counts')?.textContent || '').replace(/\s*\/\s*/g, ' / ').replace(/\s+/g, ' ').trim(),
        ]),
      ),
    );
    deepEq(cardCounts, {
      KIITEE: '1 completed / 64 chapters',
      LPUNEST: '1 completed / 61 chapters',
      GECET: '0 completed / 68 chapters',
      AEEE: '0 completed / 57 chapters',
      CUCET: '0 completed / 70 chapters',
      MET: '0 completed / 58 chapters',
      JEEMAIN: '0 completed / 67 chapters',
    }, 'exam card counts');
    eq(await textOf(page.locator('.exam-card[data-exam="KIITEE"] .exam-card__pct')), '1.6%', 'KIITEE card percent');
    eq(await textOf(page.locator('.exam-card[data-exam="LPUNEST"] .exam-card__pct')), '1.6%', 'LPUNEST card percent');
    eq(await textOf(page.locator('.exam-card[data-exam="GECET"] .exam-card__pct')), '0%', 'GECET card percent');
    eq(await textOf(page.locator('.exam-card[data-exam="JEEMAIN"] .exam-card__pct')), '0%', 'JEE Main card percent');

    const k1 = page.locator('#chapter-KIITEE-physics-class-11-01');
    eq(await k1.locator('input[aria-label="Theory completed"]').isChecked(), true, 'K1 theory');
    eq(await k1.locator('input[aria-label="Revision completed"]').isChecked(), true, 'K1 revision');
    eq(await k1.locator('input[aria-label="PYQ practice completed"]').isChecked(), true, 'K1 pyqDone');
    eq(await k1.locator('input.pyq-input').inputValue(), '12', 'K1 pyq count');
    eq(await k1.getAttribute('data-complete'), 'true', 'K1 complete');
    assert((await textOf(k1)).includes('COMPLETE'), 'K1 complete chip');

    const k2 = page.locator('#chapter-KIITEE-physics-class-11-02');
    eq(await k2.getAttribute('data-complete'), 'false', 'K2 not complete');
    eq(await k2.locator('input[aria-label="Theory completed"]').isChecked(), true, 'K2 theory');
    eq(await k2.locator('input[aria-label="Revision completed"]').isChecked(), false, 'K2 revision');
    eq(await k2.locator('input.pyq-input').inputValue(), '5', 'K2 pyq count');
    assert((await textOf(k2)).includes('IN PROGRESS'), 'K2 in progress chip');

    const stats = await page.locator('.tracker-stat').evaluateAll((els) =>
      els.map((el) => ({ label: el.querySelector('.tracker-stat__label')?.textContent?.trim(), value: el.querySelector('.tracker-stat__value')?.textContent?.replace(/\s+/g, ' ').trim() })),
    );
    deepEq(stats.map((s) => s.label), ['THEORY COMPLETED', 'PYQ COMPLETED', 'REVISION COMPLETED', 'PYQ QUESTIONS LOGGED'], 'tracker stat labels');
    assert(stats[0].value.includes('2/ 64') && stats[0].value.includes('3.1%'), `theory stat: ${stats[0].value}`);
    assert(stats[1].value.includes('1/ 64') && stats[1].value.includes('1.6%'), `PYQ stat: ${stats[1].value}`);
    assert(stats[2].value.includes('1/ 64') && stats[2].value.includes('1.6%'), `revision stat: ${stats[2].value}`);
    assert(/17\s*questions/.test(stats[3].value), `questions stat: ${stats[3].value}`);
    eq(await textOf(page.locator('.tracker-ring__pct')), '1.6%', 'tracker ring percent');
  });

  await step('checklist edits update the legacy schema, counters, last-studied, recent and streak', async () => {
    const k2 = page.locator('#chapter-KIITEE-physics-class-11-02');
    await setCheck(k2, 'Revision completed', true);
    await waitFor(async () => (await readStore(page)).legacy[K2]?.revision === true, { label: 'K2 revision saved' });
    eq(await k2.locator('.chapter-card__badges').innerText().then((t) => t.includes('COMPLETE')), true, 'K2 marked complete in UI');
    await waitText(page.locator('.tracker-ring__pct'), '3.1%');
    await waitText(page.locator('.planet-glass__value'), '0.7%');

    const pyq = k2.locator('input.pyq-input');
    await pyq.fill('');
    await waitFor(async () => (await readStore(page)).legacy[K2]?.pyq === 0, { label: 'empty PYQ input saves 0' });
    await pyq.fill('7');
    await pyq.blur();
    await waitFor(async () => (await readStore(page)).legacy[K2]?.pyq === 7, { label: 'PYQ count 7 saved' });
    await setCheck(k2, 'PYQ practice completed', true);
    await waitFor(async () => (await readStore(page)).legacy[K2]?.pyqDone === true, { label: 'PYQ done saved' });

    const store = await readStore(page);
    deepEq(store.legacy[K2], { theory: true, pyq: 7, pyqDone: true, revision: true }, 'K2 legacy shape');
    const todayKey = await localTodayKey(page);
    eq(store.meta.activity[todayKey], 4, 'four real edits recorded today');
    eq(store.meta.lastStudied.key, K2, 'lastStudied key');
    eq(store.meta.lastStudied.title, 'Kinematics', 'lastStudied title');
    eq(store.meta.recent[0].id, `chapter:${K2}`, 'recent first item');
    eq(store.meta.recent.length, 1, 'recent has one chapter');

    await waitFor(
      async () => {
        const texts = await page.locator('.tracker-stat__value').evaluateAll((els) => els.map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim()));
        return (
          texts[1].includes('2/ 64') &&
          texts[1].includes('3.1%') &&
          texts[2].includes('2/ 64') &&
          texts[2].includes('3.1%') &&
          /19\s*questions/.test(texts[3])
        );
      },
      { label: 'tracker stats update to PYQ 2/64 and 19 questions' },
    );
    eq(await textOf(page.locator('.last-studied__title')), 'Kinematics', 'last studied panel');
    assert((await textOf(page.locator('.last-studied__time'))).includes('just now'), 'last studied time');
    eq(await page.locator('.recent-item').count(), 1, 'recent panel items');
    assert((await textOf(page.locator('.recent-item'))).includes('Kinematics'), 'recent panel title');
    await waitText(page.locator('.streak-current__value'), '1');
    eq(
      await page.locator('.activity__grid .activity__cell--l1, .activity__grid .activity__cell--l2, .activity__grid .activity__cell--l3, .activity__grid .activity__cell--l4').count(),
      1,
      'one active heatmap cell',
    );
  });

  await step('state survives a full page reload', async () => {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#chapter-KIITEE-physics-class-11-02');
    const k2 = page.locator('#chapter-KIITEE-physics-class-11-02');
    eq(await k2.locator('input[aria-label="Revision completed"]').isChecked(), true, 'K2 revision after reload');
    eq(await k2.locator('input[aria-label="PYQ practice completed"]').isChecked(), true, 'K2 pyqDone after reload');
    eq(await k2.locator('input.pyq-input').inputValue(), '7', 'K2 pyq after reload');
    await waitText(page.locator('.tracker-ring__pct'), '3.1%');
    await waitText(page.locator('.planet-glass__value'), '0.7%');
    eq(await textOf(page.locator('.last-studied__title')), 'Kinematics', 'lastStudied after reload');
    await waitText(page.locator('.streak-current__value'), '1');
    const store = await readStore(page);
    eq(store.meta.activity[today], 4, 'activity persisted');
    deepEq(Object.keys(store.common.items).sort(), ['p11-01', 'p11-02', 'p11-03'], 'common store not reseeded');
  });

  await step('common-core checklist edits persist and sync linked legacy COMMON:: flags', async () => {
    const pcm = page.locator('.common-stream[data-stream="PCM"]');
    await waitCount(pcm.locator('.topic-card.is-complete'), 3);
    const summaryMain = pcm.locator('.common-stream__progress-main');
    await waitText(summaryMain, '3/ 66 complete');

    // Unchecking one of two linked topics must flip the legacy Kinematics flag to false.
    const p1102 = page.locator('#topic-p11-02');
    await setCheck(p1102, 'Revision completed', false);
    await waitFor(async () => (await readStore(page)).common.items['p11-02']?.revision === false, { label: 'p11-02 revision false' });
    let store = await readStore(page);
    eq(store.legacy['COMMON::Physics::Kinematics'], false, 'Kinematics flag flips false when a linked topic is incomplete');
    eq(store.common.items['p11-02'].theory, true, 'p11-02 theory kept');
    await waitCount(pcm.locator('.topic-card.is-complete'), 2);
    await waitText(summaryMain, '2/ 66 complete');

    // Making another single-topic group complete sets its legacy flag to true.
    const p1104 = page.locator('#topic-p11-04');
    await setCheck(p1104, 'Theory completed', true);
    await setCheck(p1104, 'Revision completed', true);
    await waitFor(async () => (await readStore(page)).common.items['p11-04']?.revision === true, { label: 'p11-04 complete' });
    store = await readStore(page);
    eq(store.legacy['COMMON::Physics::Laws of Motion'], true, 'Laws of Motion flag true when its only topic completes');
    await waitCount(pcm.locator('.topic-card.is-complete'), 3);

    // PYQ number + PYQ done on p11-01.
    const p1101 = page.locator('#topic-p11-01');
    const pyq = p1101.locator('input.pyq-input');
    await pyq.fill('18');
    await pyq.blur();
    await waitFor(async () => (await readStore(page)).common.items['p11-01']?.pyq === 18, { label: 'p11-01 pyq 18' });
    await setCheck(p1101, 'PYQ practice completed', true);
    await waitFor(async () => (await readStore(page)).common.items['p11-01']?.pyqDone === true, { label: 'p11-01 pyqDone' });
    assert((await textOf(p1101.locator('.topic-card__coverage'))).includes('Included in most exams'), 'p11-01 coverage label remains');

    // Re-checking p11-02 completes both Kinematics topics → legacy flag true again.
    await setCheck(p1102, 'Revision completed', true);
    await waitFor(async () => (await readStore(page)).legacy['COMMON::Physics::Kinematics'] === true, { label: 'Kinematics flag restored true' });
    await waitCount(pcm.locator('.topic-card.is-complete'), 4);
    await waitText(summaryMain, '4/ 66 complete');
    await waitText(pcm.locator('.common-stream__progress-pct'), '6.1%');
    store = await readStore(page);
    deepEq(store.common.items['p11-01'], { theory: true, pyq: 18, pyqDone: true, revision: true, updatedAt: store.common.items['p11-01'].updatedAt }, 'p11-01 stored shape');
    assert(store.common.items['p11-01'].updatedAt > 0, 'updatedAt recorded');
    eq(store.common.items['p11-04'].theory && store.common.items['p11-04'].revision, true, 'p11-04 complete');
    eq(store.meta.activity[today], 10, 'activity counts every common-core edit');
    eq(store.legacy[K2].pyq, 7, 'chapter legacy progress untouched by common edits');
  });

  await step('foundation track edits stay separate from PCM and legacy flags', async () => {
    const storeBefore = await readStore(page);
    const foundation = page.locator('.common-stream[data-stream="FOUNDATION"]');
    const eng01 = page.locator('#topic-eng-01');
    await setCheck(eng01, 'Theory completed', true);
    await setCheck(eng01, 'Revision completed', true);
    await waitFor(async () => (await readStore(page)).common.items['eng-01']?.revision === true, { label: 'eng-01 complete' });
    await waitText(foundation.locator('.common-stream__progress-main'), '1/ 12 complete');
    await waitCount(foundation.locator('.topic-card.is-complete'), 1);
    const storeAfter = await readStore(page);
    deepEq(storeAfter.legacy, storeBefore.legacy, 'foundation edit leaves legacy store completely unchanged');
    eq(storeAfter.meta.activity[today], 12, 'foundation edits counted as activity');
    eq(storeAfter.meta.lastStudied.topicId, 'eng-01', 'lastStudied foundation topic');
    eq(storeAfter.common.items['eng-01'].theory && storeAfter.common.items['eng-01'].revision, true, 'eng-01 complete in common store');
    const pcmCount = await page.locator('.common-stream[data-stream="PCM"] .topic-card.is-complete').count();
    eq(pcmCount, 4, 'PCM completion unchanged by foundation');
  });

  await step('progress dashboard matches computed values after real edits', async () => {
    eq(await textOf(page.locator('.analytics-hero .p-ring__pct')), '0.7%', 'overall ring after edits');
    assert((await textOf(page.locator('.analytics-hero__ring-copy h3'))).includes('3 of 445 chapters complete'), 'overall heading after edits');
    const kpis = {};
    for (const el of await page.locator('.analytics-hero__kpis .kpi').all()) {
      kpis[await el.getAttribute('data-kpi')] = { value: await textOf(el.locator('.kpi__value')), caption: await textOf(el.locator('.kpi__caption')) };
    }
    eq(kpis['total-chapters'].value, '445', 'total chapters KPI');
    eq(kpis['chapters-completed'].value, '3', 'chapters completed KPI');
    assert(kpis['chapters-completed'].caption.includes('4 started'), `started caption: ${kpis['chapters-completed'].caption}`);
    eq(kpis['completed-theory'].value, '4', 'theory KPI');
    eq(kpis['completed-pyq'].value, '3', 'PYQ done KPI');
    eq(kpis['completed-revisions'].value, '3', 'revision KPI');
    eq(kpis['total-pyq-questions'].value, '22', 'PYQ questions KPI');

    const physics = page.locator('.subject-bar[data-subject-progress="Physics"]');
    assert((await textOf(physics.locator('.subject-bar__nums'))).includes('3 / 136 chapters complete'), 'physics completed/total');
    eq(await textOf(physics.locator('.subject-bar__pct')), '2.2%', 'physics percent (3/136)');
    const physicsMeta = await textOf(physics.locator('.subject-bar__meta'));
    assert(physicsMeta.includes('Theory 3') && physicsMeta.includes('PYQ done 2') && physicsMeta.includes('Revision 3') && physicsMeta.includes('19 PYQ questions logged'), `physics meta: ${physicsMeta}`);
    const english = page.locator('.subject-bar[data-subject-progress="English"]');
    assert((await textOf(english.locator('.subject-bar__nums'))).includes('0 / 24 chapters complete'), 'english 0/24');
    assert((await textOf(english.locator('.subject-bar__meta'))).includes('Theory 1') && (await textOf(english.locator('.subject-bar__meta'))).includes('3 PYQ questions logged'), 'english meta');
    for (const subject of ['Chemistry', 'Mathematics', 'Aptitude & Reasoning']) {
      const row = page.locator(`.subject-bar[data-subject-progress="${subject}"]`);
      assert((await textOf(row.locator('.subject-bar__meta'))).includes('Theory 0'), `${subject} untouched`);
    }

    const class11 = page.locator('.class-card[data-class-progress="Class 11"]');
    assert((await textOf(class11.locator('.class-card__count'))).includes('3 of 219 chapters complete'), 'class 11 count');
    eq(await textOf(class11.locator('.p-ring__pct')), '1.4%', 'class 11 ring (3/219)');
    const class11Text = normalize(await class11.innerText());
    assert(
      /THEORY 4\//i.test(class11Text) &&
        /PYQ DONE 3\//i.test(class11Text) &&
        /REVISION 3\//i.test(class11Text) &&
        /22 PYQ questions logged/i.test(class11Text),
      `class 11 detail: ${class11Text}`,
    );
    const class12 = page.locator('.class-card[data-class-progress="Class 12"]');
    assert((await textOf(class12.locator('.class-card__count'))).includes('0 of 226 chapters complete'), 'class 12 count');
    eq(await textOf(class12.locator('.p-ring__pct')), '0%', 'class 12 ring');

    const kiiteeRow = page.locator('.exam-progress-row[data-exam-progress="KIITEE"]');
    assert((await textOf(kiiteeRow)).includes('2/64 complete') && (await textOf(kiiteeRow)).includes('3.1%'), 'KIITEE progress row');
    assert((await textOf(kiiteeRow.locator('.exam-progress-row__meta'))).includes('Theory 2 · PYQ 2 · Revision 2 · 19 PYQ questions'), 'KIITEE row meta');
    const metRow = page.locator('.exam-progress-row[data-exam-progress="MET"]');
    assert((await textOf(metRow.locator('.exam-progress-row__meta'))).includes('Theory 1 · PYQ 1 · Revision 0 · 3 PYQ questions'), 'MET row meta');
    const lpuRow = page.locator('.exam-progress-row[data-exam-progress="LPUNEST"]');
    assert((await textOf(lpuRow)).includes('1/61 complete') && (await textOf(lpuRow)).includes('1.6%'), 'LPUNEST row');
    const jeeRow = page.locator('.exam-progress-row[data-exam-progress="JEEMAIN"]');
    assert((await textOf(jeeRow)).includes('0/67 complete') && (await textOf(jeeRow)).includes('0%'), 'JEE Main row untouched');

    const commonProgress = normalize(await page.locator('.common-progress').innerText());
    assert(commonProgress.includes('4 of 66 priority topics complete'), 'common PCM progress count');
    assert(commonProgress.includes('6.1%'), 'common PCM percent');
    assert(
      /THEORY 4\/66/i.test(commonProgress) && /PYQ DONE 1\/66/i.test(commonProgress) && /REVISION 4\/66/i.test(commonProgress),
      `common PCM stats: ${commonProgress}`,
    );
    assert(commonProgress.includes('18 PYQ questions logged across common-core topics'), 'common PCM PYQ questions');
    assert(commonProgress.includes('1/12 complete'), 'foundation progress count');
    assert(commonProgress.includes('1 / 5 topics complete'), 'English foundation area 1/5 (only eng-01 completed)');
  });

  await step('incomplete chapters panel filters, expands and jumps to the exact chapter', async () => {
    const expectedPriorityIncomplete = PRIORITY_CHAPTERS.filter((c) => c.exam !== 'CUCET' || true).length - 3;
    // Every completed priority chapter is one of the three started in KIITEE/LPUNEST seeds; verify dynamically.
    const completedKeys = new Set([K1, K2, L1]);
    const priorityIncomplete = PRIORITY_CHAPTERS.filter((c) => !completedKeys.has(`${c.exam}::${c.subject}::${c.cls}::${c.title}`));
    eq(priorityIncomplete.length, expectedPriorityIncomplete, 'priority incomplete sanity');
    const countLine = await textOf(page.locator('.incomplete-panel__count'));
    assert(countLine.includes(`${priorityIncomplete.length} incomplete priority chapters across all seven exams`), `incomplete count: ${countLine}`);

    const metIncomplete = priorityIncomplete.filter((c) => c.exam === 'MET').length;
    await page.selectOption('#incomplete-exam', 'MET');
    await waitText(page.locator('.incomplete-panel__count'), `${metIncomplete} incomplete priority chapters in MET`);
    await page.selectOption('#incomplete-exam', 'ALL');

    await setToggle(page.locator('.incomplete-panel label.toggle-control'), false);
    await waitText(page.locator('.incomplete-panel__count'), `${TOTAL - 3} incomplete chapters across all seven exams`);
    await setToggle(page.locator('.incomplete-panel label.toggle-control'), true);
    await waitText(page.locator('.incomplete-panel__count'), `${priorityIncomplete.length} incomplete priority chapters across all seven exams`);

    const firstRow = page.locator('.incomplete-row').first();
    const label = await firstRow.getAttribute('aria-label');
    const [examCode, ...titleParts] = label.replace(/^Open /, '').split(' ');
    const chapter = allChapters.find((c) => c.exam === examCode && c.title === titleParts.join(' '));
    assert(chapter, `row label resolves to a chapter: ${label}`);
    await firstRow.click();
    await waitFor(async () => (await page.locator('#tracker-panel').getAttribute('data-exam')) === examCode, { label: `tracker switches to ${examCode}` });
    const card = page.locator(`#chapter-${chapter.id}`);
    await waitFor(async () => (await card.getAttribute('class')).includes('is-highlighted'), { label: 'jumped chapter highlighted' });
    eq((await readStore(page)).meta.settings.lastExam, examCode, 'lastExam updated by jump');
    const top = await card.evaluate((el) => el.getBoundingClientRect().top);
    assert(top > -50 && top < 1100, `jumped chapter should be in viewport, top=${top}`);
    await clickExamTab(page, 'KIITEE');
  });

  await step('export downloads a complete ORBIT backup matching current localStorage', async () => {
    const store = await readStore(page);
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 10000 }),
      page.locator('[data-testid="export-button"]').click(),
    ]);
    const filename = download.suggestedFilename();
    assert(/^orbit-progress-\d{4}-\d{2}-\d{2}\.json$/.test(filename), `export filename: ${filename}`);
    const savedPath = path.join(OUT, filename);
    await download.saveAs(savedPath);
    const backup = JSON.parse(fs.readFileSync(savedPath, 'utf8'));
    eq(backup.app, 'ORBIT', 'backup app');
    eq(backup.version, 1, 'backup version');
    assert(!Number.isNaN(Date.parse(backup.exportedAt)), 'backup exportedAt ISO');
    deepEq(backup.data.legacy, store.legacy, 'backup legacy equals localStorage');
    deepEq(backup.data.common, store.common, 'backup common equals localStorage');
    deepEq(backup.data.meta, store.meta, 'backup meta equals localStorage');
    await waitText(page.locator('[data-testid="export-status"]'), `Exported ${filename}`);
    assert((await textOf(page.locator('[data-testid="export-status"]'))).includes('3/445 chapters complete, 5/78 common topics complete'), 'export status summary');
    fs.writeFileSync(path.join(OUT, 'orbit-export.json'), JSON.stringify(backup, null, 2));
  });

  await step('ORBIT backup import restores the exact exported state after later edits', async () => {
    const exported = JSON.parse(fs.readFileSync(path.join(OUT, 'orbit-export.json'), 'utf8'));
    // Change state after the export: uncheck Revision on K1.
    const k1 = page.locator('#chapter-KIITEE-physics-class-11-01');
    await setCheck(k1, 'Revision completed', false);
    await waitFor(async () => (await readStore(page)).legacy[K1]?.revision === false, { label: 'K1 unchecked' });
    await waitText(page.locator('.planet-glass__value'), '0.4%');

    await page.locator('#orbit-import-file').setInputFiles({
      name: 'orbit-export.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(exported)),
    });
    await waitText(page.locator('[data-testid="import-status"]'), 'Import complete — orbit-export.json');
    const statusText = await textOf(page.locator('[data-testid="import-status"]'));
    assert(statusText.includes('ORBIT backup restored — 3/445 chapters complete and 5/78 common topics complete'), `ORBIT import summary: ${statusText}`);
    const store = await readStore(page);
    deepEq(store.legacy, exported.data.legacy, 'legacy restored');
    deepEq(store.common, exported.data.common, 'common restored');
    deepEq(store.meta, exported.data.meta, 'meta restored');
    await waitText(page.locator('.planet-glass__value'), '0.7%');
    eq(await page.locator('#chapter-KIITEE-physics-class-11-01 input[aria-label="Revision completed"]').isChecked(), true, 'K1 restored after import');
    await waitText(page.locator('.streak-current__value'), '1');
  });

  await step('legacy flat backup import works and rebuilds the common checklist', async () => {
    const legacyBackup = {
      'MET::English::Class 11::Vocabulary': { theory: true, pyq: 2, pyqDone: false, revision: true },
      'COMMON::Physics::Units and Measurements': true,
    };
    const settingsBefore = (await readStore(page)).meta.settings;
    await page.locator('#orbit-import-file').setInputFiles({
      name: 'engineering-entrance-progress.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(legacyBackup)),
    });
    await waitText(page.locator('[data-testid="import-status"]'), 'Import complete — engineering-entrance-progress.json');
    const statusText = await textOf(page.locator('[data-testid="import-status"]'));
    assert(statusText.includes('Legacy backup restored — 1/445 chapters complete'), `legacy import summary: ${statusText}`);
    assert(statusText.includes('carried into the new checklist'), 'legacy import common note');
    const store = await readStore(page);
    deepEq(store.legacy, legacyBackup, 'legacy keys replaced by flat backup');
    deepEq(store.meta.settings, settingsBefore, 'preferences kept after legacy import');
    eq(Object.keys(store.meta.activity).length, 0, 'legacy import adds no activity');
    eq(store.meta.recent.length, 0, 'legacy import adds no recent items');
    eq(store.meta.lastStudied, null, 'legacy import leaves lastStudied empty');
    deepEq(Object.keys(store.common.items).sort(), ['p11-01'], 'common rebuilt from legacy booleans');
    eq(store.common.items['p11-01'].theory && store.common.items['p11-01'].revision, true, 'p11-01 seeded complete');
    await waitText(page.locator('.planet-glass__value'), '0.2%');
    await waitText(page.locator('.streak-current__value'), '0');
    assert((await textOf(page.locator('.last-studied'))).includes('Nothing logged yet'), 'last studied empty');
    eq(await page.locator('.recent-item').count(), 0, 'recent empty');
    await waitText(page.locator('.common-stream[data-stream="PCM"] .common-stream__progress-main'), '1/ 66 complete');
    await clickExamTab(page, 'MET');
    eq(await page.locator('#chapter-MET-english-class-11-02 input[aria-label="Theory completed"]').isChecked(), true, 'imported MET chapter tick');
    eq(await page.locator('#chapter-MET-english-class-11-02 input[aria-label="Revision completed"]').isChecked(), true, 'imported MET chapter revision');
  });

  await step('reset selected exam clears only that exam; modal supports Escape and focus', async () => {
    const before = await readStore(page);
    eq(before.legacy['MET::English::Class 11::Vocabulary'].revision, true, 'precondition MET chapter present');
    eq(before.legacy['COMMON::Physics::Units and Measurements'], true, 'precondition common flag present');
    await page.selectOption('#reset-exam-select', 'MET');
    assert((await textOf(page.locator('.reset-summary'))).includes('MET currently has 1 started and 1 completed of 58 chapters'), 'reset summary');
    await page.locator('[data-testid="reset-open-button"]').click();
    const dialog = page.locator('[role="alertdialog"]');
    await dialog.waitFor({ state: 'visible' });
    eq(await textOf(dialog.locator('#reset-dialog-title')), 'Reset all progress for MET?', 'reset dialog exact title');
    await waitFor(async () => (await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))) === 'reset-cancel', { label: 'focus moves to Cancel' });
    const dialogText = normalize(await dialog.innerText());
    assert(dialogText.includes('1 started') && dialogText.includes('1 completed') && dialogText.includes('not touched'), `dialog detail: ${dialogText}`);
    await page.keyboard.press('Escape');
    await waitCount(dialog, 0);
    deepEq((await readStore(page)).legacy, before.legacy, 'Escape cancels reset');
    eq(await page.locator('body').evaluate((el) => el.style.overflow), '', 'body scroll restored after modal closes');

    await page.locator('[data-testid="reset-open-button"]').click();
    await dialog.waitFor({ state: 'visible' });
    await page.locator('[data-testid="reset-confirm"]').click();
    await waitCount(dialog, 0);
    await waitText(page.locator('[data-testid="reset-status"]'), 'Reset complete — all saved chapter progress for MET was cleared.');
    const after = await readStore(page);
    eq(after.legacy['MET::English::Class 11::Vocabulary'], undefined, 'MET chapter removed');
    eq(after.legacy['COMMON::Physics::Units and Measurements'], true, 'legacy COMMON flag untouched by reset');
    deepEq(after.common, before.common, 'common checklist untouched by reset');
    deepEq(after.meta.activity, before.meta.activity, 'reset adds no activity');
    await waitText(page.locator('.planet-glass__value'), '0%');
    eq(await page.locator('#chapter-MET-english-class-11-02 input[aria-label="Theory completed"]').isChecked(), false, 'MET chapter unchecked after reset');
    await waitText(page.locator('.common-stream[data-stream="PCM"] .common-stream__progress-main'), '1/ 66 complete');
    await page.selectOption('#reset-exam-select', 'KIITEE');
    assert((await textOf(page.locator('.reset-summary'))).includes('KIITEE currently has 0 started and 0 completed of 64 chapters'), 'other exams unaffected by reset');
  });

  await step('JEE Main progress saves to the legacy key, survives reload and resets independently', async () => {
    const before = await readStore(page);
    const jeeKey = 'JEEMAIN::Physics::Class 11::Units and Measurements';
    await clickExamTab(page, 'JEEMAIN');
    const card = page.locator('#chapter-JEEMAIN-physics-class-11-01');
    eq(await textOf(card.locator('.chapter-card__title')), 'Units and Measurements', 'JEE Main card opened');
    await setCheck(card, 'Theory completed', true);
    await setCheck(card, 'Revision completed', true);
    await waitFor(async () => (await readStore(page)).legacy[jeeKey]?.revision === true, { label: 'JEE Main chapter saved' });
    let store = await readStore(page);
    deepEq(store.legacy[jeeKey], { theory: true, pyq: 0, pyqDone: false, revision: true }, 'JEE Main row shape in engEntranceTracker2027');
    deepEq(store.common, before.common, 'JEE Main edit leaves common store untouched');
    eq(store.legacy['COMMON::Physics::Units and Measurements'], true, 'JEE Main edit leaves legacy COMMON flag untouched');
    assert((await textOf(page.locator('.tracker-stat').first())).includes('1/ 67'), 'JEE Main theory stat 1/67');
    await waitText(page.locator('.tracker-ring__pct'), '1.5%');
    await waitText(card.locator('.chapter-card__badges'), 'COMPLETE');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#chapter-JEEMAIN-physics-class-11-01');
    eq(await page.locator('#tracker-panel').getAttribute('data-exam'), 'JEEMAIN', 'JEE Main remains selected after reload');
    const reloaded = page.locator('#chapter-JEEMAIN-physics-class-11-01');
    eq(await reloaded.locator('input[aria-label="Theory completed"]').isChecked(), true, 'JEE Main theory survives reload');
    eq(await reloaded.locator('input[aria-label="Revision completed"]').isChecked(), true, 'JEE Main revision survives reload');
    eq((await readStore(page)).legacy[jeeKey].theory, true, 'JEE Main key survives reload');

    const preReset = await readStore(page);
    await page.selectOption('#reset-exam-select', 'JEEMAIN');
    assert((await textOf(page.locator('.reset-summary'))).includes('JEEMAIN currently has 1 started and 1 completed of 67 chapters'), 'JEE Main reset summary');
    await page.locator('[data-testid="reset-open-button"]').click();
    const dialog = page.locator('[role="alertdialog"]');
    await dialog.waitFor({ state: 'visible' });
    eq(await textOf(dialog.locator('#reset-dialog-title')), 'Reset all progress for JEEMAIN?', 'JEE Main reset dialog title');
    await page.locator('[data-testid="reset-confirm"]').click();
    await waitCount(dialog, 0);
    await waitText(page.locator('[data-testid="reset-status"]'), 'Reset complete — all saved chapter progress for JEEMAIN was cleared.');
    store = await readStore(page);
    eq(store.legacy[jeeKey], undefined, 'JEE Main chapter removed after reset');
    deepEq(store.common, before.common, 'JEEMAIN reset leaves common store untouched');
    eq(store.legacy['COMMON::Physics::Units and Measurements'], true, 'JEEMAIN reset leaves legacy COMMON flag untouched');
    deepEq(store.meta.activity, preReset.meta.activity, 'JEEMAIN reset adds no activity');
    eq(store.meta.lastStudied, null, 'JEEMAIN reset clears the JEE Main last-studied marker');
    eq(store.meta.settings.lastExam, 'JEEMAIN', 'reset keeps the selected JEE Main tab');
    await waitFor(async () => !(await reloaded.locator('input[aria-label="Theory completed"]').isChecked()), { label: 'JEE Main theory unchecked after reset' });
    await waitText(page.locator('.tracker-ring__pct'), '0%');
    await page.selectOption('#reset-exam-select', 'KIITEE');
    assert((await textOf(page.locator('.reset-summary'))).includes('KIITEE currently has 0 started and 0 completed of 64 chapters'), 'legacy exams untouched by JEE Main reset');
  });

  await step('paste import rejects invalid JSON and accepts a valid ORBIT backup', async () => {
    const toggle = page.locator('.paste-import__toggle');
    await toggle.click();
    await page.locator('#paste-import-textarea').waitFor({ state: 'visible' });
    const importButton = page.locator('.paste-import__actions button');
    eq(await importButton.isDisabled(), true, 'empty paste cannot be imported');
    await page.locator('#paste-import-textarea').fill('{ not valid json');
    await importButton.click();
    await waitText(page.locator('[data-testid="import-status"]'), 'Invalid backup file — it is not valid JSON.');
    assert((await page.locator('[data-testid="import-status"]').getAttribute('class')).includes('status-banner--error'), 'error banner styling');
    deepEq((await readStore(page)).legacy, { 'COMMON::Physics::Units and Measurements': true }, 'failed import leaves state untouched');

    await page.locator('#paste-import-textarea').fill('{"KIITEE::Physics::Class 11::Kinematics": 42}');
    await importButton.click();
    await waitText(page.locator('[data-testid="import-status"]'), 'expected legacy progress objects or true/false common flags');
    assert((await readStore(page)).legacy['COMMON::Physics::Units and Measurements'] === true, 'still untouched after second invalid import');

    const exportedText = fs.readFileSync(path.join(OUT, 'orbit-export.json'), 'utf8');
    const exported = JSON.parse(exportedText);
    await page.locator('#paste-import-textarea').fill(exportedText);
    await importButton.click();
    await waitText(page.locator('[data-testid="import-status"]'), 'Import complete — pasted JSON');
    const store = await readStore(page);
    deepEq(store.legacy, exported.data.legacy, 'pasted ORBIT backup legacy');
    deepEq(store.common, exported.data.common, 'pasted ORBIT backup common');
    deepEq(store.meta, exported.data.meta, 'pasted ORBIT backup meta');
    await waitText(page.locator('.planet-glass__value'), '0.7%');
    eq(await page.locator('#paste-import-fields').count(), 0, 'paste box closes after successful import');
  });

  await step('preferences and state survive reload after imports', async () => {
    const before = await readStore(page);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#chapter-KIITEE-physics-class-11-02');
    await waitText(page.locator('.planet-glass__value'), '0.7%');
    await waitText(page.locator('.streak-current__value'), '1');
    const after = await readStore(page);
    deepEq(after, before, 'full store identical after reload');
  });

  await step('no console errors, page errors or failed requests during functional flow', async () => {
    deepEq(issues, [], 'browser issues');
  });

  await context.close();
}

// ---------------------------------------------------------------------------
// Suite 3 — 3D scene, static mode, reduced motion, no-WebGL and Save-Data fallbacks
// ---------------------------------------------------------------------------

async function suitePerformanceAndFallbacks(browser) {
  section('Suite 3 — Lazy 3D scene, static mode and fallbacks');

  // Build output checks: the 3D vendor must not be eagerly preloaded.
  await step('production HTML lazy-loads the 3D bundle instead of preloading it', async () => {
    const html = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'), 'utf8');
    assert(!/modulepreload[^>]+three-vendor/.test(html), 'three-vendor must not be modulepreloaded');
    assert(!/modulepreload[^>]+EarthScene/.test(html), 'EarthScene must not be modulepreloaded');
    assert(/modulepreload[^>]+react-vendor/.test(html), 'react-vendor is an eager chunk');
    const assets = fs.readdirSync(path.join(ROOT, 'dist', 'assets'));
    assert(assets.some((file) => /^EarthScene-.*\.js$/.test(file)), 'EarthScene chunk emitted');
    assert(assets.some((file) => /^three-vendor-.*\.js$/.test(file)), 'three-vendor chunk emitted');
    const mainJs = assets.find((file) => /^index-.*\.js$/.test(file));
    const source = fs.readFileSync(path.join(ROOT, 'dist', 'assets', mainJs), 'utf8');
    assert(!/useTexture/.test(source), 'main bundle should not inline 3D code');
    const request = await fetch(BASE + '/assets/' + assets.find((file) => /^EarthScene-.*\.js$/.test(file)));
    eq(request.status, 200, 'EarthScene chunk served');
  });

  await step('auto 3D loads lazily, shows the textured Earth canvas and can be switched to static', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 940 } });
    const page = await context.newPage();
    const issues = watchPage(page);
    const requests = [];
    page.on('request', (request) => requests.push({ url: request.url(), at: Date.now() }));

    const startedAt = Date.now();
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    const early = await page.evaluate(() => ({
      fallback: Boolean(document.querySelector('.fallback-planet')),
      canvas: Boolean(document.querySelector('.earth-canvas')),
      mode: document.querySelector('.planet-hud--aside')?.textContent?.trim(),
    }));
    assert(early.fallback, 'static fallback planet should be visible before 3D is ready');
    assert(!early.canvas, '3D canvas must not be mounted before lazy load');

    await page.waitForSelector('.planet-stage__canvas.is-ready .earth-canvas', { timeout: 50000 });
    await waitFor(async () => (await page.locator('.fallback-planet').count()) === 0, { timeout: 8000, label: 'fallback removed after scene ready' });
    eq(await textOf(page.locator('.planet-hud--aside')), '3D · ADAPTIVE QUALITY', '3D live label');
    const earthRequest = requests.find((r) => /EarthScene-.*\.js$/.test(r.url));
    assert(earthRequest, 'EarthScene chunk requested');
    assert(earthRequest.at - startedAt > 80, 'EarthScene should be requested lazily, not with the initial HTML');
    const textureUrls = [...new Set(requests.map((r) => r.url).filter((url) => url.includes('/textures/')))];
    eq(textureUrls.length, 6, 'six local textures requested by the 3D scene (plus static fallback textures)');
    for (const name of ['earth-day.jpg', 'earth-clouds.png', 'earth-normal.jpg', 'earth-specular.jpg', 'earth-lights.png', 'moon.jpg']) {
      assert(textureUrls.includes(`${BASE}/textures/${name}`), `3D texture requested: ${name}`);
    }
    assert(textureUrls.every((url) => url.startsWith(BASE + '/textures/')), 'textures served locally');
    const canvasInfo = await page.evaluate(() => {
      const host = document.querySelector('.planet-stage__canvas.is-ready');
      const canvas = host?.matches('canvas') ? host : host?.querySelector('canvas') || document.querySelector('.planet-stage__scene canvas');
      if (!canvas) return { missing: true, hostHtml: host?.outerHTML.slice(0, 240) || null };
      const rect = canvas.getBoundingClientRect();
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      return { width: canvas.width, height: canvas.height, maxDpr: window.devicePixelRatio, rectWidth: Math.round(rect.width), hasGl: Boolean(gl) };
    });
    assert(!canvasInfo.missing, `canvas element exists: ${JSON.stringify(canvasInfo)}`);
    assert(canvasInfo.width > 100 && canvasInfo.height > 100, `canvas drawing buffer sized: ${JSON.stringify(canvasInfo)}`);
    assert(canvasInfo.rectWidth > 200, 'canvas visible in planet stage');
    await page.screenshot({ path: path.join(OUT, 'hero-3d-desktop.png') });

    // Switch to static in settings (scrolls the section into view; reveal animations settle).
    const staticOption = page.locator('.graphics-option', { hasText: 'Static illustration' });
    await staticOption.scrollIntoViewIfNeeded();
    await sleep(1300);
    await staticOption.click();
    await waitFor(async () => (await readStore(page)).meta.settings.graphics === 'static', { label: 'graphics static persisted' });
    await waitFor(async () => (await page.locator('.earth-canvas').count()) === 0, { timeout: 8000, label: 'canvas unmounted in static mode' });
    assert((await page.locator('.fallback-planet').count()) === 1, 'fallback planet shown in static mode');
    eq(await textOf(page.locator('.planet-hud--aside')), 'STATIC · MANUAL MODE', 'static label');
    assert((await textOf(page.locator('.settings-panel--display'))).includes('Static illustration'), 'system fact reflects static mode');
    await page.screenshot({ path: path.join(OUT, 'settings-static-mode.png') });

    // Reload in static mode: no 3D request at all.
    const beforeReload = requests.length;
    await page.reload({ waitUntil: 'domcontentloaded' });
    await sleep(2200);
    eq((await readStore(page)).meta.settings.graphics, 'static', 'static preference persists across reload');
    eq(await page.locator('.earth-canvas').count(), 0, 'no 3D canvas after reload in static mode');
    assert((await page.locator('.fallback-planet').count()) === 1, 'fallback planet after reload in static mode');
    eq(await textOf(page.locator('.planet-hud--aside')), 'STATIC · MANUAL MODE', 'static label after reload');
    const reloadRequests = requests.slice(beforeReload);
    assert(!reloadRequests.some((r) => /EarthScene-|three-vendor/.test(r.url)), 'static mode must not load 3D chunks');

    // Back to Auto restores 3D.
    const autoOption = page.locator('.graphics-option', { hasText: 'Auto 3D' });
    await autoOption.scrollIntoViewIfNeeded();
    await sleep(1100);
    await autoOption.click();
    await waitFor(async () => (await readStore(page)).meta.settings.graphics === 'auto', { label: 'graphics auto persisted' });
    // The lazy loader intentionally waits until the hero is visible; bring it back on screen.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForSelector('.planet-stage__canvas.is-ready .earth-canvas', { timeout: 50000 });
    eq(await textOf(page.locator('.planet-hud--aside')), '3D · ADAPTIVE QUALITY', '3D restored after switching back to auto');
    deepEq(issues, [], 'auto 3D browser errors');
    await context.close();
  });

  await step('prefers-reduced-motion renders static fallback and never downloads 3D bundles', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 940 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const issues = watchPage(page);
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await sleep(1600);
    eq(await page.locator('.earth-canvas').count(), 0, 'no WebGL canvas in reduced motion');
    eq(await page.locator('.fallback-planet').count(), 1, 'fallback planet rendered');
    eq(await textOf(page.locator('.planet-hud--aside')), 'STATIC · REDUCED MOTION', 'reduced motion label');
    assert(!requests.some((url) => /EarthScene-|three-vendor|three\.js/.test(url)), 'no 3D chunk requests under reduced motion');
    const staticTextureRequests = requests.filter((url) => url.includes('/textures/'));
    assert(staticTextureRequests.length > 0, 'CSS static illustration textures loaded under reduced motion');
    assert(
      staticTextureRequests.every((url) => /\/(earth-day\.jpg|earth-clouds\.png|earth-lights\.png|moon\.jpg)$/.test(url)),
      `only static illustration textures under reduced motion: ${JSON.stringify(staticTextureRequests)}`,
    );
    assert(!staticTextureRequests.some((url) => /earth-normal|earth-specular/.test(url)), 'no WebGL-only textures under reduced motion');
    const reveal = await page.evaluate(() => {
      const el = document.querySelector('#exams .section-header');
      return { opacity: getComputedStyle(el).opacity, transform: getComputedStyle(el).transform };
    });
    eq(reveal.opacity, '1', 'content visible without scroll animation under reduced motion');
    deepEq(issues, [], 'reduced motion browser errors');
    await context.close();
  });

  await step('no WebGL falls back to the static planet and keeps the app usable', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 940 } });
    await context.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function patched(type, ...rest) {
        if (typeof type === 'string' && /webgl/i.test(type)) return null;
        return original.call(this, type, ...rest);
      };
    });
    const page = await context.newPage();
    const issues = watchPage(page);
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await sleep(1600);
    eq(await page.locator('.earth-canvas').count(), 0, 'no canvas without WebGL');
    eq(await page.locator('.fallback-planet').count(), 1, 'static fallback without WebGL');
    eq(await textOf(page.locator('.planet-hud--aside')), 'STATIC FALLBACK', 'no-WebGL label');
    assert(!requests.some((url) => /EarthScene-|three-vendor/.test(url)), 'no 3D bundle loaded without WebGL');
    assert((await textOf(page.locator('.settings-panel--display'))).includes('Unavailable — static fallback active'), 'system fact reports WebGL unavailable');
    await page.locator('#chapter-KIITEE-physics-class-11-01 input[aria-label="Theory completed"]').check({ force: true });
    await waitFor(async () => (await readStore(page)).legacy[K1]?.theory === true, { label: 'checklist works without WebGL' });
    deepEq(issues, [], 'no-WebGL browser errors');
    await context.close();
  });

  await step('Save-Data mode skips 3D and uses the static fallback', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 940 } });
    await context.addInitScript(() => {
      try {
        Object.defineProperty(navigator, 'connection', { configurable: true, get: () => ({ saveData: true, effectiveType: '4g' }) });
      } catch {
        /* ignore */
      }
    });
    const page = await context.newPage();
    const issues = watchPage(page);
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await sleep(1600);
    eq(await page.locator('.earth-canvas').count(), 0, 'no canvas with Save-Data');
    eq(await page.locator('.fallback-planet').count(), 1, 'static fallback with Save-Data');
    assert(!requests.some((url) => /EarthScene-|three-vendor/.test(url)), 'no 3D bundle loaded with Save-Data');
    deepEq(issues, [], 'Save-Data browser errors');
    await context.close();
  });
}

// ---------------------------------------------------------------------------
// Suite 4 — Navigation, responsiveness and offline shell
// ---------------------------------------------------------------------------

async function suiteResponsiveAndOffline(browser) {
  section('Suite 4 — Navigation, mobile/tablet responsiveness and offline shell');

  await step('desktop nav links scroll to each section and track the active section', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 940 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const issues = watchPage(page);
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.chapter-card');
    for (const [id, label] of [
      ['exams', 'Exams'],
      ['tracker', 'Chapter Tracker'],
      ['common', 'Common Chapters'],
      ['progress', 'Progress'],
      ['settings', 'Settings'],
      ['overview', 'Overview'],
    ]) {
      await page.locator('.site-nav__links a', { hasText: label }).click();
      await waitFor(
        async () => {
          const top = await page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top);
          return top > -90 && top < 140;
        },
        { label: `scrolled to #${id}` },
      );
      await waitFor(async () => normalize(await page.locator('.site-nav__link.is-active').innerText()) === label, {
        label: `active nav for ${id}`,
      });
      eq(normalize(await page.locator('.site-nav__link.is-active').innerText()), label, `active nav for ${id}`);
      eq(await page.locator('.site-nav__link.is-active').getAttribute('aria-current'), 'location', `aria-current for ${id}`);
    }
    eq(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, 'desktop has no horizontal overflow');
    deepEq(issues, [], 'desktop nav browser errors');
    await context.close();
  });

  await step('mobile 390px layout has no overflow, usable menu and reachable tracker controls', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await seedLegacy(context, SEED);
    const page = await context.newPage();
    const issues = watchPage(page);
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.chapter-card');

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
    }));
    assert(overflow.scrollWidth <= overflow.clientWidth, `mobile horizontal overflow: ${JSON.stringify(overflow)}`);

    eq(await page.locator('.site-nav__links').isVisible(), false, 'desktop links hidden on mobile');
    eq(await page.locator('.site-nav__toggle').isVisible(), true, 'menu toggle visible on mobile');
    await page.locator('.site-nav__toggle').click();
    const panel = page.locator('#mobile-nav-panel');
    await panel.waitFor({ state: 'visible' });
    const mobileLinks = (await panel.locator('.mobile-nav__link').allInnerTexts()).map((text) =>
      normalize(text)
        .replace(/^\d+\s*/, '')
        .replace(/[^A-Za-z ].*$/s, '')
        .trim(),
    );
    deepEq(mobileLinks, ['Overview', 'Exams', 'Chapter Tracker', 'Common Chapters', 'Progress', 'Settings'], 'mobile nav labels');
    eq(await page.locator('.site-nav__toggle').getAttribute('aria-expanded'), 'true', 'menu expanded state');

    await page.keyboard.press('Escape');
    await waitCount(panel, 0);
    eq(await page.locator('.site-nav__toggle').getAttribute('aria-expanded'), 'false', 'menu closed via Escape');

    await page.locator('.site-nav__toggle').click();
    await panel.waitFor({ state: 'visible' });
    await panel.locator('.mobile-nav__link', { hasText: 'Chapter Tracker' }).click();
    await waitCount(panel, 0);
    await waitFor(
      async () => {
        const top = await page.locator('#tracker').evaluate((el) => el.getBoundingClientRect().top);
        return top > -90 && top < 140;
      },
      { label: 'mobile menu scroll to tracker' },
    );

    // Tracker controls and checklist must fit inside the viewport.
    const widths = await page.evaluate(() => {
      const viewport = window.innerWidth;
      const selectors = ['#tracker-search', '#tracker-class', '#tracker-subject', '#tracker-status', '#tracker-sort', '#chapter-KIITEE-physics-class-11-01', '#chapter-KIITEE-physics-class-11-01 .pyq-input'];
      return selectors.map((selector) => {
        const el = document.querySelector(selector);
        if (!el) return { selector, missing: true };
        const rect = el.getBoundingClientRect();
        return { selector, left: Math.round(rect.left), right: Math.round(rect.right), viewport };
      });
    });
    for (const box of widths) {
      assert(!box.missing, `${box.selector} exists`);
      assert(box.left >= -1 && box.right <= box.viewport + 1, `${box.selector} fits viewport: ${JSON.stringify(box)}`);
    }

    // Editing controls work with touch-sized targets.
    const k2 = page.locator('#chapter-KIITEE-physics-class-11-02');
    await setCheck(k2, 'Revision completed', true);
    await waitFor(async () => (await readStore(page)).legacy[K2]?.revision === true, { label: 'mobile edit saved' });
    const checkboxBox = await k2.locator('label.check-control:has(input[aria-label="Revision completed"]) .checkbox-ui').boundingBox();
    assert(checkboxBox && checkboxBox.width >= 18 && checkboxBox.height >= 18, `checkbox target size: ${JSON.stringify(checkboxBox)}`);

    // Scroll through the whole page on mobile and re-check overflow.
    await page.evaluate(async () => {
      const stepHeight = window.innerHeight * 0.8;
      for (let y = 0; y < document.documentElement.scrollHeight; y += stepHeight) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 30));
      }
      window.scrollTo(0, 0);
    });
    const overflowAfter = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert(overflowAfter <= 0, `mobile overflow after scrolling: ${overflowAfter}px`);
    deepEq(issues, [], 'mobile browser errors');
    await context.close();
  });

  await step('tablet 820px and small phone 360px layouts stay within the viewport', async () => {
    for (const viewport of [{ width: 820, height: 1180 }, { width: 360, height: 780 }]) {
      const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
      await seedLegacy(context, SEED);
      const page = await context.newPage();
      const issues = watchPage(page);
      await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.chapter-card');
      await page.evaluate(async () => {
        const stepHeight = window.innerHeight * 0.85;
        for (let y = 0; y < document.documentElement.scrollHeight; y += stepHeight) {
          window.scrollTo(0, y);
          await new Promise((resolve) => setTimeout(resolve, 25));
        }
        window.scrollTo(0, 0);
      });
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        columns: getComputedStyle(document.querySelector('.exam-grid')).gridTemplateColumns.split(' ').length,
      }));
      assert(metrics.scrollWidth <= metrics.clientWidth, `overflow at ${viewport.width}px: ${JSON.stringify(metrics)}`);
      eq(metrics.columns, viewport.width >= 700 ? 2 : 1, `exam grid columns at ${viewport.width}px`);
      deepEq(issues, [], `browser errors at ${viewport.width}px`);
      await context.close();
    }
  });

  await step('service worker registers and the built app reloads offline', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 940 }, reducedMotion: 'reduce' });
    await seedLegacy(context, SEED);
    const page = await context.newPage();
    const issues = watchPage(page, { ignoreRequestFailed: true });
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.chapter-card');
    const swState = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return { supported: false };
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(() => resolve(null), 8000)),
      ]);
      return { supported: true, active: Boolean(registration?.active), scriptURL: registration?.active?.scriptURL || '' };
    });
    assert(swState.supported && swState.active, `service worker active: ${JSON.stringify(swState)}`);
    assert(swState.scriptURL.endsWith('/sw.js'), `service worker script: ${swState.scriptURL}`);

    // Second load is controlled by the service worker and fills the runtime asset cache.
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.chapter-card');
    const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
    assert(controlled, 'page is controlled by the service worker after reload');
    const cached = await page.evaluate(async () => {
      const keys = await caches.keys();
      const cache = await caches.open(keys[0]);
      const entries = await cache.keys();
      return { cacheNames: keys, urls: entries.map((request) => new URL(request.url).pathname) };
    });
    assert(cached.urls.includes('/index.html'), `index cached: ${JSON.stringify(cached)}`);
    assert(cached.urls.some((url) => /^\/assets\/index-.*\.js$/.test(url)), 'main bundle cached');
    assert(cached.urls.some((url) => /^\/assets\/index-.*\.css$/.test(url)), 'stylesheet cached');
    assert(cached.urls.some((url) => url.endsWith('.woff2')), 'local fonts cached');

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title', { timeout: 12000 });
    eq(await textOf(page.locator('#hero-title')), 'YOUR NEXT MISSION STARTS HERE.', 'offline hero heading');
    await page.waitForSelector('.tracker-panel .chapter-card');
    eq(await page.locator('.tracker-panel .chapter-card').count(), 64, 'offline tracker cards');
    await waitText(page.locator('.planet-glass__value'), '0.4%', 8000);
    const styled = await page.evaluate(() => ({
      navPosition: getComputedStyle(document.querySelector('.site-nav')).position,
      titleFont: getComputedStyle(document.querySelector('#hero-title')).fontFamily,
    }));
    eq(styled.navPosition, 'fixed', 'offline stylesheet applied');
    assert(styled.titleFont.includes('Space Grotesk Variable'), 'offline font family applied');
    // Offline editing still persists to localStorage.
    const k2 = page.locator('#chapter-KIITEE-physics-class-11-02');
    await setCheck(k2, 'Revision completed', true);
    await waitFor(async () => (await readStore(page)).legacy[K2]?.revision === true, { label: 'offline edit saved' });
    await context.setOffline(false);
    const offlineConsoleErrors = issues.filter((issue) => issue.startsWith('pageerror') || issue.startsWith('console.error'));
    deepEq(offlineConsoleErrors, [], 'offline page/console errors');
    await context.close();
  });
}

// ---------------------------------------------------------------------------
// Screenshots for visual review
// ---------------------------------------------------------------------------

function buildShowcaseLegacy() {
  const store = {};
  for (const [exam, subjects] of Object.entries(LEGACY_REF.exams)) {
    for (const [subject, classes] of Object.entries(subjects)) {
      for (const [cls, titles] of Object.entries(classes)) {
        titles.split('|').forEach((title, i) => {
          const key = `${exam}::${subject}::${cls}::${title}`;
          const theory = i < 2 || (i + exam.length) % 4 !== 0;
          const revision = theory && i % 3 === 0;
          const pyqDone = revision && i % 2 === 0;
          const pyq = pyqDone ? ((i % 5) + 1) * 4 : theory && i % 4 === 1 ? ((i % 3) + 1) * 3 : 0;
          if (theory || revision || pyq > 0 || pyqDone) store[key] = { theory, pyq, pyqDone, revision };
        });
      }
    }
  }
  let commonCount = 0;
  for (const [subject, titles] of Object.entries(LEGACY_REF.common)) {
    for (const title of titles.split('|')) {
      commonCount += 1;
      if (commonCount % 4 !== 0) store[`COMMON::${subject}::${title}`] = true;
    }
  }
  return store;
}

async function captureScreenshots(browser) {
  section('Screenshots for visual review');
  const shotsDir = path.join(OUT, 'shots');
  fs.mkdirSync(shotsDir, { recursive: true });
  const showcase = buildShowcaseLegacy();

  const shoot = async (page, name) => {
    await sleep(1650);
    await page.screenshot({ path: path.join(shotsDir, `${name}.png`) });
  };
  const jump = async (page, selectorOrId) => {
    await page.evaluate((target) => {
      const el = target.startsWith('#') || target.startsWith('.') ? document.querySelector(target) : document.getElementById(target);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 78, behavior: 'instant' });
    }, selectorOrId);
  };

  // Desktop
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 940 }, deviceScaleFactor: 1 });
    await seedLegacy(context, showcase);
    const page = await context.newPage();
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.chapter-card');
    await page.waitForSelector('.planet-stage__canvas.is-ready .earth-canvas', { timeout: 50000 }).catch(() => {});
    await sleep(1600);
    await shoot(page, 'desktop-01-hero');
    await page.locator('.hero__actions .btn--ghost').click();
    await sleep(1300);
    await shoot(page, 'desktop-02-exams');
    await jump(page, '.brief');
    await shoot(page, 'desktop-03-brief');
    await jump(page, '#tracker');
    await shoot(page, 'desktop-04-tracker');
    await jump(page, '.tracker-panel .tracker-controls');
    await shoot(page, 'desktop-05-tracker-list');
    await jump(page, '#common');
    await shoot(page, 'desktop-06-common');
    await jump(page, '.common-stream[data-stream="PCM"] .common-controls');
    await shoot(page, 'desktop-07-common-topics');
    await jump(page, '#foundation');
    await shoot(page, 'desktop-08-foundation');
    await jump(page, '#progress');
    await shoot(page, 'desktop-09-progress');
    await jump(page, '.analytics-grid--top');
    await shoot(page, 'desktop-10-progress-grid');
    await jump(page, '.incomplete-panel');
    await shoot(page, 'desktop-11-incomplete');
    await jump(page, '#settings');
    await shoot(page, 'desktop-12-settings');
    await jump(page, '.settings-panel--display');
    await shoot(page, 'desktop-13-settings-display');
    await context.close();
  }

  // Mobile
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await seedLegacy(context, showcase);
    const page = await context.newPage();
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.chapter-card');
    await page.waitForSelector('.planet-stage__canvas.is-ready .earth-canvas', { timeout: 50000 }).catch(() => {});
    await sleep(1800);
    await shoot(page, 'mobile-01-hero');
    await page.locator('.site-nav__toggle').click();
    await sleep(600);
    await page.screenshot({ path: path.join(shotsDir, 'mobile-02-nav.png') });
    await page.keyboard.press('Escape');
    await sleep(400);
    await jump(page, '.brief');
    await page.waitForTimeout(700);
    await shoot(page, 'mobile-03-brief');
    await jump(page, '#exams');
    await shoot(page, 'mobile-04-exams');
    await jump(page, '#tracker');
    await shoot(page, 'mobile-05-tracker');
    await jump(page, '#chapter-KIITEE-physics-class-11-03');
    await shoot(page, 'mobile-06-chapter-card');
    await jump(page, '#common');
    await shoot(page, 'mobile-07-common');
    await jump(page, '#topic-p12-01');
    await shoot(page, 'mobile-08-common-topic');
    await jump(page, '#progress');
    await shoot(page, 'mobile-09-progress');
    await jump(page, '#settings');
    await shoot(page, 'mobile-10-settings');
    await context.close();
  }
  console.log(`  Screenshots saved to ${shotsDir}`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const server = await ensureServer();
const browser = await chromium.launch({
  executablePath: findBrowser(),
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

try {
  console.log(`ORBIT E2E — ${BASE}`);
  await suiteContent(browser);
  await suiteFunctional(browser);
  await suitePerformanceAndFallbacks(browser);
  await suiteResponsiveAndOffline(browser);
  if (process.env.ORBIT_E2E_SKIP_SHOTS !== '1') {
    await captureScreenshots(browser);
  }
} finally {
  await browser.close();
  if (server) server.kill();
}

console.log(`\n${passed} checks passed, ${failures.length} failed.`);
if (failures.length > 0) {
  console.log('\nFailures:');
  for (const failure of failures) console.log(` - ${failure.name}: ${String(failure.error?.message || failure.error).split('\n')[0]}`);
  process.exitCode = 1;
}
