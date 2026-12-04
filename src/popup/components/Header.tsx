interface HeaderProps {
  enabled: boolean;
  onToggle: () => void;
}

/** DESIGN.md §13: a lens with a small flag notch. Colours come from the tokens. */
function Logo(): React.JSX.Element {
  return (
    <svg viewBox="0 0 128 128" role="img" aria-label="DarkPatternSpotter">
      <circle cx="54" cy="54" r="34" fill="none" stroke="var(--ink)" strokeWidth="12" />
      <path d="M84 84 L116 116" stroke="var(--ink)" strokeWidth="14" strokeLinecap="round" />
      <path d="M44 38 V72" stroke="var(--lens)" strokeWidth="8" strokeLinecap="round" />
      <path d="M44 38 H70 L62 48 L70 58 H44 Z" fill="var(--lens)" />
    </svg>
  );
}

export function Header({ enabled, onToggle }: HeaderProps): React.JSX.Element {
  return (
    <header className="header">
      <span className="brand">
        <Logo />
        <span className="brand-name">DarkPatternSpotter</span>
      </span>
      <label className="switch">
        <input type="checkbox" role="switch" checked={enabled} onChange={onToggle} />
        <span>{enabled ? 'On' : 'Off'}</span>
      </label>
    </header>
  );
}
