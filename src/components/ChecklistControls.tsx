import { useEffect, useState, type KeyboardEvent } from 'react';
import { Check } from './Icons';
import { sanitizeCount } from '../lib/stats';
import type { LegacyValue } from '../lib/types';

interface ChecklistControlsProps {
  idPrefix: string;
  value: LegacyValue;
  onChange: (patch: Partial<LegacyValue>) => void;
  variant?: 'chapter' | 'common';
}

export function ChecklistControls({ idPrefix, value, onChange, variant = 'chapter' }: ChecklistControlsProps) {
  const [draft, setDraft] = useState<string>(String(value.pyq));
  const inputId = `pyq-${idPrefix}`;
  const hintId = `pyq-hint-${idPrefix}`;

  // Keep the field in sync with external updates (reset, import, another tab) without
  // fighting the user while they are typing. An empty draft maps to 0.
  useEffect(() => {
    if (draft === '') {
      if (value.pyq !== 0) setDraft(String(value.pyq));
      return;
    }
    const parsed = sanitizeCount(draft);
    if (!Number.isFinite(Number(draft)) || parsed !== value.pyq) {
      setDraft(String(value.pyq));
    }
  }, [value, draft]);

  const handleNumberChange = (raw: string) => {
    if (raw === '') {
      setDraft('');
      onChange({ pyq: 0 });
      return;
    }
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) return;
    setDraft(raw);
    onChange({ pyq: sanitizeCount(num) });
  };

  const handleNumberBlur = () => {
    const normalized = sanitizeCount(draft);
    if (normalized !== value.pyq) onChange({ pyq: normalized });
    setDraft(String(normalized));
  };

  const blockNonIntegerKeys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'e' || event.key === 'E' || event.key === '+' || event.key === '-' || event.key === '.') {
      event.preventDefault();
    }
  };

  return (
    <div className={`checklist checklist--${variant}`}>
      <div className="checklist__group">
        <span className="checklist__label">THEORY</span>
        <label className="check-control">
          <input
            type="checkbox"
            checked={value.theory}
            onChange={(event) => onChange({ theory: event.target.checked })}
            aria-label="Theory completed"
          />
          <span className="checkbox-ui" aria-hidden="true">
            <Check width={13} height={13} />
          </span>
          <span className="check-text">Completed</span>
        </label>
      </div>

      <div className="checklist__group checklist__group--pyq">
        <label className="checklist__label" htmlFor={inputId}>
          PYQ PRACTICE
        </label>
        <div className="pyq-input-row">
          <input
            id={inputId}
            className="pyq-input"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={draft}
            aria-describedby={hintId}
            onChange={(event) => handleNumberChange(event.target.value)}
            onBlur={handleNumberBlur}
            onKeyDown={blockNonIntegerKeys}
          />
          <span id={hintId} className="pyq-input-row__hint">
            Questions solved
          </span>
        </div>
        <label className="check-control check-control--pyq">
          <input
            type="checkbox"
            checked={value.pyqDone}
            onChange={(event) => onChange({ pyqDone: event.target.checked })}
            aria-label="PYQ practice completed"
          />
          <span className="checkbox-ui" aria-hidden="true">
            <Check width={13} height={13} />
          </span>
          <span className="check-text">PYQ practice completed</span>
        </label>
      </div>

      <div className="checklist__group">
        <span className="checklist__label">REVISION</span>
        <label className="check-control">
          <input
            type="checkbox"
            checked={value.revision}
            onChange={(event) => onChange({ revision: event.target.checked })}
            aria-label="Revision completed"
          />
          <span className="checkbox-ui" aria-hidden="true">
            <Check width={13} height={13} />
          </span>
          <span className="check-text">Revision completed</span>
        </label>
      </div>
    </div>
  );
}
