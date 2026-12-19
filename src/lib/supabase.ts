import { createClient, SupabaseClient } from '@supabase/supabase-js';

export function isValidSupabaseUrl(raw: string | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isSafeBrowserSupabaseKey(raw: string | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length < 20) return false;
  // Never allow Supabase secret keys in browser bundles.
  if (trimmed.startsWith('sb_secret_')) return false;
  // Reject JWT keys whose payload declares service_role.
  const parts = trimmed.split('.');
  if (parts.length === 3) {
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const json = typeof atob === 'function' ? atob(padded) : Buffer.from(padded, 'base64').toString('utf8');
      const payload = JSON.parse(json) as { role?: unknown };
      if (payload?.role === 'service_role') return false;
    } catch {
      // Non-standard token format; fall through to length check.
    }
  }
  return true;
}

const supabaseUrl =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
    : undefined;

const supabaseAnonKey =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()
    : undefined;

export const isSupabaseConfigured: boolean = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    isValidSupabaseUrl(supabaseUrl) &&
    isSafeBrowserSupabaseKey(supabaseAnonKey)
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
