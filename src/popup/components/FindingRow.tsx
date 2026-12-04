import type { Finding, Severity } from '../../shared/types';
import { CATEGORY_LABEL } from '../../shared/guidelines';

interface FindingRowProps {
  finding: Finding;
  onFocus: () => void;
}

// Severity is encoded by colour, shape and text, never by colour alone (DESIGN.md §6).
const GLYPH: Record<Severity, string> = { high: '▲', medium: '◆', low: '●' };

export function FindingRow({ finding, onFocus }: FindingRowProps): React.JSX.Element {
  return (
    <li className="row-item">
      <button type="button" className="row" onClick={onFocus}>
        <span className={`edge edge-${finding.severity}`} aria-hidden="true" />
        <span className="row-body">
          <span className="row-head">
            <span className={`glyph glyph-${finding.severity}`} aria-hidden="true">
              {GLYPH[finding.severity]}
            </span>{' '}
            {/* The glyph is decorative, so the severity word is repeated for screen readers. */}
            <span className="sr-only">{finding.severity} severity. </span>
            <span className="row-title">{finding.title}</span>
          </span>
          <span className="row-evidence">“{finding.evidence}”</span>
          <span className="row-why">{finding.explanation}</span>
          <span className="row-cat">Resembles: {CATEGORY_LABEL[finding.category]}</span>
        </span>
      </button>
    </li>
  );
}
