import { ExternalLink } from './Icons';
import { EXAM_CODES, joinExamNames, orbitData } from '../lib/data';
import type { CommonTopic, CoverageStatus } from '../lib/types';

const STATUS_LABEL: Record<CoverageStatus, string> = {
  included: 'Included',
  'not-listed': 'Not listed',
  unverified: 'Pattern only — topics unverified',
};

interface CoverageEvidenceProps {
  topic: CommonTopic;
}

export function CoverageEvidence({ topic }: CoverageEvidenceProps) {
  return (
    <div className="evidence" id={`evidence-${topic.id}`}>
      <div className="evidence__intro">
        <span>OFFICIAL EVIDENCE · CHECKED 19 DEC 2026</span>
        <span>
          {topic.inclusionCount}/{EXAM_CODES.length} listed · {topic.verified2027Count} verified 2027 ·{' '}
          {topic.includedInProvisional.length} provisional 2026
        </span>
      </div>
      <ul className="evidence__list">
        {EXAM_CODES.map((code) => {
          const coverage = topic.coverage[code];
          const source = coverage.source;
          return (
            <li key={code} className={`evidence__row evidence__row--${coverage.status}`}>
              <div className="evidence__exam">
                <strong>{code}</strong>
                <span className={`evidence-status evidence-status--${coverage.status}`}>{STATUS_LABEL[coverage.status]}</span>
              </div>
              <p className="evidence__text">{coverage.evidence}</p>
              <div className="evidence__source">
                <span className="evidence__edition">
                  {source.edition} edition · {source.status === 'verified-2027' ? 'Verified 2027' : 'Provisional 2026 check'}
                </span>
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.title}
                  <ExternalLink width={12} height={12} />
                </a>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="evidence__note">
        “Not listed” means no explicit match was found in that official document; it is not a claim that the topic can
        never appear. {joinExamNames(orbitData.meta.verification.provisional2026)} rows use the latest official 2026
        editions because topic-wise 2027 syllabuses were not yet published.
      </p>
    </div>
  );
}
