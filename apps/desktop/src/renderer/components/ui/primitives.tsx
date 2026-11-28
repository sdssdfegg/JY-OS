/** JY-OS base primitives: Button, IconButton, Badge. Token-driven, no hard-coded colors. */
import * as React from 'react';
import type { LucideIcon } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const variantClass: Record<Variant, string> = {
  primary: 'bg-jy-brand text-jy-text-on-brand border border-jy-brand hover:bg-jy-brand-strong active:bg-jy-brand-strong',
  secondary: 'bg-jy-surface text-jy-text border border-jy-border hover:bg-jy-surface-2 active:bg-jy-surface-3',
  ghost: 'bg-transparent text-jy-text-secondary border border-transparent hover:bg-jy-surface-2 hover:text-jy-text active:bg-jy-surface-3',
  danger: 'bg-jy-danger text-jy-danger-foreground border border-jy-danger hover:opacity-90 active:opacity-80'
};
const sizeClass: Record<Size, string> = {
  sm: 'h-7 px-2.5 text-xs gap-1',
  md: 'h-8 px-3 text-sm gap-1.5',
  lg: 'h-9 px-4 text-sm gap-2'
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  loading?: boolean;
}
export function Button({ variant = 'secondary', size = 'md', icon: Icon, loading, children, className = '', disabled, ...rest }: ButtonProps) {
  const base = 'inline-flex items-center justify-center rounded-jy-md font-medium select-none transition-[background-color,color,opacity] duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jy-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-jy-bg disabled:opacity-45 disabled:pointer-events-none';
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${base} ${variantClass[variant]} ${sizeClass[size]} ${className}`}
    >
      {loading ? <span className="size-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden /> : Icon ? <Icon size={size === 'sm' ? 14 : 16} aria-hidden /> : null}
      {children}
    </button>
  );
}

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon: LucideIcon;
  size?: Size;
  variant?: Variant;
}
export function IconButton({ label, icon: Icon, size = 'md', variant = 'ghost', className = '', ...rest }: IconButtonProps) {
  const base = 'inline-flex items-center justify-center rounded-jy-md transition-[background-color,color] duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jy-focus-ring disabled:opacity-45 disabled:pointer-events-none';
  const box = size === 'sm' ? 'size-7' : size === 'lg' ? 'size-9' : 'size-8';
  return <button type="button" aria-label={label} title={label} {...rest} className={`${base} ${box} ${variantClass[variant]} ${className}`}><Icon size={size === 'sm' ? 14 : 16} aria-hidden /></button>;
}

type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';
const badgeTone: Record<BadgeTone, string> = {
  neutral: 'bg-jy-surface-3 text-jy-text-secondary border-jy-border',
  brand: 'bg-jy-brand-soft text-jy-brand-strong border-jy-brand',
  success: 'bg-jy-surface-2 text-jy-success-text border-jy-success',
  warning: 'bg-jy-surface-2 text-jy-warning-text border-jy-warning',
  danger: 'bg-jy-surface-2 text-jy-danger-text border-jy-danger'
};
export function Badge({ tone = 'neutral', children, className = '' }: { tone?: BadgeTone; children: React.ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-jy-pill border px-2 py-0.5 text-jy-xs font-medium ${badgeTone[tone]} ${className}`}>{children}</span>;
}
