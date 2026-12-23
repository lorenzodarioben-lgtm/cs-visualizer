import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ControlButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost';
};

export function ControlButton({
  children,
  variant = 'secondary',
  className = '',
  type = 'button',
  ...props
}: ControlButtonProps) {
  return (
    <button
      className={`button focus-ring ${className}`}
      data-variant={variant}
      type={type}
      {...props}
    >
      {children}
    </button>
  );
}
