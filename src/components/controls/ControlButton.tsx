import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ControlButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
};

export function ControlButton({
  children,
  variant = 'secondary',
  className = '',
  ...props
}: ControlButtonProps) {
  return (
    <button className={`control-button focus-ring ${className}`} data-variant={variant} {...props}>
      {children}
    </button>
  );
}
