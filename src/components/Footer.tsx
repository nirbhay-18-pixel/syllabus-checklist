import { OrbitMark } from './Icons';
import { NAV_ITEMS } from './Nav';
import { scrollToSection } from '../hooks/useEnvironment';
import { orbitData } from '../lib/data';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <span className="brand brand--footer">
            <span className="brand__mark" aria-hidden="true">
              <OrbitMark width={23} height={23} />
            </span>
            <span className="brand__word">ORBIT</span>
            <span className="brand__tag">2027</span>
          </span>
          <p>Engineering entrance command centre. One calm place for seven syllabuses.</p>
        </div>

        <nav className="site-footer__nav" aria-label="Footer navigation">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(event) => {
                event.preventDefault();
                scrollToSection(item.id);
              }}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="site-footer__meta">
          <p>
            <span className="status-dot status-dot--mint" aria-hidden="true" />
            Local-first · No account · Progress stored on this device
          </p>
          <p className="site-footer__fine">
            Chapter data preserved from Engineering Entrance Chapter Tracker 2027 · Syllabus checks {orbitData.meta.checkDate}
          </p>
          <button type="button" className="site-footer__top" onClick={() => scrollToSection('overview')}>
            Back to top <span aria-hidden="true">↑</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
