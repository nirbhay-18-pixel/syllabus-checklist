import { useCallback, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { AnimatedNumber } from './AnimatedNumber';
import { Modal } from './Modal';
import { SectionHeader } from './SectionHeader';
import {
  Check,
  ChevronDown,
  Download,
  Info,
  RotateCcw,
  Shield,
  Trash,
  Upload,
} from './Icons';
import { EXAM_CODES, examByCode } from '../lib/data';
import { getExamStats } from '../lib/stats';
import {
  STORAGE_KEYS,
  backupFilename,
  buildBackup,
  countStateProgress,
  parseBackupFile,
} from '../lib/storage';
import type { ExamCode, LegacyStore, OrbitState } from '../lib/types';

interface SettingsSectionProps {
  state: OrbitState;
  storageOk: boolean;
  reducedMotion: boolean;
  webglOk: boolean;
  onImportState: (state: OrbitState) => void;
  onResetExam: (exam: ExamCode) => void;
  onSetGraphics: (graphics: 'auto' | 'static') => void;
}

interface ImportStatus {
  kind: 'success' | 'error';
  title?: string;
  message: string;
}

export function SettingsSection({
  state,
  storageOk,
  reducedMotion,
  webglOk,
  onImportState,
  onResetExam,
  onSetGraphics,
}: SettingsSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importStatus, setImportStatus] = useState<ImportStatus | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [resetTarget, setResetTarget] = useState<ExamCode>(state.meta.settings.lastExam);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetStatus, setResetStatus] = useState<string | null>(null);

  const summary = useMemo(() => countStateProgress(state), [state]);
  const graphics = state.meta.settings.graphics;
  const resetStats = useMemo(() => getExamStats(resetTarget, state.legacy), [resetTarget, state.legacy]);
  const resetExam = examByCode[resetTarget];

  const closeReset = useCallback(() => setResetOpen(false), []);

  const effectiveScene = useMemo(() => {
    if (graphics === 'static') return { mode: 'Static illustration', reason: 'Static mode selected in Settings.' };
    if (reducedMotion) return { mode: 'Static illustration', reason: 'Reduced motion is enabled in your system settings.' };
    if (!webglOk) return { mode: 'Static illustration', reason: 'WebGL is unavailable in this browser.' };
    return { mode: 'Adaptive 3D scene', reason: 'Lazy-loaded after first paint; pauses off-screen and adapts quality automatically.' };
  }, [graphics, reducedMotion, webglOk]);

  const handleExport = () => {
    try {
      const backup = buildBackup(state);
      const json = JSON.stringify(backup, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const filename = backupFilename();
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setExportStatus(
        `Exported ${filename} — ${summary.completed}/${summary.chapters} chapters complete, ${summary.commonCompleted}/${summary.commonTotal} common topics complete.`,
      );
    } catch {
      setExportStatus(null);
      setImportStatus({ kind: 'error', message: 'Export failed in this browser. Try “Or paste backup JSON” after copying your data another way.' });
    }
  };

  const applyImportText = (text: string, sourceLabel?: string) => {
    const result = parseBackupFile(text, Date.now(), state.meta.settings);
    if (!result.ok) {
      setImportStatus({ kind: 'error', title: 'Import failed', message: result.error });
      return;
    }
    onImportState(result.state);
    setResetTarget(result.state.meta.settings.lastExam);
    setResetStatus(null);
    setImportStatus({
      kind: 'success',
      title: sourceLabel ? `Import complete — ${sourceLabel}` : 'Import complete',
      message: result.summary,
    });
    setPasteOpen(false);
    setPasteText('');
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 8_000_000) {
      setImportStatus({ kind: 'error', title: 'Import failed', message: 'This file is too large to be an ORBIT or legacy backup.' });
      return;
    }
    try {
      const text = await file.text();
      applyImportText(text, file.name);
    } catch {
      setImportStatus({ kind: 'error', title: 'Import failed', message: 'The file could not be read. Check that it is a valid JSON backup.' });
    }
  };

  const confirmReset = () => {
    onResetExam(resetTarget);
    setResetOpen(false);
    setResetStatus(
      `Reset complete — all saved chapter progress for ${resetTarget} was cleared. Other exams and the Common Core checklist are untouched.`,
    );
  };

  return (
    <section id="settings" className="section settings" aria-labelledby="settings-title">
      <div className="container">
        <SectionHeader
          id="settings-title"
          eyebrow="05 · SETTINGS & DATA SAFETY"
          title={
            <>
              Command &amp; <span className="text-silver">data safety.</span>
            </>
          }
          lead="Your progress stays in this browser — no account, no cloud, no analytics. Export a backup regularly, restore an old tracker file, or reset a single exam without touching the others."
        />

        <div className="settings-grid">
          {/* Backup & restore */}
          <article className="settings-panel settings-panel--backup glass" data-reveal aria-labelledby="backup-title">
            <header className="brief-panel__head">
              <div>
                <p className="panel-kicker">BACKUP &amp; RESTORE</p>
                <h3 id="backup-title" className="panel-title">
                  Take your progress with you
                </h3>
              </div>
              <span className="panel-icon" aria-hidden="true">
                <Download width={19} height={19} />
              </span>
            </header>

            <p className="settings-panel__lead">
              Export a complete ORBIT backup — chapter progress in the preserved legacy schema, the detailed common
              checklist, streak history and preferences. To restore, import an ORBIT backup or your old flat{' '}
              <code>engineering-entrance-progress.json</code> file; legacy{' '}
              <code>COMMON::</code> flags are carried into the new checklist automatically.
            </p>

            <div className="backup-actions">
              <button type="button" className="btn btn--primary" onClick={handleExport} data-testid="export-button">
                <Download width={17} height={17} />
                Export ORBIT backup
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => fileInputRef.current?.click()}
                data-testid="import-button"
              >
                <Upload width={17} height={17} />
                Import JSON backup
              </button>
              <input
                ref={fileInputRef}
                id="orbit-import-file"
                className="visually-hidden-input"
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                tabIndex={-1}
              />
            </div>

            <div className="backup-format">
              <span className="backup-format__label">BACKUP SUMMARY</span>
              <div className="backup-format__stats">
                <span>
                  <strong>{summary.completed}</strong> / {summary.chapters} chapters complete
                </span>
                <span>
                  <strong>{summary.theory}</strong> theory ticks
                </span>
                <span>
                  <strong>{summary.pyqQuestions}</strong> PYQ questions
                </span>
                <span>
                  <strong>{summary.commonCompleted}</strong> / {summary.commonTotal} common topics
                </span>
              </div>
            </div>

            <div className="paste-import">
              <button
                type="button"
                className="text-btn paste-import__toggle"
                aria-expanded={pasteOpen}
                aria-controls="paste-import-fields"
                onClick={() => setPasteOpen((open) => !open)}
              >
                {pasteOpen ? 'Hide paste box' : 'Or paste backup JSON instead'}
                <ChevronDown width={15} height={15} className={pasteOpen ? 'is-open' : ''} />
              </button>
              {pasteOpen ? (
                <div id="paste-import-fields" className="paste-import__fields">
                  <label htmlFor="paste-import-textarea" className="sr-only">
                    Paste backup JSON
                  </label>
                  <textarea
                    id="paste-import-textarea"
                    rows={5}
                    spellCheck={false}
                    placeholder='Paste ORBIT or legacy backup JSON here — e.g. { "KIITEE::Physics::Class 11::Kinematics": { "theory": true, ... } }'
                    value={pasteText}
                    onChange={(event) => setPasteText(event.target.value)}
                  />
                  <div className="paste-import__actions">
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      disabled={pasteText.trim().length === 0}
                      onClick={() => applyImportText(pasteText, 'pasted JSON')}
                    >
                      Import pasted JSON
                    </button>
                    <span>Importing replaces the current checklists and metadata on this device.</span>
                  </div>
                </div>
              ) : null}
            </div>

            {exportStatus ? (
              <p className="status-banner status-banner--success" role="status" data-testid="export-status">
                <Check width={15} height={15} />
                <span>{exportStatus}</span>
              </p>
            ) : null}

            {importStatus ? (
              <div
                className={`status-banner ${importStatus.kind === 'success' ? 'status-banner--success' : 'status-banner--error'}`}
                role={importStatus.kind === 'success' ? 'status' : 'alert'}
                data-testid="import-status"
              >
                {importStatus.kind === 'success' ? <Check width={16} height={16} /> : <Info width={16} height={16} />}
                <div>
                  {importStatus.title ? <strong>{importStatus.title}</strong> : null}
                  <span>{importStatus.message}</span>
                </div>
              </div>
            ) : null}
          </article>

          {/* Display & performance */}
          <article className="settings-panel settings-panel--display glass" data-reveal aria-labelledby="display-title">
            <header className="brief-panel__head">
              <div>
                <p className="panel-kicker">DISPLAY &amp; PERFORMANCE</p>
                <h3 id="display-title" className="panel-title">
                  Graphics mode
                </h3>
              </div>
              <span className="panel-icon panel-icon--violet" aria-hidden="true">
                <Shield width={19} height={19} />
              </span>
            </header>

            <div className="graphics-options" role="radiogroup" aria-label="Hero graphics mode">
              <button
                type="button"
                role="radio"
                aria-checked={graphics === 'auto'}
                className={`graphics-option ${graphics === 'auto' ? 'is-selected' : ''}`}
                onClick={() => onSetGraphics('auto')}
              >
                <span className="graphics-option__radio" aria-hidden="true" />
                <span className="graphics-option__body">
                  <strong>Auto 3D</strong>
                  <span>Lazy-loaded Earth scene with adaptive resolution, fewer mobile particles, off-screen pause and a static fallback whenever 3D cannot run well.</span>
                </span>
                <span className="graphics-option__tag">RECOMMENDED</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={graphics === 'static'}
                className={`graphics-option ${graphics === 'static' ? 'is-selected' : ''}`}
                onClick={() => onSetGraphics('static')}
              >
                <span className="graphics-option__radio" aria-hidden="true" />
                <span className="graphics-option__body">
                  <strong>Static illustration</strong>
                  <span>Textured CSS/SVG Earth with orbital rings. No WebGL, no animation loop — fastest and lightest.</span>
                </span>
              </button>
            </div>

            <dl className="system-facts">
              <div>
                <dt>Current hero scene</dt>
                <dd>
                  <strong>{effectiveScene.mode}</strong>
                  <span>{effectiveScene.reason}</span>
                </dd>
              </div>
              <div>
                <dt>WebGL</dt>
                <dd>
                  <span className={`fact-pill ${webglOk ? 'fact-pill--ok' : 'fact-pill--warn'}`}>
                    {webglOk ? 'Available' : 'Unavailable — static fallback active'}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Reduced motion</dt>
                <dd>
                  <span className={`fact-pill ${reducedMotion ? 'fact-pill--warn' : 'fact-pill--ok'}`}>
                    {reducedMotion ? 'On — decorative motion disabled' : 'Off'}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Local storage</dt>
                <dd>
                  <span className={`fact-pill ${storageOk ? 'fact-pill--ok' : 'fact-pill--warn'}`}>
                    {storageOk ? 'Connected — saves instantly' : 'Unavailable — in-memory only'}
                  </span>
                </dd>
              </div>
            </dl>
          </article>

          {/* Reset one exam */}
          <article className="settings-panel settings-panel--reset glass" data-reveal aria-labelledby="reset-title">
            <header className="brief-panel__head">
              <div>
                <p className="panel-kicker">RESET SELECTED EXAM</p>
                <h3 id="reset-title" className="panel-title">
                  Clear one exam only
                </h3>
              </div>
              <span className="panel-icon panel-icon--danger" aria-hidden="true">
                <RotateCcw width={19} height={19} />
              </span>
            </header>

            <p className="settings-panel__lead">
              Choose an exam to remove only its chapter check-ins. The other six exams, your entire Common Core
              checklist and legacy <code>COMMON::</code> flags are left exactly as they are.
            </p>

            <div className="reset-form">
              <div className="control-field">
                <div className="control-field__inner">
                  <label htmlFor="reset-exam-select" className="control-field__label">
                    EXAM TO RESET
                  </label>
                  <select
                    id="reset-exam-select"
                    value={resetTarget}
                    onChange={(event) => {
                      setResetTarget(event.target.value as ExamCode);
                      setResetStatus(null);
                    }}
                  >
                    {EXAM_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code} — {examByCode[code].shortName}
                      </option>
                    ))}
                  </select>
                </div>
                <ChevronDown className="control-field__chevron" width={15} height={15} />
              </div>

              <div className="reset-summary">
                <span>
                  <strong>{resetExam.code}</strong> currently has <strong>{resetStats.started}</strong> started and{' '}
                  <strong>{resetStats.completed}</strong> completed of {resetStats.total} chapters.
                </span>
                <span>Resetting removes those saved values; it does not add study activity.</span>
              </div>

              <button
                type="button"
                className="btn btn--danger"
                onClick={() => setResetOpen(true)}
                data-testid="reset-open-button"
              >
                <Trash width={16} height={16} />
                Reset {resetTarget} progress
              </button>
            </div>

            {resetStatus ? (
              <p className="status-banner status-banner--success" role="status" data-testid="reset-status">
                <Check width={15} height={15} />
                <span>{resetStatus}</span>
              </p>
            ) : null}
          </article>

          {/* Data safety */}
          <article className="settings-panel settings-panel--data glass" data-reveal aria-labelledby="data-title">
            <header className="brief-panel__head">
              <div>
                <p className="panel-kicker">YOUR LOCAL DATA</p>
                <h3 id="data-title" className="panel-title">
                  Private by design, compatible by default
                </h3>
              </div>
              <span className="panel-icon" aria-hidden="true">
                <Shield width={19} height={19} />
              </span>
            </header>

            <p className="settings-panel__lead">
              ORBIT has no accounts, servers or tracking. Everything is stored in this browser’s{' '}
              <code>localStorage</code>, so the chapter checklist and Common Core keep working offline once loaded.
            </p>

            {!storageOk ? (
              <p className="status-banner status-banner--error" role="alert">
                <Info width={16} height={16} />
                <span>
                  This browser is blocking <code>localStorage</code> (private mode, privacy settings or full storage).
                  ORBIT still works in memory, but export a backup before closing this tab.
                </span>
              </p>
            ) : null}

            <dl className="storage-keys">
              <div>
                <dt>
                  <code>{STORAGE_KEYS.legacy}</code>
                  <span className="storage-tag">PRESERVED LEGACY KEY</span>
                </dt>
                <dd>
                  All exam chapter progress, still shaped exactly like the original tracker. ORBIT keeps
                  <code> COMMON::</code> flags in sync here when a linked group of common topics is fully complete.
                </dd>
              </div>
              <div>
                <dt>
                  <code>{STORAGE_KEYS.common}</code>
                  <span className="storage-tag storage-tag--new">NEW</span>
                </dt>
                <dd>
                  Detailed checklist for the 66 PCM common-core topics and 12 separate foundation topics. Seeded once
                  from your legacy <code>COMMON::</code> booleans and never re-seeded over your edits.
                </dd>
              </div>
              <div>
                <dt>
                  <code>{STORAGE_KEYS.meta}</code>
                  <span className="storage-tag storage-tag--new">NEW</span>
                </dt>
                <dd>
                  Local activity dates for your study streak, recently updated items, last-studied indicator and
                  graphics preference.
                </dd>
              </div>
            </dl>

            <div className="data-facts">
              <div>
                <span className="data-facts__label">LEGACY SCHEMA</span>
                <strong>100% preserved</strong>
                <span>Same key, same field names, same chapter keys.</span>
              </div>
              <div>
                <span className="data-facts__label">SYNC</span>
                <strong>This device only</strong>
                <span>No Supabase, no login, no background uploads.</span>
              </div>
              <div>
                <span className="data-facts__label">WORKING OFFLINE</span>
                <strong>Cached shell</strong>
                <span>Checklists, fonts and textures are served locally.</span>
              </div>
            </div>
          </article>
        </div>

        <p className="section-footnote" data-reveal>
          <Info width={15} height={15} />
          <span>
            Export before clearing browser site data or switching devices. Imports and resets are immediate and cannot
            be undone unless you have a backup file.
          </span>
        </p>
      </div>

      <Modal open={resetOpen} onClose={closeReset} labelledBy="reset-dialog-title">
        <div className="modal__icon" aria-hidden="true">
          <Trash width={22} height={22} />
        </div>
        <h3 id="reset-dialog-title" className="modal__title">
          Reset all progress for {resetTarget}?
        </h3>
        <p className="modal__text">
          This permanently clears <strong>{resetStats.started} started</strong> and{' '}
          <strong>{resetStats.completed} completed</strong> chapter check-ins for {resetTarget} ({resetExam.fullName}),
          along with its PYQ counts and last-studied entries.
        </p>
        <p className="modal__note">
          Other exams and the Common Core checklist are <strong>not</strong> touched. This action cannot be undone
          without a backup.
        </p>
        <div className="modal__actions">
          <button type="button" className="btn btn--secondary" onClick={closeReset} data-autofocus data-testid="reset-cancel">
            Cancel
          </button>
          <button type="button" className="btn btn--danger" onClick={confirmReset} data-testid="reset-confirm">
            <Trash width={16} height={16} />
            Reset {resetTarget} progress
          </button>
        </div>
      </Modal>
    </section>
  );
}
