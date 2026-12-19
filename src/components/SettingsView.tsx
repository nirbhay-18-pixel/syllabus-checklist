import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { EXAM_DISPLAY_NAMES, EXAMS } from '../data/syllabus';
import { isSupabaseConfigured } from '../lib/supabase';
import { ExamId, OrbitStorageState, StudyPreferences } from '../types/orbit';
import { exportOrbitJson, getStorageKeyForUser, parseImportedJson } from '../utils/storage';
import { CloudSyncStatus } from '../utils/supabaseSync';

interface SettingsViewProps {
  state: OrbitStorageState;
  user: User | null;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  onOpenAuth: () => void;
  onSyncNow: () => void;
  onSignOut: () => Promise<void>;
  onImportState: (next: OrbitStorageState) => void;
  onResetExamRequest: (examId: ExamId) => void;
  onResetCommonRequest: () => void;
  onUpdatePreferences: (patch: Partial<StudyPreferences>) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  user,
  syncStatus,
  lastSyncedAt,
  syncError,
  onOpenAuth,
  onSyncNow,
  onSignOut,
  onImportState,
  onResetExamRequest,
  onResetCommonRequest,
  onUpdatePreferences,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedResetExam, setSelectedResetExam] = useState<ExamId>(state.preferences.lastExamId);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null
  );

  const handleExport = () => {
    const json = exportOrbitJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `syllabus-checklist-backup-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setFeedback({
      kind: 'success',
      message: `Exported backup syllabus-checklist-backup-${dateStamp}.json.`,
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseImportedJson(text);
      if (!result.ok) {
        setFeedback({ kind: 'error', message: result.error });
      } else {
        onImportState(result.state);
        setFeedback({
          kind: 'success',
          message: `Imported backup from ${file.name}. All progress updated.`,
        });
      }
    } catch {
      setFeedback({ kind: 'error', message: 'Could not read the selected file.' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <section
      aria-label="Settings and backup"
      className="relative z-10 mx-auto w-full max-w-[960px] px-4 pt-28 pb-24 sm:px-6 lg:px-10"
    >
      <div className="border-b border-slate-400/15 pb-6">
        <p className="font-mono text-xs tracking-[0.18em] text-sky-300/85 uppercase">
          Configuration
        </p>
        <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">
          Settings &amp; Offline Backup
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Your preparation data is saved locally inside this browser in an isolated slot (
          <span className="font-mono text-slate-300">{getStorageKeyForUser(user?.id)}</span>
          ), and optionally synced across devices through your Supabase account.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className={`mt-6 border px-4 py-3 text-sm ${
            feedback.kind === 'success'
              ? 'border-sky-300/35 bg-sky-300/10 text-sky-100'
              : 'border-rose-400/35 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.message}
        </div>
      )}

      <div className="mt-8 space-y-6">
        {/* Account & Supabase Cloud Sync */}
        <div className="orbit-panel p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="font-display text-lg font-medium text-slate-50">
                Account &amp; Cloud Sync (Supabase)
              </h3>
              <p className="mt-1.5 text-sm text-slate-400">
                Sign in with Supabase to back up and sync all seven exams and Common Core progress
                across your devices. Offline local saving always stays active.
              </p>
            </div>
            <div className="inline-flex shrink-0 items-center gap-1.5 border border-slate-400/20 bg-[#060a14] px-3 py-1.5 font-mono text-[11px] text-slate-300">
              {user ? (
                syncStatus === 'error' ? (
                  <>
                    <CloudOff className="h-3.5 w-3.5 text-rose-300" />
                    <span className="text-rose-200">Sync error</span>
                  </>
                ) : syncStatus === 'synced' ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-sky-300" />
                    <span className="text-sky-200">
                      Synced{' '}
                      {lastSyncedAt
                        ? new Date(lastSyncedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : ''}
                    </span>
                  </>
                ) : syncStatus === 'syncing' ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-sky-300" />
                    <span>Syncing…</span>
                  </>
                ) : (
                  <>
                    <Cloud className="h-3.5 w-3.5 text-sky-300" />
                    <span>Signed in</span>
                  </>
                )
              ) : (
                <>
                  <Cloud className="h-3.5 w-3.5 text-slate-400" />
                  <span>{isSupabaseConfigured ? 'Signed out' : 'Setup required'}</span>
                </>
              )}
            </div>
          </div>

          {user ? (
            <div className="mt-5 flex flex-col gap-4 border-t border-slate-400/12 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-slate-100">{user.email}</div>
                <div className="mt-0.5 text-xs text-slate-400">
                  {syncError ? syncError : 'Changes sync automatically to your Supabase project.'}
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={syncStatus === 'syncing'}
                  className="inline-flex min-h-[40px] items-center gap-2 border border-sky-300/45 bg-sky-300/14 px-4 py-2 text-xs font-medium text-sky-100 transition-colors hover:bg-sky-300/24 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                  />
                  <span>Sync Now</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex min-h-[40px] items-center gap-2 border border-rose-400/35 px-4 py-2 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/15"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {!isSupabaseConfigured && (
                <div className="border border-amber-300/25 bg-amber-300/8 px-4 py-3 text-xs leading-relaxed text-amber-100/90">
                  To connect your Supabase project, set{' '}
                  <span className="font-mono">VITE_SUPABASE_URL</span> and{' '}
                  <span className="font-mono">VITE_SUPABASE_ANON_KEY</span> in your environment,
                  then run <span className="font-mono">supabase/schema.sql</span> once in your
                  Supabase SQL Editor.
                </div>
              )}
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex min-h-[42px] items-center gap-2 border border-sky-300/45 bg-sky-300/14 px-5 py-2.5 text-sm font-medium text-sky-100 transition-colors hover:bg-sky-300/24 focus-visible:outline-2 focus-visible:outline-sky-300"
              >
                <LogIn className="h-4 w-4" />
                <span>Sign In or Create Account</span>
              </button>
            </div>
          )}
        </div>

        {/* Data Export & Import */}
        <div className="orbit-panel p-6">
          <h3 className="font-display text-lg font-medium text-slate-50">
            Export &amp; Import Progress
          </h3>
          <p className="mt-1.5 text-sm text-slate-400">
            Save a full JSON snapshot of all seven examinations, Common Core chapters, study dates,
            and preferences. Restore it anytime on another browser or device.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex min-h-[42px] items-center gap-2 border border-sky-300/45 bg-sky-300/14 px-5 py-2.5 text-sm font-medium text-sky-100 transition-colors hover:bg-sky-300/24 focus-visible:outline-2 focus-visible:outline-sky-300"
            >
              <Download className="h-4 w-4" />
              <span>Export JSON Backup</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
              id="orbit-import-file"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[42px] items-center gap-2 border border-slate-400/25 bg-[#0a1020] px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-sky-300/40 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-300"
            >
              <Upload className="h-4 w-4" />
              <span>Import JSON Backup</span>
            </button>
          </div>
        </div>

        {/* Display & Motion Preferences */}
        <div className="orbit-panel p-6">
          <h3 className="font-display text-lg font-medium text-slate-50">
            Visual &amp; Motion Preferences
          </h3>
          <div className="mt-4 divide-y divide-slate-400/12">
            <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5">
              <div>
                <div className="text-sm font-medium text-slate-100">
                  Interactive 3D orbital background
                </div>
                <div className="text-xs text-slate-400">
                  Disable to switch to a static deep-space gradient for maximum battery savings.
                </div>
              </div>
              <input
                type="checkbox"
                checked={state.preferences.enable3D}
                onChange={(e) => onUpdatePreferences({ enable3D: e.target.checked })}
                className="h-4 w-4 accent-sky-300"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5">
              <div>
                <div className="text-sm font-medium text-slate-100">Reduced motion</div>
                <div className="text-xs text-slate-400">
                  Pauses continuous planetary rotation and mouse parallax while keeping the 3D scene.
                </div>
              </div>
              <input
                type="checkbox"
                checked={state.preferences.reducedMotion}
                onChange={(e) => onUpdatePreferences({ reducedMotion: e.target.checked })}
                className="h-4 w-4 accent-sky-300"
              />
            </label>
          </div>
        </div>

        {/* Reset Controls */}
        <div className="orbit-panel p-6">
          <h3 className="font-display text-lg font-medium text-slate-50">Reset Progress</h3>
          <p className="mt-1.5 text-sm text-slate-400">
            Clear progress for one specific examination without affecting your other exams or
            Common Core checklist.
          </p>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <select
              value={selectedResetExam}
              onChange={(e) => setSelectedResetExam(e.target.value as ExamId)}
              aria-label="Select exam to reset"
              className="h-10 border border-slate-500/35 bg-[#060a14] px-3 text-sm text-slate-100 focus:border-sky-300 focus:outline-none"
            >
              {EXAMS.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {exam.name} — {exam.fullName.slice(0, 38)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => onResetExamRequest(selectedResetExam)}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 border border-rose-400/35 px-4 py-2 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/15"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset {EXAM_DISPLAY_NAMES[selectedResetExam]}</span>
            </button>

            <button
              type="button"
              onClick={onResetCommonRequest}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 border border-slate-400/25 px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-rose-400/40 hover:text-rose-200"
            >
              <span>Reset Common Core</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
