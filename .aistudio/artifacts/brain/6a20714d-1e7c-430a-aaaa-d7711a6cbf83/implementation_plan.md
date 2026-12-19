# Rebrand to Syllabus Checklist

Update the application's visible identity from **ORBIT** to **Syllabus Checklist** across the interface, browser tab metadata, and exported backup files, while preserving existing saved user progress and refining header spacing so the longer brand name fits comfortably on one line across desktop and mobile screens.

## User Review & Critical Decisions

> [!IMPORTANT]
> All core naming decisions from Phase 1 are locked in below. Approving this plan will apply these updates without resetting or migrating away from your saved browser progress.

- **Confirmed Decision 1 — Rename Scope**: Update the name everywhere visible to users in the app, the browser tab title and share metadata, the app manifest metadata, and user-facing backup export/import messages.
- **Confirmed Decision 2 — Capitalization**: Use title case (**Syllabus Checklist**) consistently across the header, footer, browser tab, and backup metadata.
- **Confirmed Decision 3 — Saved Data & Backups**: Keep the existing browser storage key (`orbit_engineering_tracker_v1`) unchanged so no saved chapter progress, PYQ counts, study dates, or preferences are lost. Update newly exported backup filenames to `syllabus-checklist-backup-YYYY-MM-DD.json`, set the backup metadata tag to `Syllabus Checklist`, and keep backup imports compatible with older `ORBIT` JSON files.
- **Preserved Visual Atmosphere**: Keep the existing 3D space scene, realistic orbital backdrop, exam indices (`Orbital 01`–`Orbital 06`), and internal technical styling untouched so the cinematic design and layout stability remain intact.

## 1. Overview & Core Concept

- **What It Does**: Replaces the **ORBIT** brand name with **Syllabus Checklist** across every user-facing surface of the Engineering Entrance Preparation Tracker 2027 (KIITEE, LPUNEST, GECET, AEEE, CUCET, and MET).
- **Target Audience / Persona**: Engineering entrance aspirants returning to an active tracker who expect a seamless name update without losing checked chapters, PYQ counts, or revision history.
- **Key Value**: Gives the product a clearer, more direct name while preserving 100% of existing progress, backups, and visual polish.

## 2. User Experience & Visual Design

- **Key User Flows**:
  - **Header Navigation**: Users see **Syllabus Checklist** as a crisp single-line wordmark on the left, the six section links in the center (`Overview`, `Exams`, `Chapter Tracker`, `Common Chapters`, `Progress`, `Settings`), and the `Open Tracker` button on the right. On narrower screens, the wordmark and menu button sit on one clean row without wrapping or clipping.
  - **Browser Tab & Link Previews**: The tab title and Open Graph title display `Syllabus Checklist — Engineering Entrance Preparation Tracker 2027`.
  - **Footer**: Displays **Syllabus Checklist · Engineering Entrance Preparation Tracker 2027** alongside quick links to all six entrance exams.
  - **Backup Export & Import**: Downloading a backup produces `syllabus-checklist-backup-YYYY-MM-DD.json` with a confirmation message showing the new filename. Importing either older `ORBIT` backups or new `Syllabus Checklist` backups succeeds seamlessly; invalid JSON files show a clear message referencing the `Syllabus Checklist` backup structure.
- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Deep-space editorial clarity over the existing 3D orbital canvas—unchanged dark obsidian canvas (`#04060d`), slate glass panels with hairline borders, and restrained sky-blue (`sky-300`) interactive accents.
  - *Typography & Hierarchy*: Keeps the existing `Sora` display face, `Inter` body text, and `JetBrains Mono` tabular numerals. Because **Syllabus Checklist** is noticeably wider than **ORBIT** (18 characters vs. 5), the header and footer wordmarks tighten letter-spacing from wide uppercase tracking (`0.22em`) to refined title-case tracking (`0.02em–0.04em`) and moderate display sizing so the header retains generous breathing room.
  - *Single-Line Header Balance*: Preserves the strict three-zone single-line top bar contract (`whitespace-nowrap shrink-0` on the wordmark, nav links, and primary action) and tunes nav link spacing at laptop breakpoints (`lg` to `xl`) so zero links wrap or overflow horizontally.
- **Interactive Feedback & Motion**: Existing hover underlines, focus-visible rings, section transitions, and confirmation toasts remain unchanged.

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Keep the Existing `localStorage` Key**
  - *Chosen Approach*: Retain `orbit_engineering_tracker_v1` as the internal storage key while renaming visible app labels and exported filenames.
  - *Why*: Guarantees zero data loss for returning users and eliminates migration failure modes or stale duplicate keys.
  - *Alternatives Considered*: Renaming the storage key with a one-time migration copy was skipped because the user explicitly asked to keep the saved progress key and update backup filenames.
- **Decision 2 — Backward-Compatible Backup Validation**
  - *Chosen Approach*: Stamp new JSON exports with `"app": "Syllabus Checklist"`, while continuing to validate imported backups by their data structure rather than requiring a specific `"app"` string.
  - *Why*: Previously downloaded `orbit-backup-*.json` files remain 100% restorable alongside newly exported `syllabus-checklist-backup-*.json` files.
- **Decision 3 — Tighten Wordmark Tracking Instead of Shrinking Navigation**
  - *Chosen Approach*: Adjust letter-spacing and optical size on the **Syllabus Checklist** wordmark and slightly tighten intermediate breakpoint gaps between nav links.
  - *Why*: Preserves readable typography across desktop (`1440px`), laptop (`1024px–1280px`), and mobile (`390px`) viewports without hiding links behind a menu prematurely on desktop.

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Component & Data Flow Diagram**:

```text
┌──────────────────────────────────────────────────────────────────┐
│                 Document Head & App Metadata                     │
│  Browser tab title · Open Graph title · App manifest name        │
└──────────────────────────────┬───────────────────────────────────┘
                               │
┌──────────────────────────────▼───────────────────────────────────┐
│                Shared Application Shell & State                  │
│  Reads/writes browser localStorage (key unchanged for safety)    │
│  ┌───────────────────────┬────────────────────────────────────┐  │
│  │  Floating Header Bar  │  Footer Brand & Exam Quick Links   │  │
│  │  "Syllabus Checklist" │  "Syllabus Checklist · Tracker"    │  │
│  └───────────────────────┴────────────────────────────────────┘  │
│                              │                                   │
│  ┌───────────────────────────▼────────────────────────────────┐  │
│  │             Active View (Overview / Tracker / ...)         │  │
│  │  ┌──────────────────────────────────────────────────────┐  │  │
│  │  │                 Settings & Backups                   │  │  │
│  │  │  Export -> syllabus-checklist-backup-YYYY-MM-DD.json │  │  │
│  │  │  Import <- Accepts both legacy & renamed JSON shape  │  │  │
│  │  └──────────────────────────────────────────────────────┘  │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

- **Data Model & State**: No schema changes to exams, chapters, PYQ counts, completion states, study streaks, or preferences. Only the optional `app` metadata string inside newly exported JSON snapshots changes to `'Syllabus Checklist'`.
- **Interactive Verification Plan**:
  - Run automated unit tests for syllabus integrity, analytics, streaks, and JSON export/import round-tripping (including verifying legacy backup compatibility).
  - Run production build and type checks.
  - Inspect the live app on desktop (`1440×900`), compact laptop (`1024×768` / `1280×720`), and mobile (`390×844`) viewports to confirm **Syllabus Checklist** renders cleanly on a single line with zero wrapping, clipping, or overflow, that the browser tab title matches, that existing `localStorage` data loads untouched, and that backup export/import messaging reflects the new name.
