'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Button, IconButton } from '@/components/Button';
import { Input, Select, Textarea } from '@/components/Field';
import { Icon, type IconName } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { Modal } from '@/components/Modal';
import { OrderForm, draftFromOrder, draftToOrder, emptyDraft, validate, type Draft } from '@/components/OrderForm';
import { RouteMap } from '@/components/RouteMap';
import { Chip, StatusChip } from '@/components/StatusChip';
import { useToast } from '@/components/Toast';
import { today } from '@/lib/data';
import { deadlineOf, useStore } from '@/lib/store';
import type { Driver, Order } from '@/lib/types';

const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const fmtDay = (d: string) => (d === today() ? 'Today' : new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
const isOpen = (o: Order) => o.status !== 'delivered' && o.status !== 'failed';

type Filter = 'all' | 'unassigned' | 'active' | 'exceptions' | 'delivered';

export default function Dashboard() {
  const router = useRouter();
  const toast = useToast();
  const store = useStore();
  const { state, ready } = store;

  useEffect(() => {
    if (ready && !state.session.hq) router.replace('/hq/login');
  }, [ready, state.session.hq, router]);

  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [routeTab, setRouteTab] = useState(state.drivers[0]?.id ?? '');
  const [hidden, setHidden] = useState<string[]>([]);
  const [editing, setEditing] = useState<Order | 'new' | null>(null);
  const [notifyFor, setNotifyFor] = useState<Order | null>(null);
  const [msgFor, setMsgFor] = useState<Driver | null>(null);
  const [delayFor, setDelayFor] = useState<Driver | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [photoFor, setPhotoFor] = useState<Order | null>(null);

  const byId = useMemo(() => new Map(state.orders.map((o) => [o.id, o])), [state.orders]);
  const driverName = (id: string | null) => state.drivers.find((d) => d.id === id)?.name ?? '—';
  const now = Date.now();

  const kpis = useMemo(() => {
    const todays = state.orders.filter((o) => o.deliverDate === (state.planDate ?? today()));
    return {
      total: todays.length,
      delivered: todays.filter((o) => o.status === 'delivered').length,
      dueSoon: state.orders.filter((o) => isOpen(o) && deadlineOf(o).getTime() - now < 2 * 3600e3).length,
      unassigned: state.orders.filter((o) => !o.driverId && isOpen(o)).length,
      exceptions: state.orders.filter((o) => o.status === 'failed').length + state.drivers.filter((d) => d.delayMin > 0).length,
      onShift: state.drivers.filter((d) => d.clockedInAt).length,
    };
  }, [state, now]);

  const orders = useMemo(() => {
    const term = q.trim().toLowerCase();
    return state.orders
      .filter((o) =>
        filter === 'all' ? true : filter === 'unassigned' ? !o.driverId && isOpen(o) : filter === 'active' ? o.status === 'scheduled' || o.status === 'on_route' : filter === 'exceptions' ? o.status === 'failed' : o.status === 'delivered',
      )
      .filter((o) => !term || [o.id, o.sender.name, o.recipient.name, o.recipient.address].join(' ').toLowerCase().includes(term))
      .sort((a, b) => deadlineOf(a).getTime() - deadlineOf(b).getTime());
  }, [state.orders, filter, q]);

  const mapRoutes = state.drivers
    .filter((d) => !hidden.includes(d.id))
    .map((d) => {
      const stops = (state.routes[d.id] || []).map((id) => byId.get(id)!).filter(Boolean);
      const next = stops.find(isOpen);
      return {
        color: d.route,
        label: d.id,
        start: d.lat !== undefined && d.lng !== undefined ? { lat: d.lat, lng: d.lng } : undefined,
        stops: stops.map((o) => ({ id: o.id, x: o.x, y: o.y, lat: o.lat, lng: o.lng, done: !isOpen(o), failed: o.status === 'failed', current: o.id === next?.id })),
      };
    });

  if (!ready || !state.session.hq) return null;

  return (
    <div className="flex min-h-screen flex-wrap bg-paper">
      {/* Side nav: stacks on top on narrow screens */}
      <nav aria-label="HQ" className="flex flex-[1_1_220px] flex-col gap-1 border-b border-line bg-surface p-4 lg:max-w-[240px] lg:border-b-0 lg:border-r">
        <div className="mb-4 px-2">
          <Logo size={28} label="HQ" />
        </div>
        <div className="flex flex-wrap gap-1 lg:flex-col">
          <NavItem href="#overview" icon="grid" label="Overview" active />
          <NavItem href="#orders" icon="box" label="Orders" />
          <NavItem href="#routes" icon="route" label="Routes" />
          <NavItem href="#drivers" icon="users" label="Drivers" />
          <NavItem href="/hq/plan" icon="route" label="Pickup plan" />
        </div>
        <div className="mt-auto flex flex-wrap gap-1 pt-4 lg:flex-col">
          <button
            type="button"
            onClick={() => {
              if (!confirmReset) return setConfirmReset(true);
              store.reset();
              setConfirmReset(false);
              toast('Demo data reset', 'info');
            }}
            onBlur={() => setConfirmReset(false)}
            className={`flex min-h-touch items-center gap-2 rounded-md px-3 text-label hover:bg-sunken ${confirmReset ? 'text-danger-fg' : 'text-muted'}`}
          >
            <Icon name="refresh" size={18} /> {confirmReset ? 'Click again to reset' : 'Reset demo data'}
          </button>
          <button type="button" onClick={() => { store.logoutHQ(); router.push('/hq/login'); }} className="flex min-h-touch items-center gap-2 rounded-md px-3 text-label text-muted hover:bg-sunken">
            <Icon name="logout" size={18} /> Sign out
          </button>
        </div>
      </nav>

      <main className="min-w-0 flex-[999_1_560px] p-4 lg:p-8">
        {/* Top bar */}
        <div id="overview" className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-label uppercase text-muted">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <h1 className="font-display text-title">{state.planDate && state.planDate !== today() ? `Deliveries for ${fmtDay(state.planDate)}` : 'Today’s deliveries'}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              icon="users"
              disabled={!kpis.unassigned}
              onClick={() => {
                const n = store.autoAssign();
                toast(`${n || 'All'} order${n === 1 ? '' : 's'} assigned to drivers`);
              }}
            >
              Auto-assign ({kpis.unassigned})
            </Button>
            <Button icon="plus" onClick={() => setEditing('new')}>
              Add order
            </Button>
          </div>
        </div>

        {/* KPIs */}
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Kpi label="Orders" value={String(kpis.total)} />
          <Kpi label="Delivered" value={`${kpis.delivered}/${kpis.total}`} />
          <Kpi label="Due in 2 hours" value={String(kpis.dueSoon)} tone={kpis.dueSoon ? 'accent' : undefined} />
          <Kpi label="Unassigned" value={String(kpis.unassigned)} />
          <Kpi label="Exceptions" value={String(kpis.exceptions)} tone={kpis.exceptions ? 'danger' : undefined} />
        </div>

        {/* Map + drivers */}
        <div className="mb-6 grid gap-4 xl:grid-cols-[3fr_2fr]">
          <section className="flex flex-col overflow-hidden rounded-md border border-line bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <h2 className="text-heading">Live routes</h2>
              <div className="flex flex-wrap gap-2">
                {state.drivers.map((d) => {
                  const on = !hidden.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setHidden((h) => (on ? [...h, d.id] : h.filter((x) => x !== d.id)))}
                      className={`inline-flex min-h-touch items-center gap-2 rounded-full border px-3 text-label ${on ? 'border-line-strong text-ink' : 'border-line text-muted line-through'}`}
                    >
                      <span className="h-3 w-3 rounded-full" style={{ background: `rgb(var(--route-${d.route}))` }} />
                      {d.route} · {d.name.split(' ')[0]}
                    </button>
                  );
                })}
              </div>
            </div>
            <RouteMap routes={mapRoutes} className="min-h-[520px] w-full flex-1" title="Map of today's routes" />
          </section>

          <section id="drivers" className="flex flex-col gap-3">
            <h2 className="text-heading">Drivers on shift ({kpis.onShift}/{state.drivers.length})</h2>
            {state.drivers.map((d) => (
              <DriverCard key={d.id} d={d} stops={(state.routes[d.id] || []).map((id) => byId.get(id)!).filter(Boolean)} onMessage={() => setMsgFor(d)} onDelay={() => setDelayFor(d)} />
            ))}
          </section>
        </div>

        {/* Routes editor */}
        <section id="routes" className="mb-6 rounded-md border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="text-heading">Routes</h2>
            <div role="tablist" className="flex flex-wrap gap-1">
              {state.drivers.map((d) => (
                <button key={d.id} role="tab" type="button" aria-selected={routeTab === d.id} onClick={() => setRouteTab(d.id)} className={`min-h-touch rounded-md px-3 text-label ${routeTab === d.id ? 'bg-brand-tint text-brand' : 'text-muted hover:bg-sunken'}`}>
                  Route {d.route} · {d.name}
                </button>
              ))}
            </div>
          </div>
          <RouteEditor driverId={routeTab} />
        </section>

        {/* Orders */}
        <section id="orders" className="rounded-md border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filter orders">
              {(
                [
                  ['all', 'All'],
                  ['unassigned', 'Unassigned'],
                  ['active', 'Scheduled & on route'],
                  ['exceptions', 'Exceptions'],
                  ['delivered', 'Delivered'],
                ] as [Filter, string][]
              ).map(([k, l]) => (
                <button key={k} role="tab" type="button" aria-selected={filter === k} onClick={() => setFilter(k)} className={`min-h-touch rounded-md px-3 text-label ${filter === k ? 'bg-brand-tint text-brand' : 'text-muted hover:bg-sunken'}`}>
                  {l}
                </button>
              ))}
            </div>
            <label className="flex min-h-touch w-full max-w-xs items-center gap-2 rounded-sm border border-line-strong px-3 focus-within:border-brand">
              <Icon name="search" size={18} className="text-muted" />
              <span className="sr-only">Search orders</span>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ID, customer, address" className="w-full bg-transparent text-body outline-none" />
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-separate border-spacing-0 text-left">
              <thead>
                <tr className="bg-sunken">
                  {['Order', 'Customer (pickup)', 'Deliver to', 'Deadline', 'Driver', 'Status', ''].map((h, i) => (
                    <th key={i} scope="col" className="border-b border-line px-4 py-2 text-label text-muted" style={{ width: ['11%', '18%', '25%', '12%', '16%', '10%', '8%'][i] }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const late = isOpen(o) && deadlineOf(o).getTime() < now;
                  return (
                    <tr key={o.id} className="hover:bg-paper">
                      <th scope="row" className="border-b border-line px-4 py-3 font-mono text-data">
                        {o.id}
                        {o.channel === 'line' && (
                          <span className="mt-1 block">
                            <Chip tone="brand">LINE</Chip>
                          </span>
                        )}
                      </th>
                      <td className="border-b border-line px-4 py-3 text-body">{o.sender.name}</td>
                      <td className="border-b border-line px-4 py-3 text-body">
                        {o.recipient.name}
                        <span className="block text-caption text-muted">{o.recipient.address}</span>
                      </td>
                      <td className="border-b border-line px-4 py-3">
                        <span className={`font-mono text-data ${late ? 'text-danger-fg' : ''}`}>{o.deliverSlot.split('–')[1]}</span>
                        <span className="block text-caption text-muted">{fmtDay(o.deliverDate)}{late ? ' · overdue' : ''}</span>
                      </td>
                      <td className="border-b border-line px-4 py-3">
                        <label className="sr-only" htmlFor={`drv-${o.id}`}>Driver for {o.id}</label>
                        <select
                          id={`drv-${o.id}`}
                          value={o.driverId ?? ''}
                          disabled={!isOpen(o)}
                          onChange={(e) => {
                            store.assignDriver(o.id, e.target.value || null);
                            toast(e.target.value ? `${o.id} assigned to ${driverName(e.target.value)}` : `${o.id} unassigned`);
                          }}
                          className="min-h-touch w-full rounded-sm border border-line-strong bg-surface px-2 text-body disabled:border-line disabled:text-muted"
                        >
                          <option value="">Unassigned</option>
                          {state.drivers.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="border-b border-line px-4 py-3">
                        <StatusChip status={o.status} />
                        {o.failReason && o.status === 'failed' && <span className="mt-1 block text-caption text-muted">{o.failReason}</span>}
                        {o.proofPhoto && (
                          <button type="button" onClick={() => setPhotoFor(o)} className="mt-1 block min-h-touch text-label text-brand underline">
                            Proof photo
                          </button>
                        )}
                      </td>
                      <td className="border-b border-line px-2 py-3">
                        <div className="flex justify-end">
                          <IconButton icon="bell" label={`Message customer about ${o.id}`} onClick={() => setNotifyFor(o)} />
                          <IconButton icon="edit" label={`Edit ${o.id}`} onClick={() => setEditing(o)} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!orders.length && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-body text-muted">
                      No orders match.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <ActivityLog />
      </main>

      <OrderEditor value={editing} onClose={() => setEditing(null)} />
      <NotifyCustomer order={notifyFor} onClose={() => setNotifyFor(null)} />
      <Modal open={!!photoFor} title={`Proof photo · ${photoFor?.id ?? ''}`} onClose={() => setPhotoFor(null)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photoFor?.proofPhoto && <img src={photoFor.proofPhoto} alt={`Driver's photo for ${photoFor.id}`} className="w-full rounded-md" />}
      </Modal>
      <MessageDriver driver={msgFor} onClose={() => setMsgFor(null)} />
      <DelayDriver driver={delayFor} onClose={() => setDelayFor(null)} />
    </div>
  );
}

function NavItem({ href, icon, label, active }: { href: string; icon: IconName; label: string; active?: boolean }) {
  return (
    <Link href={href} className={`flex min-h-touch items-center gap-3 rounded-md px-3 text-body ${active ? 'bg-brand-tint font-semibold text-brand' : 'text-ink hover:bg-sunken'}`}>
      <Icon name={icon} /> {label}
    </Link>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: 'accent' | 'danger' }) {
  return (
    <div className={`rounded-md border p-4 ${tone === 'accent' ? 'border-on-accent bg-accent text-on-accent' : tone === 'danger' ? 'border-line bg-danger-bg text-danger-fg' : 'border-line bg-surface'}`}>
      <p className={`text-label ${tone ? '' : 'text-muted'}`}>{label}</p>
      <p className="font-mono text-data-xl tabular">{value}</p>
    </div>
  );
}

function DriverCard({ d, stops, onMessage, onDelay }: { d: Driver; stops: Order[]; onMessage: () => void; onDelay: () => void }) {
  const done = stops.filter((o) => !isOpen(o)).length;
  const next = stops.find(isOpen);
  const hours = d.clockedInAt ? Math.max(0, (Date.now() - new Date(d.clockedInAt).getTime()) / 3600e3) : 0;
  return (
    <article className="rounded-md border border-line bg-surface p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full font-mono text-data text-white" style={{ background: `rgb(var(--route-${d.route}))` }}>
            {d.route}
          </span>
          <div>
            <h3 className="text-body font-semibold">{d.name}</h3>
            <p className="text-caption text-muted">
              {d.vehicle} · <span className="font-mono">{d.plate}</span>
            </p>
          </div>
        </div>
        {!d.clockedInAt ? <Chip>Off shift</Chip> : d.delayMin > 0 ? <Chip tone="warn">Late {d.delayMin} min</Chip> : <Chip tone="ok">On time</Chip>}
      </div>
      <div className="mb-1 flex justify-between text-caption text-muted">
        <span>
          {done}/{stops.length} stops
        </span>
        <span>{d.clockedInAt ? `On shift ${hours.toFixed(1)}h of ${d.maxHours}h` : 'Not clocked in'}</span>
      </div>
      <div className="mb-3 h-2 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuemin={0} aria-valuemax={stops.length} aria-valuenow={done} aria-label={`${d.name} progress`}>
        <div className="h-full rounded-full bg-brand" style={{ width: `${stops.length ? (done / stops.length) * 100 : 0}%` }} />
      </div>
      {next && (
        <p className="mb-3 text-body">
          Next: <strong>{next.recipient.name}</strong> <span className="font-mono text-data text-muted">by {next.deliverSlot.split('–')[1]}</span>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <a href={`tel:${d.phone}`} className="inline-flex min-h-touch items-center gap-2 rounded-md border border-line-strong px-3 text-label hover:bg-sunken">
          <Icon name="phone" size={16} /> Call
        </a>
        <Button variant="secondary" size="sm" icon="chat" onClick={onMessage}>
          Message
        </Button>
        <Button variant="secondary" size="sm" icon="clock" onClick={onDelay}>
          Report delay
        </Button>
      </div>
    </article>
  );
}

function RouteEditor({ driverId }: { driverId: string }) {
  const { state, moveStop, optimizeRoute, sendRoute } = useStore();
  const toast = useToast();
  const d = state.drivers.find((x) => x.id === driverId);
  const stops = (state.routes[driverId] || []).map((id) => state.orders.find((o) => o.id === id)!).filter(Boolean);
  if (!d) return null;
  return (
    <div className="p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-body text-muted">
          {stops.length} stops ·{' '}
          {d.routeSentAt ? (
            <>
              last sent to driver at <span className="font-mono">{fmtTime(d.routeSentAt)}</span>
            </>
          ) : (
            'not sent yet'
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon="route" onClick={() => { optimizeRoute(driverId); toast(`Route ${d.route} reordered by deadline and distance`); }}>
            Optimize order
          </Button>
          <Button icon="send" onClick={() => { sendRoute(driverId); toast(`Route sent to ${d.name}`); }}>
            Send route to driver
          </Button>
        </div>
      </div>
      <ol className="flex flex-col gap-2">
        {stops.map((o, i) => (
          <li key={o.id} className={`flex items-center gap-3 rounded-sm border border-line px-3 py-2 ${isOpen(o) ? 'bg-surface' : 'bg-paper text-muted'}`}>
            <span className="w-6 text-center font-mono text-data">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-body">
                <span className="font-mono text-data">{o.id}</span> · {o.recipient.name}
              </p>
              <p className="truncate text-caption text-muted">{o.recipient.address}</p>
            </div>
            <span className="hidden font-mono text-data sm:block">{o.deliverSlot}</span>
            <StatusChip status={o.status} />
            <div className="flex">
              <IconButton icon="up" label={`Move ${o.id} up`} disabled={i === 0} onClick={() => moveStop(driverId, o.id, -1)} className="disabled:opacity-30" />
              <IconButton icon="down" label={`Move ${o.id} down`} disabled={i === stops.length - 1} onClick={() => moveStop(driverId, o.id, 1)} className="disabled:opacity-30" />
            </div>
          </li>
        ))}
        {!stops.length && <li className="py-6 text-center text-body text-muted">No stops yet. Assign orders from the table below.</li>}
      </ol>
    </div>
  );
}

function OrderEditor({ value, onClose }: { value: Order | 'new' | null; onClose: () => void }) {
  const { state, createOrder, updateOrder, assignDriver } = useStore();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [driverId, setDriverId] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});

  useEffect(() => {
    if (!value) return;
    setErrors({});
    if (value === 'new') {
      setDraft({ ...emptyDraft(), deliverDate: today() });
      setDriverId('');
    } else {
      setDraft(draftFromOrder(value));
      setDriverId(value.driverId ?? '');
    }
  }, [value]);

  function save() {
    const e = validate(draft);
    setErrors(e);
    if (Object.keys(e).length) return;
    if (value === 'new') {
      const o = createOrder({ ...draftToOrder(draft), channel: 'manual' });
      if (driverId) assignDriver(o.id, driverId);
      toast(`Order ${o.id} added`);
    } else if (value) {
      updateOrder(value.id, { ...draftToOrder(draft), driverId: driverId || null });
      toast(`${value.id} updated`);
    }
    onClose();
  }

  return (
    <Modal
      open={!!value}
      wide
      title={value === 'new' ? 'Add order' : `Edit ${value ? value.id : ''}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>{value === 'new' ? 'Add order' : 'Save changes'}</Button>
        </>
      }
    >
      <OrderForm
        value={draft}
        onChange={setDraft}
        errors={errors}
        extra={
          <Select label="Driver" value={driverId} onChange={(e) => setDriverId(e.target.value)} hint="Leave unassigned to use Auto-assign later.">
            <option value="">Unassigned</option>
            {state.drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} (route {d.route})
              </option>
            ))}
          </Select>
        }
      />
    </Modal>
  );
}

function NotifyCustomer({ order, onClose }: { order: Order | null; onClose: () => void }) {
  const { notify } = useStore();
  const toast = useToast();
  const [channel, setChannel] = useState<'LINE' | 'SMS'>('LINE');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (order) {
      setText(`Your parcel ${order.id} is running about 20 minutes late. New estimate: ${order.deliverSlot}. Sorry for the wait.`);
      setError('');
    }
  }, [order]);
  return (
    <Modal
      open={!!order}
      title={`Message customer · ${order?.id ?? ''}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            icon="send"
            onClick={() => {
              if (!text.trim()) return setError('Write a message.');
              // TODO: LINE Messaging API push message, or SMS provider.
              notify(order!.id, channel, text.trim());
              toast(`${channel} sent to ${order!.sender.name}`);
              onClose();
            }}
          >
            Send {channel}
          </Button>
        </>
      }
    >
      {order && (
        <div className="flex flex-col gap-4">
          <p className="text-body text-muted">
            To {order.sender.name} · <span className="font-mono">{order.sender.phone}</span>
          </p>
          <fieldset className="flex gap-2">
            <legend className="sr-only">Channel</legend>
            {(['LINE', 'SMS'] as const).map((c) => (
              <label key={c} className={`flex min-h-touch cursor-pointer items-center gap-2 rounded-md border px-4 text-label ${channel === c ? 'border-brand bg-brand-tint text-brand' : 'border-line-strong'}`}>
                <input type="radio" name="channel" className="sr-only" checked={channel === c} onChange={() => setChannel(c)} />
                {c}
              </label>
            ))}
          </fieldset>
          <Textarea label="Message" rows={4} value={text} onChange={(e) => setText(e.target.value)} error={error} />
        </div>
      )}
    </Modal>
  );
}

function MessageDriver({ driver, onClose }: { driver: Driver | null; onClose: () => void }) {
  const { messageDriver } = useStore();
  const toast = useToast();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    setText('');
    setError('');
  }, [driver]);
  return (
    <Modal
      open={!!driver}
      title={`Message ${driver?.name ?? ''}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button icon="send" onClick={() => { if (!text.trim()) return setError('Write a message.'); messageDriver(driver!.id, text.trim()); toast(`Sent to ${driver!.name}`); onClose(); }}>
            Send
          </Button>
        </>
      }
    >
      <div className="mb-3 flex flex-wrap gap-2">
        {['Call HQ when you can.', 'Skip the next stop for now.', 'Pick up 1 extra parcel at the depot.'].map((t) => (
          <button key={t} type="button" onClick={() => setText(t)} className="min-h-touch rounded-full border border-line-strong px-3 text-label hover:bg-sunken">
            {t}
          </button>
        ))}
      </div>
      <Textarea label="Message" rows={3} value={text} onChange={(e) => setText(e.target.value)} error={error} />
    </Modal>
  );
}

function DelayDriver({ driver, onClose }: { driver: Driver | null; onClose: () => void }) {
  const { state, setDelay, notify } = useStore();
  const toast = useToast();
  const [min, setMin] = useState('20');
  const [tell, setTell] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    if (driver) {
      setMin(String(driver.delayMin || 20));
      setError('');
    }
  }, [driver]);
  const open = driver ? (state.routes[driver.id] || []).map((id) => state.orders.find((o) => o.id === id)!).filter((o) => o && isOpen(o)) : [];
  return (
    <Modal
      open={!!driver}
      title={`Delay · ${driver?.name ?? ''}`}
      onClose={onClose}
      footer={
        <>
          {driver?.delayMin ? (
            <Button variant="secondary" onClick={() => { setDelay(driver.id, 0); toast(`${driver.name} back on time`); onClose(); }}>
              Clear delay
            </Button>
          ) : null}
          <Button
            onClick={() => {
              const m = Number(min);
              if (!(m > 0 && m <= 240)) return setError('Enter 1 to 240 minutes.');
              setDelay(driver!.id, m);
              if (tell) open.forEach((o) => notify(o.id, 'LINE', `Your parcel ${o.id} is running about ${m} minutes late. Sorry for the wait.`));
              toast(tell ? `Delay saved, ${open.length} customer${open.length === 1 ? '' : 's'} notified on LINE` : 'Delay saved');
              onClose();
            }}
          >
            Save delay
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Input label="Running late by (minutes)" type="number" min={1} max={240} value={min} onChange={(e) => setMin(e.target.value)} error={error} />
        <label className="flex min-h-touch items-center gap-3 text-body">
          <input type="checkbox" checked={tell} onChange={(e) => setTell(e.target.checked)} className="h-5 w-5 accent-[rgb(var(--brand))]" />
          Tell the {open.length} customer{open.length === 1 ? '' : 's'} still waiting, on LINE
        </label>
      </div>
    </Modal>
  );
}

function ActivityLog() {
  const { state } = useStore();
  const items = [...state.messages].reverse().slice(0, 8);
  if (!items.length) return null;
  return (
    <section className="mt-6 rounded-md border border-line bg-surface p-4">
      <h2 className="mb-3 text-heading">Messages</h2>
      <ul className="flex flex-col gap-2">
        {items.map((m) => (
          <li key={m.id} className="flex gap-3 text-body">
            <span className="w-12 flex-none font-mono text-data text-muted">{fmtTime(m.at)}</span>
            <Chip tone={m.channel === 'Driver' ? 'info' : 'brand'}>{m.channel}</Chip>
            <span className="min-w-0">
              <strong>{m.to === 'HQ' ? 'Driver → HQ' : m.channel === 'Driver' ? `To ${state.drivers.find((d) => d.id === m.to)?.name}` : `To ${m.to}`}</strong>: {m.text}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
