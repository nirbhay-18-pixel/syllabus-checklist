import React, { useState } from 'react';
import { Menu, User as UserIcon, X } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { NavSection } from '../types/orbit';

interface NavbarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  onOpenTracker: () => void;
  user: User | null;
  onOpenAuth: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'exams', label: 'Exams' },
  { id: 'tracker', label: 'Chapter Tracker' },
  { id: 'common', label: 'Common Chapters' },
  { id: 'progress', label: 'Progress' },
  { id: 'settings', label: 'Settings' },
];

function getAccountLabel(user: User): string {
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const raw =
    (typeof meta?.display_name === 'string' && meta.display_name.trim()) ||
    (typeof meta?.full_name === 'string' && meta.full_name.trim()) ||
    user.email?.split('@')[0] ||
    'Account';
  const firstWord = raw.split(/\s+/)[0] || 'Account';
  return firstWord.length > 12 ? `${firstWord.slice(0, 11)}…` : firstWord;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  onNavigate,
  onOpenTracker,
  user,
  onOpenAuth,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (id: NavSection) => {
    setMobileOpen(false);
    onNavigate(id);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-40 px-4 pt-3 sm:px-6 lg:px-10">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 border border-slate-400/15 bg-[#060a14]/92 px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.45)] sm:px-6 xl:gap-6">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="font-display text-[15px] font-semibold tracking-[0.02em] text-slate-100 transition-colors hover:text-sky-200 whitespace-nowrap shrink-0 sm:text-[16px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-300"
          aria-label="Syllabus Checklist Home"
        >
          Syllabus Checklist
        </button>

        {/* Zone 2: Clean single-line typography nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-4 xl:gap-5"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative py-1 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-300 ${
                  isActive
                    ? 'text-sky-200'
                    : 'text-slate-300/80 hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 -bottom-1 left-0 h-px bg-sky-300/90"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Account trigger + primary action (plus mobile menu trigger) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAuth}
            className="hidden sm:inline-flex items-center gap-1.5 border border-slate-400/25 bg-[#0a1020] px-3 py-2 text-[12px] font-medium text-slate-200 transition-colors hover:border-sky-300/45 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
          >
            <UserIcon className="h-3.5 w-3.5 text-sky-300/85" />
            <span>{user ? getAccountLabel(user) : 'Sign In'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenTracker}
            className="hidden sm:inline-flex items-center border border-sky-300/40 bg-sky-300/12 px-3.5 py-2 text-[12px] font-medium text-sky-100 transition-colors hover:border-sky-200/70 hover:bg-sky-300/20 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
          >
            Open Tracker
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center border border-slate-400/20 text-slate-200 transition-colors hover:border-sky-300/40 hover:text-white lg:hidden focus-visible:outline-2 focus-visible:outline-sky-300"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="mx-auto mt-2 max-w-[1280px] border border-slate-400/15 bg-[#060a14]/98 p-3 shadow-2xl lg:hidden"
        >
          <div className="grid grid-cols-1 gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex min-h-[44px] w-full items-center justify-between px-4 py-2.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-sky-300/12 text-sky-100'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="font-mono text-[11px] text-sky-300">Active</span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenAuth();
              }}
              className="mt-1 flex min-h-[44px] w-full items-center justify-between border-t border-slate-400/15 px-4 pt-3 pb-2 text-left text-sm font-medium text-sky-200 transition-colors hover:bg-white/5"
            >
              <span className="inline-flex items-center gap-2">
                <UserIcon className="h-4 w-4" />
                <span>{user ? getAccountLabel(user) : 'Sign In (Supabase)'}</span>
              </span>
            </button>
          </div>
        </nav>
      )}
    </header>
  );
};
