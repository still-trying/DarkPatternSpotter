import type { TabState } from '../../shared/types';
import { verdictText } from '../../shared/report';
import { RiskPill } from './RiskPill';

interface VerdictProps {
  state: TabState;
  count: number;
}

export function Verdict({ state, count }: VerdictProps): React.JSX.Element {
  return (
    <section className="verdict">
      <p className="verdict-line">{verdictText(count)}</p>
      <div className="verdict-meta">
        <RiskPill label={state.riskLabel} />
        <span className="origin">{state.origin}</span>
      </div>
    </section>
  );
}
