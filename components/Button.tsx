import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'line' | 'ok';
type Size = 'sm' | 'md' | 'lg';

const base =
  'inline-flex items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 select-none';
const variants: Record<Variant, string> = {
  primary: 'bg-brand text-on-brand hover:bg-brand/90',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
  ghost: 'text-ink hover:bg-sunken',
  danger: 'border border-danger-fg bg-surface text-danger-fg hover:bg-danger-bg',
  // LINE sign-in. Darker than LINE's own green so white text passes 4.5:1.
  line: 'bg-[#00843B] text-white hover:bg-[#00752F]',
  ok: 'bg-ok-fg text-white hover:bg-ok-fg/90',
};
const sizes: Record<Size, string> = {
  sm: 'min-h-touch px-3 text-label',
  md: 'min-h-touch px-4 text-body',
  lg: 'min-h-touch-driver px-6 text-body-lg',
};

type Common = { variant?: Variant; size?: Size; icon?: IconName; full?: boolean; children?: ReactNode; className?: string };

export function Button({ variant = 'primary', size = 'md', icon, full, children, className = '', ...rest }: Common & ComponentProps<'button'>) {
  return (
    <button type="button" className={`${base} ${variants[variant]} ${sizes[size]} ${full ? 'w-full' : ''} ${className}`} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export function ButtonLink({ variant = 'primary', size = 'md', icon, full, children, className = '', href, ...rest }: Common & { href: string } & Omit<ComponentProps<'a'>, 'href'>) {
  return (
    <Link href={href} className={`${base} ${variants[variant]} ${sizes[size]} ${full ? 'w-full' : ''} ${className}`} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </Link>
  );
}

export function IconButton({ icon, label, className = '', size = 'md', ...rest }: { icon: IconName; label: string; size?: 'md' | 'lg' } & ComponentProps<'button'>) {
  return (
    <button type="button" aria-label={label} title={label} className={`inline-flex items-center justify-center rounded-md text-ink hover:bg-sunken ${size === 'lg' ? 'h-14 w-14' : 'h-11 w-11'} ${className}`} {...rest}>
      <Icon name={icon} size={size === 'lg' ? 24 : 20} />
    </button>
  );
}
