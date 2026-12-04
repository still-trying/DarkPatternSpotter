import type { RiskLabel } from '../../shared/types';

interface RiskPillProps {
  label: RiskLabel;
}

export function RiskPill({ label }: RiskPillProps): React.JSX.Element {
  return <span className={`pill pill-${label}`}>{label}</span>;
}
