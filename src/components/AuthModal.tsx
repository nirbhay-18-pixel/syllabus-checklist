import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  LogOut,
  RefreshCw,
  X,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { CloudSyncStatus } from '../utils/supabaseSync';

export type AuthTab = 'signin' | 'signup' | 'reset';

interface AuthModalProps {
  open: boolean;
  user: User | null;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  isPasswordRecovery?: boolean;
  recoveryUserId?: string | null;
  recoveryError?: string | null;
  onRecoveryComplete?: () => void;
  onSyncNow: () => void;
  onSignOut: () => Promise<void>;
  onClose: () => void;
}

function getUserDisplayName(user: User): string {
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const fromMeta =
    (typeof meta?.display_name === 'string' && meta.display_name.trim()) ||
    (typeof meta?.full_name === 'string' && meta.full_name.trim());
  if (fromMeta) return fromMeta;
  if (user.email) return user.email.split('@')[0];
  return 'Student';
}

function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'SC';
}

function formatSyncTime(iso: string | null): string {
  if (!iso) return 'Not synced yet';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not synced yet';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  user,
  syncStatus,
  lastSyncedAt,
  syncError,
  isPasswordRecovery = false,
  recoveryUserId = null,
  recoveryError = null,
  onRecoveryComplete,
  onSyncNow,
  onSignOut,
  onClose,
}) => {
  const [tab, setTab] = useState<AuthTab>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!open) return;
    if (isPasswordRecovery && recoveryError) {
      setFeedback({ kind: 'error', text: recoveryError });
    } else {
      setFeedback(null);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, isPasswordRecovery, recoveryError]);

  if (!open) return null;

  const authRedirectUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/` : undefined;

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setFeedback(null);
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!isSupabaseConfigured || !supabase) {
      setFeedback({
        kind: 'error',
        text: 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY first.',
      });
      return;
    }

    if (password.length < 8) {
      setFeedback({ kind: 'error', text: 'New password must be at least 8 characters.' });
      return;
    }

    if (password !== confirmPassword) {
      setFeedback({ kind: 'error', text: 'Passwords do not match.' });
      return;
    }

    setSubmitting(true);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      const sessionUser = sessionData.session?.user;
      if (sessionError || !sessionUser) {
        setFeedback({
          kind: 'error',
          text: 'Your recovery session has expired or is invalid. Request a new password reset link.',
        });
        return;
      }
      if (recoveryUserId && sessionUser.id !== recoveryUserId) {
        setFeedback({
          kind: 'error',
          text: 'Active session does not match the recovery link account. Sign out and reopen the email link.',
        });
        return;
      }

      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setFeedback({ kind: 'error', text: error.message });
      } else {
        setPassword('');
        setConfirmPassword('');
        setFeedback({
          kind: 'success',
          text: 'Your password has been updated. You are now signed in.',
        });
        // Clear any recovery hash fragment from the URL bar.
        if (typeof window !== 'undefined' && window.location.hash) {
          window.history.replaceState(null, '', `${window.location.origin}${window.location.pathname}`);
        }
        onRecoveryComplete?.();
      }
    } catch {
      setFeedback({ kind: 'error', text: 'Unable to update password right now. Try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!isSupabaseConfigured || !supabase) {
      setFeedback({
        kind: 'error',
        text: 'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment secrets to enable live sign-in.',
      });
      return;
    }

    const cleanEmail = email.trim();
    if (!validateEmail(cleanEmail)) {
      setFeedback({ kind: 'error', text: 'Enter a valid email address.' });
      return;
    }

    if (tab !== 'reset' && password.length < 8) {
      setFeedback({ kind: 'error', text: 'Password must be at least 8 characters.' });
      return;
    }

    if (tab === 'signup' && password !== confirmPassword) {
      setFeedback({ kind: 'error', text: 'Passwords do not match.' });
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          setFeedback({ kind: 'error', text: error.message });
        } else {
          setPassword('');
          onClose();
        }
      } else if (tab === 'signup') {
        const cleanName = displayName.trim().slice(0, 80);
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: authRedirectUrl,
            data: cleanName ? { display_name: cleanName } : undefined,
          },
        });
        if (error) {
          setFeedback({ kind: 'error', text: error.message });
        } else if (data.session) {
          setPassword('');
          setConfirmPassword('');
          onClose();
        } else {
          setFeedback({
            kind: 'success',
            text: 'Account created. Check your inbox to confirm your email address, then sign in.',
          });
          setPassword('');
          setConfirmPassword('');
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: authRedirectUrl,
        });
        if (error) {
          setFeedback({ kind: 'error', text: error.message });
        } else {
          setFeedback({
            kind: 'success',
            text: 'If an account exists for that email, a password reset link has been sent.',
          });
        }
      }
    } catch {
      setFeedback({ kind: 'error', text: 'Unable to reach Supabase right now. Try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFeedback(null);
    if (!isSupabaseConfigured || !supabase) {
      setFeedback({
        kind: 'error',
        text: 'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment secrets to enable Google sign-in.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: authRedirectUrl,
        },
      });
      if (error) {
        setFeedback({ kind: 'error', text: error.message });
      }
    } catch {
      setFeedback({ kind: 'error', text: 'Unable to start Google sign-in right now.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOutClick = async () => {
    setSubmitting(true);
    try {
      await onSignOut();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="orbit-panel w-full max-w-[440px] border-slate-400/25 bg-[#080d1a] p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-400/15 pb-4">
          <div>
            <p className="font-mono text-[10px] tracking-[0.18em] text-sky-300/90 uppercase">
              Supabase Account
            </p>
            <h2
              id="auth-modal-title"
              className="mt-1 font-display text-xl font-semibold text-slate-50"
            >
              {isPasswordRecovery
                ? 'Set a new password'
                : user
                  ? 'Your study account'
                  : tab === 'signin'
                    ? 'Sign in to sync progress'
                    : tab === 'signup'
                      ? 'Create your account'
                      : 'Reset your password'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign-in dialog"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-slate-400/20 text-slate-300 transition-colors hover:border-sky-300/45 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* PASSWORD RECOVERY VIEW */}
        {isPasswordRecovery ? (
          <div className="mt-5 space-y-4">
            {feedback && (
              <div
                role="status"
                className={`border px-3.5 py-2.5 text-xs ${
                  feedback.kind === 'success'
                    ? 'border-sky-300/35 bg-sky-300/10 text-sky-100'
                    : 'border-rose-400/35 bg-rose-500/10 text-rose-200'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {recoveryError ? (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-slate-400">
                  Request a fresh password reset email from the Reset tab to continue.
                </p>
                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      switchTab('reset');
                      onClose();
                    }}
                    className="min-h-[40px] border border-sky-300/45 bg-sky-300/14 px-4 py-2 text-xs font-medium text-sky-100 transition-colors hover:bg-sky-300/24"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRecoverySubmit} className="space-y-3.5" noValidate>
                <p className="text-xs leading-relaxed text-slate-400">
                  Choose a strong new password (minimum 8 characters) for{' '}
                  <span className="font-medium text-slate-200">
                    {user?.email || 'your account'}
                  </span>
                  .
                </p>
                <div>
                  <label
                    htmlFor="recovery-new-password"
                    className="mb-1 block text-[11px] font-medium text-slate-300"
                  >
                    New password
                  </label>
                  <div className="relative">
                    <input
                      id="recovery-new-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="h-10 w-full border border-slate-400/22 bg-[#060a14] pr-10 pl-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-300 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-0 right-0 flex h-10 w-10 items-center justify-center text-slate-400 hover:text-slate-100"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="recovery-confirm-password"
                    className="mb-1 block text-[11px] font-medium text-slate-300"
                  >
                    Confirm new password
                  </label>
                  <input
                    id="recovery-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="h-10 w-full border border-slate-400/22 bg-[#060a14] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-300 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleSignOutClick}
                    disabled={submitting}
                    className="min-h-[40px] border border-slate-400/25 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-300/40 hover:text-white disabled:opacity-50"
                  >
                    Cancel &amp; Sign Out
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-[40px] items-center justify-center border border-sky-200/70 bg-sky-300/18 px-4 py-2 text-xs font-medium text-sky-50 transition-colors hover:bg-sky-300/28 disabled:opacity-55"
                  >
                    {submitting ? 'Updating…' : 'Update Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : user ? (
          <div className="mt-5 space-y-5">
            <div className="flex items-center gap-3.5 border border-slate-400/15 bg-[#060a14] p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-sky-300/40 bg-sky-300/15 font-mono text-sm font-semibold text-sky-100">
                {getUserInitials(getUserDisplayName(user))}
              </div>
              <div className="min-w-0">
                <div className="truncate font-medium text-slate-100">
                  {getUserDisplayName(user)}
                </div>
                <div className="truncate text-xs text-slate-400">{user.email}</div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border border-slate-400/12 bg-[#060a14] px-4 py-3 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                {syncStatus === 'error' ? (
                  <CloudOff className="h-4 w-4 text-rose-300" />
                ) : syncStatus === 'synced' ? (
                  <CheckCircle2 className="h-4 w-4 text-sky-300" />
                ) : (
                  <Cloud className="h-4 w-4 text-slate-400" />
                )}
                <span>
                  {syncStatus === 'syncing'
                    ? 'Syncing with Supabase…'
                    : syncStatus === 'synced'
                      ? `Synced · ${formatSyncTime(lastSyncedAt)}`
                      : syncStatus === 'error'
                        ? syncError || 'Sync failed'
                        : 'Connected to Supabase'}
                </span>
              </div>
              <button
                type="button"
                onClick={onSyncNow}
                disabled={syncStatus === 'syncing'}
                className="inline-flex items-center gap-1.5 border border-slate-400/25 px-2.5 py-1 text-[11px] text-slate-200 transition-colors hover:border-sky-300/45 hover:text-white disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                />
                <span>Sync</span>
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-400">
              Your checklist saves locally under an isolated per-account browser slot and
              automatically syncs across devices under your Supabase account. Signing out switches
              the view back to guest mode without merging your data into another account.
            </p>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] border border-slate-400/25 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-300/40 hover:text-white"
              >
                Done
              </button>
              <button
                type="button"
                onClick={handleSignOutClick}
                disabled={submitting}
                className="inline-flex min-h-[40px] items-center gap-2 border border-rose-400/40 bg-rose-500/12 px-4 py-2 text-xs font-medium text-rose-100 transition-colors hover:bg-rose-500/22 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          /* SIGNED-OUT VIEW */
          <div className="mt-4 space-y-4">
            {/* Tabs */}
            <div
              className="grid grid-cols-3 border border-slate-400/18 bg-[#060a14] p-0.5 text-xs"
              role="tablist"
              aria-label="Authentication options"
            >
              {(
                [
                  { id: 'signin', label: 'Sign In' },
                  { id: 'signup', label: 'Sign Up' },
                  { id: 'reset', label: 'Reset' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  onClick={() => switchTab(item.id)}
                  className={`py-2 font-medium transition-colors ${
                    tab === item.id
                      ? 'bg-sky-300/18 text-sky-100'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {!isSupabaseConfigured && (
              <div className="border border-amber-300/30 bg-amber-300/8 px-3.5 py-2.5 text-xs leading-relaxed text-amber-100/95">
                <div className="font-medium">Supabase not connected yet</div>
                <p className="mt-1 text-[11px] text-amber-100/80">
                  Set <span className="font-mono">VITE_SUPABASE_URL</span> and{' '}
                  <span className="font-mono">VITE_SUPABASE_ANON_KEY</span> in your environment,
                  then run <span className="font-mono">supabase/schema.sql</span> in your Supabase
                  SQL Editor. Offline tracking continues to work normally.
                </p>
              </div>
            )}

            {feedback && (
              <div
                role="status"
                className={`border px-3.5 py-2.5 text-xs ${
                  feedback.kind === 'success'
                    ? 'border-sky-300/35 bg-sky-300/10 text-sky-100'
                    : 'border-rose-400/35 bg-rose-500/10 text-rose-200'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
              {tab === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-display-name"
                    className="mb-1 block text-[11px] font-medium text-slate-300"
                  >
                    Full name
                  </label>
                  <input
                    id="auth-display-name"
                    type="text"
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="h-10 w-full border border-slate-400/22 bg-[#060a14] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-300 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block text-[11px] font-medium text-slate-300"
                >
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-10 w-full border border-slate-400/22 bg-[#060a14] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-300 focus:outline-none"
                />
              </div>

              {tab !== 'reset' && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="text-[11px] font-medium text-slate-300"
                    >
                      Password
                    </label>
                    {tab === 'signin' && (
                      <button
                        type="button"
                        onClick={() => switchTab('reset')}
                        className="text-[11px] text-sky-300/90 hover:text-sky-200"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={tab === 'signup' ? 'At least 8 characters' : 'Enter password'}
                      className="h-10 w-full border border-slate-400/22 bg-[#060a14] pr-10 pl-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-300 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-0 right-0 flex h-10 w-10 items-center justify-center text-slate-400 hover:text-slate-100"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {tab === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="mb-1 block text-[11px] font-medium text-slate-300"
                  >
                    Confirm password
                  </label>
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="h-10 w-full border border-slate-400/22 bg-[#060a14] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-300 focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[42px] w-full items-center justify-center border border-sky-200/70 bg-sky-300/18 px-4 py-2.5 text-sm font-medium text-sky-50 transition-colors hover:bg-sky-300/28 disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-sky-300"
              >
                {submitting
                  ? 'Please wait…'
                  : tab === 'signin'
                    ? 'Sign In'
                    : tab === 'signup'
                      ? 'Create Account'
                      : 'Send Reset Link'}
              </button>
            </form>

            {tab !== 'reset' && (
              <>
                <div className="flex items-center gap-3 text-[10px] tracking-[0.14em] text-slate-500 uppercase">
                  <span className="h-px flex-1 bg-slate-400/15" aria-hidden="true" />
                  <span>Or</span>
                  <span className="h-px flex-1 bg-slate-400/15" aria-hidden="true" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={submitting}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2.5 border border-slate-400/25 bg-[#060a14] px-4 py-2.5 text-xs font-medium text-slate-100 transition-colors hover:border-sky-300/45 hover:text-white disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-sky-300"
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>
              </>
            )}

            <p className="text-center text-[11px] text-slate-500">
              Continue without signing in to keep all progress saved locally in your browser.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
