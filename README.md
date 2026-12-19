# ORBIT — Engineering Entrance Chapter Tracker 2027

A cinematic, local-first study command centre for seven engineering entrance exams: **KIITEE, LPUNEST, GECET, AEEE, CUCET, MET and JEE Main**.

Every chapter, checklist value and preference stays in this browser's `localStorage`. There are no accounts, servers, analytics or uploads.

## Run it

Requires Node.js 20+ and npm.

```powershell
npm install
npm run dev        # http://127.0.0.1:5173
```

Production build and preview:

```powershell
npm run build      # tsc --noEmit && vite build
npm run preview    # http://127.0.0.1:4173
```

## Verify it

```powershell
npm run test       # Vitest unit tests (data, stats, storage/import/migration)
npm run test:e2e   # Real-browser E2E against the production build
```

`npm run build` must be run before `npm run test:e2e`. The E2E suite uses an installed Chrome or Edge through `playwright-core` (no browser download); set `CHROME_PATH` if it is in a non-standard location. It starts its own preview server when one is not already running at `http://127.0.0.1:4173`, and writes review screenshots to `%TEMP%\opencode\orbit-e2e\shots` (override with `ORBIT_E2E_OUT`).

## What is preserved

- **445 chapter rows** across seven independent exam tracks. The six original exams keep their exact **378** rows, classes, subjects and titles (KIITEE 64, LPUNEST 61, GECET 68, AEEE 57, CUCET 70, MET 58). **JEE Main** adds **67** rows from the NTA **JEE (Main) 2027 Paper 1 (B.E./B.Tech.)** syllabus — Physics 21, Chemistry 23, Mathematics 23 — with no English or aptitude paper (those belong to Paper 2A B.Arch., which is outside this tracker).
- **Legacy key `engEntranceTracker2027`** with the original flat schema:
  - `EXAM::Subject::Class::Title` → `{ theory, pyq, pyqDone, revision }`
  - `COMMON::Subject::Title` → boolean
  - JEE Main uses the same flat row shape (`JEEMAIN::Physics::Class 11::Units and Measurements`, …) in the same key, but every exam is tracked, filtered, imported and reset independently.
- **Legacy common-core flags** are seeded into the new detailed checklist (`orbitCommonCore2027`) on first load without rewriting the legacy key. Linked flags sync back only when every topic in a legacy group is complete, and foundation topics never touch legacy chapter progress.
- **Legacy flat backups** and full ORBIT backups (`orbit-progress-YYYY-MM-DD.json`) can both be imported from Settings. Imports are validated; invalid files are rejected with a visible error.
- **Progress definitions:** a chapter is complete when both Theory and Revision are checked. PYQ completion counts chapters marked “PYQ practice completed”. PYQ questions are the sum of the entered counts. No progress is estimated or invented.

## Common Core evidence

The 66 PCM common-core topics plus 12 separate English/verbal/aptitude foundation topics are an **initial cross-exam study-priority list, not an official universal syllabus**.

- KIITEE, LPUNEST, CUCET and JEE Main are checked against official **2027** syllabus documents. The JEE Main evidence comes from NTA’s [Syllabus for JEE (Main) 2027 — Paper 1 (B.E./B.Tech.)](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/20261024683680768.pdf) (landing page: [jeemain.nta.nic.in/document/syllabus-2027](https://jeemain.nta.nic.in/document/syllabus-2027/)).
- GECET, AEEE and MET are checked against the latest official **2026** editions and marked provisional because topic-wise 2027 syllabi were not published when checked (19 Dec 2026).
- Because three checks are provisional, no topic claims “Confirmed in all seven official syllabuses” (currently 0 topics). Every topic exposes a per-exam evidence drawer with its source link, edition and exact rule used for its label.
- Under the JEE Main Paper 1 syllabus, 65 of the 66 PCM topics fall under “Included in most exams” and only **Linear Programming** falls under “Included in selected exams” (listed only by CUCET). All 12 English/verbal/aptitude foundation topics are honestly marked as not listed in Paper 1, with the Paper 2A (B.Arch.) rationale in their JEE Main evidence rows.

## Performance and fallbacks

- The Three.js Earth scene is a separate lazy chunk loaded only after first paint when the stage is visible and the device can use it.
- Quality tiers adapt resolution, star count and sphere detail for desktop, tablet and mobile; the render loop pauses off-screen and when the tab is hidden.
- A static textured CSS/SVG planet is shown while 3D streams in, and instead of 3D for reduced motion, Save-Data, unavailable WebGL, or the **Static illustration** graphics setting.
- A service worker caches the offline app shell and built assets so the tracker still loads and saves locally without a network connection.

## Stack

React 19, TypeScript, Vite 7, Three.js with `@react-three/fiber`, GSAP + ScrollTrigger, Framer Motion, locally bundled Space Grotesk / Inter / JetBrains Mono variable fonts, Vitest and `playwright-core`.
