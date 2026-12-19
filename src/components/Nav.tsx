import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Close, Menu, OrbitMark } from './Icons';
import { scrollToSection } from '../hooks/useEnvironment';

export const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', index: '01' },
  { id: 'exams', label: 'Exams', index: '02' },
  { id: 'tracker', label: 'Chapter Tracker', index: '03' },
  { id: 'common', label: 'Common Chapters', index: '04' },
  { id: 'progress', label: 'Progress', index: '05' },
  { id: 'settings', label: 'Settings', index: '06' },
] as const;

interface NavProps {
  reducedMotion: boolean;
}

export function Nav({ reducedMotion }: NavProps) {
  const [active, setActive] = useState<string>('overview');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const update = () => {
      const probe = window.scrollY + window.innerHeight * 0.3;
      let current = NAV_ITEMS[0].id as string;
      for (const item of NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top + window.scrollY;
        if (top <= probe) current = item.id;
      }
      const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (nearBottom) current = NAV_ITEMS[NAV_ITEMS.length - 1].id;
      setActive(current);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const go = useCallback((event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    event.preventDefault();
    setOpen(false);
    scrollToSection(id);
  }, []);

  return (
    <header className="site-nav" aria-label="Primary navigation">
      <nav className="site-nav__bar glass" aria-label="Sections">
        <a href="#overview" className="brand" onClick={(event) => go(event, 'overview')} aria-label="ORBIT — back to overview">
          <span className="brand__mark" aria-hidden="true">
            <OrbitMark width={25} height={25} />
          </span>
          <span className="brand__word">ORBIT</span>
          <span className="brand__tag">2027</span>
        </a>

        <ul className="site-nav__links">
          {NAV_ITEMS.map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                className={`site-nav__link ${active === item.id ? 'is-active' : ''}`}
                aria-current={active === item.id ? 'location' : undefined}
                onClick={(event) => go(event, item.id)}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="site-nav__status" aria-label="Storage status: local only">
          <span className="site-nav__status-dot" aria-hidden="true" />
          <span className="site-nav__status-text">LOCAL SYNC</span>
        </div>

        <button
          type="button"
          className="site-nav__toggle"
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={open}
          aria-controls="mobile-nav-panel"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <Close width={20} height={20} /> : <Menu width={20} height={20} />}
        </button>
      </nav>

      <AnimatePresence>
        {open ? (
          <>
            <motion.button
              type="button"
              className="site-nav__scrim"
              aria-label="Close navigation menu"
              onClick={() => setOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.2 }}
            />
            <motion.div
              id="mobile-nav-panel"
              className="mobile-nav glass-strong"
              initial={{ opacity: 0, y: reducedMotion ? 0 : -10, scale: reducedMotion ? 1 : 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: reducedMotion ? 0 : -8, scale: reducedMotion ? 1 : 0.99 }}
              transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="mobile-nav__label">MISSION SECTIONS</p>
              <ul className="mobile-nav__list">
                {NAV_ITEMS.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className={`mobile-nav__link ${active === item.id ? 'is-active' : ''}`}
                      aria-current={active === item.id ? 'location' : undefined}
                      onClick={(event) => go(event, item.id)}
                    >
                      <span className="mobile-nav__index">{item.index}</span>
                      <span>{item.label}</span>
                      <span className="mobile-nav__arrow" aria-hidden="true">
                        ↗
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
              <p className="mobile-nav__foot">No account · No cloud · Progress stays in this browser</p>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
