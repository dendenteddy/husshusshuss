import { useId, type ComponentProps, type ReactNode } from 'react';

const control =
  'w-full rounded-sm border bg-surface px-3 min-h-touch text-body text-ink placeholder:text-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/20';

function Wrap({ id, label, error, hint, children, className = '' }: { id: string; label: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-label text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-err`} className="text-caption text-danger-fg">
          {error}
        </p>
      ) : hint ? (
        <p className="text-caption text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

type F = { label: string; error?: string; hint?: string; className?: string };

export function Input({ label, error, hint, className, ...rest }: F & ComponentProps<'input'>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} error={error} hint={hint} className={className}>
      <input id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} className={`${control} ${error ? 'border-danger-fg' : 'border-line-strong'}`} {...rest} />
    </Wrap>
  );
}

export function Select({ label, error, hint, className, children, ...rest }: F & ComponentProps<'select'>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} error={error} hint={hint} className={className}>
      <select id={id} aria-invalid={!!error} className={`${control} ${error ? 'border-danger-fg' : 'border-line-strong'}`} {...rest}>
        {children}
      </select>
    </Wrap>
  );
}

export function Textarea({ label, error, hint, className, ...rest }: F & ComponentProps<'textarea'>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} error={error} hint={hint} className={className}>
      <textarea id={id} aria-invalid={!!error} className={`${control} py-2 ${error ? 'border-danger-fg' : 'border-line-strong'}`} {...rest} />
    </Wrap>
  );
}
