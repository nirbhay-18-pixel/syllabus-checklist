import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CommonStream, type CommonFocusRequest } from './CommonStream';
import { SectionHeader } from './SectionHeader';
import { ChevronDown, ExternalLink, Info, Shield } from './Icons';
import { usePrefersReducedMotion } from '../hooks/useEnvironment';
import {
  commonFoundation,
  commonPcm,
  coverageMeta,
  joinExamNames,
  orbitData,
  sourceList,
} from '../lib/data';
import type { CommonItem, CommonStore, CommonTopic, CoverageKey } from '../lib/types';

interface CommonSectionProps {
  common: CommonStore;
  focusRequest: CommonFocusRequest | null;
  onUpdateTopic: (topic: CommonTopic, patch: Partial<Omit<CommonItem, 'updatedAt'>>) => void;
}

const COVERAGE_ORDER: CoverageKey[] = ['all-confirmed', 'most', 'selected', 'not-verified'];

const VERIFICATION = orbitData.meta.verification;
const TOTAL_EXAMS = orbitData.meta.examOrder.length;
const VERIFIED_COUNT = VERIFICATION.verified2027.length;
const PROVISIONAL_COUNT = VERIFICATION.provisional2026.length;

export function CommonSection({ common, focusRequest, onUpdateTopic }: CommonSectionProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [sourcesOpen, setSourcesOpen] = useState(false);

  const pcmLabelCounts = useMemo(() => {
    const counts = Object.fromEntries(COVERAGE_ORDER.map((key) => [key, 0])) as Record<CoverageKey, number>;
    for (const topic of commonPcm) counts[topic.coverageKey] += 1;
    return counts;
  }, []);

  return (
    <section id="common" className="section common" aria-labelledby="common-title">
      <div className="container">
        <SectionHeader
          id="common-title"
          eyebrow="03 · CROSS-EXAM PRIORITY"
          title="COMMON CORE — THE MOST IMPORTANT CHAPTERS"
          lead="An initial cross-exam study-priority list, not an official universal syllabus. Use it to study high-leverage topics first — then check each topic’s evidence drawer to see exactly which official syllabus lists it."
        />

        <div className="verify glass" data-reveal>
          <div className="verify__top">
            <span className="verify__icon" aria-hidden="true">
              <Shield width={22} height={22} />
            </span>
            <div className="verify__copy">
              <p className="panel-kicker">SYLLABUS EVIDENCE · CHECKED 19 DEC 2026</p>
              <h3>
                {VERIFIED_COUNT} of {TOTAL_EXAMS} syllabuses are verified for 2027.{' '}
                {PROVISIONAL_COUNT === 3 ? 'Three are' : `${PROVISIONAL_COUNT} are`} provisional.
              </h3>
              <p>
                {joinExamNames(VERIFICATION.verified2027)} were checked against their official 2027 documents.{' '}
                {joinExamNames(VERIFICATION.provisional2026)} had no topic-wise 2027 syllabus published on their official
                sites, so their coverage is checked against the latest official 2026 editions and marked provisional.
                Because of that,{' '}
                <strong>
                  no topic is labelled “{VERIFICATION.labels['all-confirmed']}” yet.
                </strong>
              </p>
              <div className="verify__statuses">
                <span className="verify__status verify__status--verified">
                  <i aria-hidden="true" />
                  2027 verified: {VERIFICATION.verified2027.join(' · ')}
                </span>
                <span className="verify__status verify__status--provisional">
                  <i aria-hidden="true" />
                  Provisional 2026 check: {VERIFICATION.provisional2026.join(' · ')}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn--secondary verify__toggle"
              aria-expanded={sourcesOpen}
              aria-controls="verify-drawer"
              onClick={() => setSourcesOpen((open) => !open)}
            >
              {sourcesOpen ? 'Hide sources & method' : 'View sources & method'}
              <ChevronDown width={16} height={16} className={sourcesOpen ? 'is-open' : ''} />
            </button>
          </div>

          <div className="coverage-legend" aria-label="PCM coverage labels and counts">
            <span className="coverage-legend__title">PCM COVERAGE LABELS · 66 TOPICS</span>
            <div className="coverage-legend__items">
              {COVERAGE_ORDER.map((key) => (
                <span key={key} className={`coverage-legend__item coverage-badge coverage-badge--${key}`} title={coverageMeta[key].description}>
                  <span className="coverage-badge__dot" aria-hidden="true" />
                  {coverageMeta[key].label}
                  <b>{pcmLabelCounts[key]}</b>
                </span>
              ))}
            </div>
          </div>

          <AnimatePresence initial={false}>
            {sourcesOpen ? (
              <motion.div
                id="verify-drawer"
                className="verify__drawer"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="verify__drawer-inner">
                  <div className="verify__method">
                    <h4 className="verify__subtitle">How coverage labels are assigned</h4>
                    <ul className="method-list">
                      <li>
                        <span className="coverage-badge coverage-badge--all-confirmed">
                          <span className="coverage-badge__dot" aria-hidden="true" />
                          {VERIFICATION.labels['all-confirmed']}
                        </span>
                        <p>
                          Reserved for a topic explicitly listed in all {TOTAL_EXAMS} official <strong>2027</strong>{' '}
                          documents. Currently <strong>{VERIFICATION.confirmedAllCount} topics</strong> —{' '}
                          {PROVISIONAL_COUNT} exams still lack a topic-wise 2027 syllabus.
                        </p>
                      </li>
                      <li>
                        <span className="coverage-badge coverage-badge--most">
                          <span className="coverage-badge__dot" aria-hidden="true" />
                          Included in most exams
                        </span>
                        <p>Explicitly listed in 4 or more of the {TOTAL_EXAMS} latest official syllabus editions.</p>
                      </li>
                      <li>
                        <span className="coverage-badge coverage-badge--selected">
                          <span className="coverage-badge__dot" aria-hidden="true" />
                          Included in selected exams
                        </span>
                        <p>Explicitly listed in 1–3 of the {TOTAL_EXAMS} latest official syllabus editions.</p>
                      </li>
                      <li>
                        <span className="coverage-badge coverage-badge--not-verified">
                          <span className="coverage-badge__dot" aria-hidden="true" />
                          Not verified yet
                        </span>
                        <p>No explicit inclusion evidence in any available official syllabus document.</p>
                      </li>
                    </ul>
                    <p className="verify__caveat">
                      <Info width={15} height={15} />
                      <span>
                        “Latest official editions” means the verified 2027 document where one exists, otherwise the
                        latest official 2026 document. Inclusion counts include provisional checks; each evidence drawer
                        splits verified-2027 from provisional-2026 evidence. This list is a study-priority aid, not an
                        official universal syllabus.
                      </span>
                    </p>
                  </div>

                  <div className="source-list">
                    <h4 className="verify__subtitle">Official documents used</h4>
                    <div className="source-grid">
                      {sourceList.map((source) => {
                        const verified = source.status === 'verified-2027';
                        return (
                          <article
                            key={source.code}
                            className={`source-card ${verified ? 'source-card--verified' : 'source-card--provisional'}`}
                          >
                            <header className="source-card__head">
                              <strong>{source.code}</strong>
                              <span className={`source-chip ${verified ? 'source-chip--verified' : 'source-chip--provisional'}`}>
                                <span className="source-chip__dot" aria-hidden="true" />
                                {source.statusLabel}
                              </span>
                            </header>
                            <h5>{source.title}</h5>
                            <p>{source.note}</p>
                            <footer>
                              <span>{source.published}</span>
                              <a href={source.url} target="_blank" rel="noopener noreferrer">
                                Official source
                                <ExternalLink width={12} height={12} />
                              </a>
                            </footer>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <CommonStream
          mode="PCM"
          topics={commonPcm}
          common={common}
          focusRequest={focusRequest}
          onUpdateTopic={onUpdateTopic}
        />

        <div className="foundation-block" id="foundation" aria-labelledby="foundation-title">
          <div className="foundation-head" data-reveal>
            <p className="eyebrow">
              <span className="eyebrow__line" aria-hidden="true" />
              SEPARATE FOUNDATION TRACK · NEVER MIXED INTO PCM
            </p>
            <h2 id="foundation-title" className="section-title section-title--sm">
              ENGLISH, VERBAL ABILITY &amp; APTITUDE
            </h2>
            <p className="section-lead section-lead--tight">
              Common English, verbal ability, reasoning and aptitude topics live here, apart from the 66 PCM topics.
              Coverage is tracked with the same evidence standard — including AEEE, whose 2027 pattern lists
              Quantitative Aptitude but has no published topic-wise syllabus yet.
            </p>
          </div>
          <CommonStream
            mode="FOUNDATION"
            topics={commonFoundation}
            common={common}
            focusRequest={focusRequest}
            onUpdateTopic={onUpdateTopic}
          />
        </div>

        <p className="section-footnote" data-reveal>
          <Info width={15} height={15} />
          <span>
            ORBIT checked {sourceList.length} official exam sources on {orbitData.meta.checkDate}. Syllabus details can
            change — always confirm with the exam’s official 2027 brochure before relying on a topic list.
          </span>
        </p>
      </div>
    </section>
  );
}
