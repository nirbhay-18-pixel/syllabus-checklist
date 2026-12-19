import type { ReactNode } from 'react';

interface SectionHeaderProps {
  id?: string;
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  align?: 'left' | 'center';
  aside?: ReactNode;
}

export function SectionHeader({ id, eyebrow, title, lead, align = 'left', aside }: SectionHeaderProps) {
  return (
    <div className={`section-header section-header--${align}`} data-reveal>
      <div className="section-header__main">
        <p className="eyebrow">
          <span className="eyebrow__line" aria-hidden="true" />
          {eyebrow}
        </p>
        <h2 id={id} className="section-title">
          {title}
        </h2>
        {lead ? <p className="section-lead">{lead}</p> : null}
      </div>
      {aside ? <div className="section-header__aside">{aside}</div> : null}
    </div>
  );
}
