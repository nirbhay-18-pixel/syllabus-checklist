import type { CSSProperties } from 'react';
import { AnimatedNumber } from './AnimatedNumber';
import { ArrowUpRight, Info } from './Icons';
import { SectionHeader } from './SectionHeader';
import { exams, joinExamNames, orbitData } from '../lib/data';
import { formatPercent, getExamStats, percentValue } from '../lib/stats';
import type { ExamCode, LegacyStore } from '../lib/types';

interface ExamsSectionProps {
  legacy: LegacyStore;
  selectedExam: ExamCode;
  onOpenExam: (exam: ExamCode) => void;
}

export function ExamsSection({ legacy, selectedExam, onOpenExam }: ExamsSectionProps) {
  return (
    <section id="exams" className="section exams" aria-labelledby="exams-title">
      <div className="container">
        <SectionHeader
          id="exams-title"
          eyebrow="01 · MISSION CONTROL"
          title={
            <>
              Seven trajectories. <span className="text-silver">One control room.</span>
            </>
          }
          lead="Every exam keeps its own exact syllabus and its own progress. Open a mission to work through its chapter list — nothing is merged, averaged or overwritten."
          aside={
            <div className="section-aside-card glass">
              <span className="section-aside-card__value">{exams.length}</span>
              <div>
                <strong>Separate exam tracks</strong>
                <span>{orbitData.meta.totalChapters} mapped chapters in total</span>
              </div>
            </div>
          }
        />

        <div className="exam-grid">
          {exams.map((exam, index) => {
            const stats = getExamStats(exam.code, legacy);
            const source = orbitData.sources[exam.code];
            const verified = source.status === 'verified-2027';
            const selected = selectedExam === exam.code;
            const style = {
              '--accent': exam.accent,
              '--accent-rgb': exam.accentRgb,
            } as CSSProperties;

            return (
              <article
                key={exam.code}
                className={`exam-card glass ${selected ? 'is-selected' : ''}`}
                style={style}
                data-reveal
                data-exam={exam.code}
              >
                <button
                  type="button"
                  className="exam-card__hit"
                  onClick={() => onOpenExam(exam.code)}
                  aria-label={`Open ${exam.code} chapter tracker — ${exam.fullName}`}
                />

                <div className="exam-card__top">
                  <span className="exam-card__index">MISSION {String(index + 1).padStart(2, '0')}</span>
                  <span className={`source-chip ${verified ? 'source-chip--verified' : 'source-chip--provisional'}`}>
                    <span className="source-chip__dot" aria-hidden="true" />
                    {verified ? '2027 syllabus' : '2026 checked · 2027 pending'}
                  </span>
                </div>

                <div className="exam-card__identity">
                  <span className="exam-emblem" aria-hidden="true">
                    <svg viewBox="0 0 72 72">
                      <circle cx="36" cy="36" r="32" fill="none" stroke="currentColor" strokeOpacity="0.24" />
                      <ellipse
                        cx="36"
                        cy="36"
                        rx="35"
                        ry="12"
                        transform="rotate(-28 36 36)"
                        fill="none"
                        stroke="currentColor"
                        strokeOpacity="0.65"
                      />
                      <circle cx="63" cy="22" r="2.3" fill="currentColor" />
                    </svg>
                    <span className="exam-emblem__letter">{exam.monogram}</span>
                  </span>
                  <div className="exam-card__names">
                    <h3 className="exam-card__code">{exam.code}</h3>
                    <span className="exam-card__short">{exam.shortName}</span>
                  </div>
                </div>

                <p className="exam-card__full">{exam.fullName}</p>
                <p className="exam-card__desc">{exam.description}</p>

                <div className="exam-card__progress">
                  <div className="exam-card__progress-head">
                    <span className="exam-card__pct">
                      <AnimatedNumber value={stats.completionPct} format={formatPercent} />
                    </span>
                    <span className="exam-card__progress-label">PREPARATION</span>
                  </div>
                  <div
                    className="progress-bar"
                    role="progressbar"
                    aria-label={`${exam.code} preparation`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(stats.completionPct)}
                  >
                    <span className="progress-bar__fill" style={{ width: `${percentValue(stats.completed, stats.total)}%` }} />
                  </div>
                  <div className="exam-card__counts">
                    <span>
                      <strong>{stats.completed}</strong> completed
                    </span>
                    <span className="exam-card__counts-sep" aria-hidden="true">
                      /
                    </span>
                    <span>
                      <strong>{stats.total}</strong> chapters
                    </span>
                  </div>
                  <div className="exam-card__breakdown" aria-label={`${exam.code} breakdown`}>
                    <span>
                      <i aria-hidden="true" /> Theory <b>{stats.theory}</b>
                    </span>
                    <span>
                      <i aria-hidden="true" /> PYQ done <b>{stats.pyqDone}</b>
                    </span>
                    <span>
                      <i aria-hidden="true" /> Revision <b>{stats.revision}</b>
                    </span>
                  </div>
                </div>

                <div className="exam-card__foot">
                  <span className="exam-card__open">
                    {selected ? 'Continue in tracker' : 'Open chapter tracker'}
                    <ArrowUpRight width={16} height={16} />
                  </span>
                  {selected ? <span className="exam-card__active">ACTIVE TRACK</span> : null}
                </div>
              </article>
            );
          })}
        </div>

        <p className="section-footnote" data-reveal>
          <Info width={15} height={15} />
          <span>
            {joinExamNames(orbitData.meta.verification.verified2027)} are checked against their official 2027
            syllabuses. {joinExamNames(orbitData.meta.verification.provisional2026)} are checked against the latest
            official 2026 editions because topic-wise 2027 documents were not yet published on 19 Dec 2026. Source status
            never changes your saved progress.
          </span>
        </p>
      </div>
    </section>
  );
}
