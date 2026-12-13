import { STATUS_LABEL, type Status } from '@/lib/types';

const tone: Record<Status, string> = {
  received: 'bg-sunken text-ink',
  scheduled: 'bg-info-bg text-info-fg',
  on_route: 'bg-brand-tint text-brand',
  delivered: 'bg-ok-bg text-ok-fg',
  failed: 'bg-danger-bg text-danger-fg',
};

export function StatusChip({ status }: { status: Status }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-label ${tone[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function Chip({ tone: t = 'neutral', children }: { tone?: 'neutral' | 'ok' | 'warn' | 'danger' | 'info' | 'brand'; children: React.ReactNode }) {
  const map = {
    neutral: 'bg-sunken text-ink',
    ok: 'bg-ok-bg text-ok-fg',
    warn: 'bg-warn-bg text-warn-fg',
    danger: 'bg-danger-bg text-danger-fg',
    info: 'bg-info-bg text-info-fg',
    brand: 'bg-brand-tint text-brand',
  };
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-label ${map[t]}`}>{children}</span>;
}
