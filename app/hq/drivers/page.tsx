'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { HqNav } from '@/components/HqNav';
import { Chip } from '@/components/StatusChip';
import { useStore } from '@/lib/store';
import type { Driver, Order } from '@/lib/types';

type DriverStatus = 'En route' | 'Active' | 'Delayed' | 'Inactive';
const TONE = { 'En route': 'brand', Active: 'ok', Delayed: 'warn', Inactive: 'neutral' } as const;

function statusOf(d: Driver, stops: Order[]): DriverStatus {
  if (!d.clockedInAt) return 'Inactive';
  if (d.delayMin > 0) return 'Delayed';
  return stops.some((o) => o.status === 'on_route') ? 'En route' : 'Active';
}

const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const hm = (min: number) => `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m`;

export default function DriversPage() {
  const router = useRouter();
  const { state, ready } = useStore();

  useEffect(() => {
    if (ready && !state.session.hq) router.replace('/hq/login');
  }, [ready, state.session.hq, router]);

  if (!ready || !state.session.hq) return null;

  const byId = new Map(state.orders.map((o) => [o.id, o]));
  const rows = state.drivers.map((d) => {
    const stops = (state.routes[d.id] || []).map((id) => byId.get(id)!).filter(Boolean);
    const startsLater = !!d.clockedInAt && new Date(d.clockedInAt).getTime() > Date.now();
    return {
      d,
      stops,
      startsLater,
      status: statusOf(d, stops),
      hours: d.clockedInAt && !startsLater ? (Date.now() - new Date(d.clockedInAt).getTime()) / 3600e3 : 0,
      done: stops.filter((o) => o.status === 'delivered' || o.status === 'failed').length,
      next: stops.find((o) => o.status !== 'delivered' && o.status !== 'failed'),
    };
  });

  return (
    <div className="flex min-h-screen flex-wrap bg-paper">
      <HqNav page="drivers" />
      <main className="min-w-0 flex-[999_1_560px] p-4 lg:p-8">
        <h1 className="font-display text-title">Drivers</h1>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {(Object.keys(TONE) as DriverStatus[]).map((s) => (
            <div key={s} className="rounded-md border border-line bg-surface p-4">
              <p className="text-label text-muted">{s}</p>
              <p className="font-mono text-data-xl tabular">{rows.filter((r) => r.status === s).length}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 overflow-x-auto rounded-md border border-line bg-surface">
          <table className="w-full min-w-[680px] text-left">
            <thead className="bg-sunken text-label text-muted">
              <tr>
                {['Driver', 'Truck', 'Status', 'Hours on shift', 'Planned route', 'Stops done', 'Next stop'].map((h) => (
                  <th key={h} scope="col" className="px-4 py-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ d, stops, startsLater, status, hours, done, next }) => (
                <tr key={d.id} className="border-t border-line">
                  <th scope="row" className="px-4 py-3 text-body font-semibold">
                    {d.name}
                    <span className="block font-mono text-caption font-normal text-muted">{d.id}</span>
                  </th>
                  <td className="px-4 py-3 text-body">
                    <span className="font-mono text-data">{d.plate}</span>
                    <span className="block text-caption text-muted">{d.vehicle}</span>
                  </td>
                  <td className="px-4 py-3">
                    <Chip tone={TONE[status]}>{status === 'Delayed' ? `Delayed ${d.delayMin} min` : status}</Chip>
                    {startsLater && <span className="mt-1 block text-caption text-muted">Starts {when(d.clockedInAt!)}</span>}
                  </td>
                  <td className="px-4 py-3 font-mono text-data">{hours.toFixed(1)} / {d.maxHours}h</td>
                  <td className="px-4 py-3 font-mono text-data">{d.plannedMin ? hm(d.plannedMin) : '—'}</td>
                  <td className="px-4 py-3 font-mono text-data">{done} / {stops.length}</td>
                  <td className="px-4 py-3 text-body">{next ? next.recipient.name : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
