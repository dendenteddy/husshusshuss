'use client';

import { useSearchParams } from 'next/navigation';
import { ButtonLink } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { StatusChip } from '@/components/StatusChip';
import { SIZE_HINT } from '@/components/OrderForm';
import { useStore } from '@/lib/store';
import type { Status } from '@/lib/types';

const STEPS: { status: Status; label: string; text: string }[] = [
  { status: 'received', label: 'Order received', text: 'We have your order.' },
  { status: 'scheduled', label: 'Scheduled', text: 'A driver and route are assigned.' },
  { status: 'on_route', label: 'On route', text: 'Your parcel is on the truck.' },
  { status: 'delivered', label: 'Delivered', text: 'Handed over at the door.' },
];
const RANK: Record<Status, number> = { received: 0, scheduled: 1, on_route: 2, delivered: 3, failed: 2 };

const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export default function Tracking() {
  const id = useSearchParams().get('id');
  const { state, ready } = useStore();
  const o = state.orders.find((x) => x.id === id);
  const driver = state.drivers.find((d) => d.id === o?.driverId);
  const notes = state.messages.filter((m) => m.orderId === id && m.channel !== 'Driver');

  if (!ready) return null;
  if (!o)
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="font-display text-title">We couldn’t find that order</h1>
        <p className="text-body text-muted">Check the link in your LINE chat, or place a new order.</p>
        <ButtonLink href="/order">Start an order</ButtonLink>
      </main>
    );

  const rank = RANK[o.status];
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-2">
          <Logo size={32} />
          <ButtonLink href="/order" variant="ghost" size="sm" icon="chat">
            Back to chat
          </ButtonLink>
        </div>
      </header>

      <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-6">
        <section className="rounded-md bg-ink p-6 text-paper">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-on-accent">
            <Icon name={o.status === 'failed' ? 'alert' : 'check'} size={24} />
          </div>
          <p className="font-mono text-data text-paper/70">{o.id}</p>
          <h1 className="mb-2 font-display text-title">
            {o.status === 'delivered' ? 'Delivered' : o.status === 'failed' ? 'We couldn’t deliver this time' : 'Order confirmed'}
          </h1>
          <p className="text-body text-paper/80">
            {o.status === 'failed'
              ? `Reason: ${o.failReason}. It’s back at our warehouse and we’ll contact you to rebook.`
              : `Deliver by ${fmtDay(o.deliverDate)}, ${o.deliverSlot}. We’ll message you on LINE at every step.`}
          </p>
        </section>

        <section className="rounded-md border border-line bg-surface p-4">
          <h2 className="mb-4 text-heading">Tracking</h2>
          <ol className="flex flex-col">
            {STEPS.map((s, i) => {
              const done = i <= rank && !(o.status === 'failed' && i === 3);
              const now = i === rank && o.status !== 'delivered';
              return (
                <li key={s.status} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${now ? 'border-on-accent bg-accent text-on-accent' : done ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface'}`}>
                      {done && !now && <Icon name="check" size={14} />}
                    </span>
                    {i < STEPS.length - 1 && <span className={`w-0.5 flex-1 ${i < rank ? 'bg-brand' : 'bg-line'}`} />}
                  </div>
                  <div className="pb-4">
                    <p className={`text-body font-semibold ${done ? 'text-ink' : 'text-muted'}`}>{s.label}</p>
                    <p className="text-caption text-muted">{s.text}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          {driver && o.status !== 'delivered' && (
            <p className="rounded-sm bg-sunken px-3 py-2 text-body">
              Driver: <strong>{driver.name}</strong> · {driver.vehicle}
              {driver.delayMin > 0 && <span className="text-warn-fg"> · running about {driver.delayMin} min late</span>}
            </p>
          )}
        </section>

        <section className="rounded-md border border-line bg-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-heading">Order details</h2>
            <StatusChip status={o.status} />
          </div>
          <dl className="grid grid-cols-[96px_1fr] gap-x-3 gap-y-2 text-body">
            <dt className="text-muted">Pickup</dt>
            <dd>{o.sender.name}, {o.sender.address}<br />{fmtDay(o.pickupDate)} · {o.pickupSlot}</dd>
            <dt className="text-muted">Deliver to</dt>
            <dd>{o.recipient.name}, {o.recipient.address}</dd>
            <dt className="text-muted">Package</dt>
            <dd>{o.pieces} × {SIZE_HINT[o.size]} · {o.contents}</dd>
          </dl>
        </section>

        {notes.length > 0 && (
          <section className="rounded-md border border-line bg-surface p-4">
            <h2 className="mb-3 text-heading">Messages sent to you</h2>
            <ul className="flex flex-col gap-2">
              {notes.map((n) => (
                <li key={n.id} className="text-body">
                  <span className="font-mono text-data text-muted">{fmtTime(n.at)} · {n.channel}</span>
                  <br />
                  {n.text}
                </li>
              ))}
            </ul>
          </section>
        )}

        <ButtonLink href="/order" variant="secondary" full>
          Place another order
        </ButtonLink>
      </main>
    </div>
  );
}
