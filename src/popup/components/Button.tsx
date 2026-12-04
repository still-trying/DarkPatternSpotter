import type { ReactNode } from 'react';

interface ButtonProps {
  variant?: 'primary' | 'quiet';
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'quiet',
  onClick,
  disabled = false,
  children,
}: ButtonProps): React.JSX.Element {
  return (
    <button type="button" className={`btn btn-${variant}`} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}
