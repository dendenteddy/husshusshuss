'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, ButtonLink, IconButton } from '@/components/Button';
import { Textarea } from '@/components/Field';
import { Icon, type IconName } from '@/components/Icon';
import { Mark } from '@/components/Logo';
import { Modal } from '@/components/Modal';
import { RouteMap } from '@/components/RouteMap';
import { DEPOT } from '@/lib/data';
import { StatusChip } from '@/components/StatusChip';
import { useToast } from '@/components/Toast';
import { useRoute, useStore } from '@/lib/store';

const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const ISSUES = ['Traffic delay', 'Vehicle problem', 'Accident', 'Customer issue', 'Other'] as const;

export default function DriverHome() {
  const router = useRouter();
  const toast = useToast();
  const store = useStore();
  const { state, ready } = store;
  const me = state.drivers.find((d) => d.id === state.session.driver);
  const stops = useRoute(me?.id);
  const [issueOpen, setIssueOpen] = useState(false);
  const [clockOutOpen, setClockOutOpen] = useState(false);
  const [navId, setNavId] = useState<string | null>(null);

  useEffect(() => {
    if (ready && !state.session.driver) router.replace('/driver/login');
  }, [ready, state.session.driver, router]);

  if (!ready || !me) return null;

  const open = stops.filter((o) => o.status !== 'delivered' && o.status !== 'failed');
  const done = stops.length - open.length;
  const next = open[0];
  const notStarted = open.some((o) => o.status === 'scheduled');
  const hqMsgs = state.messages.filter((m) => m.channel === 'Driver' && m.to === me.id).slice(-2).reverse();
  const hours = me.clockedInAt ? Math.max(0, (Date.now() - new Date(me.clockedInAt).getTime()) / 3600e3) : 0;
  // Which stop the map shows the way to: the one the driver tapped, else the next stop.
  const navStop = open.find((o) => o.id === navId) ?? next;
  // Driver's position on the demo map: the last finished stop, or the depot. Swap for GPS.
  const lastDone = [...stops].reverse().find((o) => o.status === 'delivered' || o.status === 'failed');
  const here = lastDone ? { x: lastDone.x, y: lastDone.y } : { x: DEPOT.x, y: DEPOT.y };
  const navigate = (id: string) => {
    setNavId(id);
    document.getElementById('route-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="mx-auto min-h-[100dvh] max-w-md bg-paper pb-24">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-surface px-4 py-2">
        <Mark size={32} />
        <div className="flex-1">
          <p className="text-body font-semibold">{me.name}</p>
          <p className="font-mono text-caption text-muted">
            {me.plate} · Route {me.route}
          </p>
        </div>
        <IconButton icon="logout" label="Sign out" onClick={() => { store.logoutDriver(); router.push('/driver/login'); }} />
      </header>

      <main className="flex flex-col gap-4 px-4 pt-4">
        {hqMsgs.map((m) => (
          <p key={m.id} className="flex items-start gap-2 rounded-md bg-info-bg px-4 py-3 text-body text-info-fg">
            <Icon name="bell" className="mt-0.5 flex-none" />
            <span>
              <strong>HQ, {fmtTime(m.at)}:</strong> {m.text}
            </span>
          </p>
        ))}

        {!me.clockedInAt ? (
          <section className="rounded-lg bg-ink p-6 text-paper">
            <p className="mb-1 text-label uppercase text-paper/70">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}</p>
            <h1 className="mb-2 font-display text-title">Ready to start?</h1>
            <p className="mb-6 text-body-lg text-paper/80">
              {stops.length} stops today · {me.vehicle} · max {me.maxHours}h
            </p>
            <button type="button" onClick={() => { store.clockIn(me.id); toast('Clocked in'); }} className="flex min-h-touch-driver w-full items-center justify-center gap-2 rounded-md bg-accent text-body-lg font-semibold text-on-accent">
              <Icon name="clock" /> Clock in
            </button>
          </section>
        ) : (
          <section className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface p-4">
            <div>
              <p className="text-label text-muted">On shift since</p>
              <p className="font-mono text-data">
                {fmtTime(me.clockedInAt)} · {hours.toFixed(1)}h of {me.maxHours}h
              </p>
            </div>
            <Button variant="secondary" onClick={() => setClockOutOpen(true)}>
              Clock out
            </Button>
          </section>
        )}

        {/* Progress + weather */}
        <section className="grid grid-cols-[1fr_auto] items-center gap-4 rounded-md border border-line bg-surface p-4">
          <div>
            <p className="text-label text-muted">Delivered</p>
            <p className="font-mono text-data-xl tabular">
              {done}/{stops.length}
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuemin={0} aria-valuemax={stops.length} aria-valuenow={done} aria-label="Stops done">
              <div className="h-full rounded-full bg-brand" style={{ width: `${stops.length ? (done / stops.length) * 100 : 0}%` }} />
            </div>
          </div>
          <Weather />
        </section>

        <section id="route-map" className="relative overflow-hidden rounded-md border border-line">
          <RouteMap
            className="aspect-[4/3] w-full"
            title={navStop ? `Your route, showing the way to stop ${stops.indexOf(navStop) + 1}` : 'Your route'}
            routes={[{ color: me.route, label: me.id, start: me.lat !== undefined && me.lng !== undefined ? { lat: me.lat, lng: me.lng } : undefined, stops: stops.map((o) => ({ id: o.id, x: o.x, y: o.y, lat: o.lat, lng: o.lng, done: o.status === 'delivered' || o.status === 'failed', failed: o.status === 'failed', current: o.id === next?.id })) }]}
            nav={navStop ? { from: here, toId: navStop.id } : undefined}
          />
          {navStop && (
            <p className="absolute bottom-2 left-2 max-w-[80%] truncate rounded-full bg-brand px-3 py-1 text-label text-on-brand">
              To {stops.indexOf(navStop) + 1} · {navStop.recipient.name}
            </p>
          )}
        </section>

        {me.clockedInAt && notStarted && (
          <Button size="lg" full icon="truck" onClick={() => { store.startRoute(me.id); toast('Route started. Customers get an “on the way” message.'); }}>
            Start route
          </Button>
        )}

        {next ? (
          <section className="rounded-md border-2 border-ink bg-surface p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-label uppercase text-muted">Next stop · {stops.indexOf(next) + 1} of {stops.length}</p>
              <span className="rounded-full bg-accent px-2 py-0.5 font-mono text-data text-on-accent">by {next.deliverSlot.split('–')[1]}</span>
            </div>
            <h2 className="text-heading">{next.recipient.name}</h2>
            <p className="mb-1 text-body-lg">{next.recipient.address}</p>
            <p className="mb-4 text-body text-muted">
              <span className="font-mono">{next.id}</span> · {next.pieces} × {next.size} size · {next.contents}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <NavButton active={navStop?.id === next.id} onClick={() => navigate(next.id)} large />
              <a href={`tel:${next.recipient.phone}`} className="flex min-h-touch-driver items-center justify-center gap-2 rounded-md border border-line-strong text-body-lg font-semibold">
                <Icon name="phone" /> Call
              </a>
            </div>
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(next.recipient.address)}`} target="_blank" rel="noreferrer" className="mt-2 flex min-h-touch items-center justify-center gap-1 text-label text-brand underline">
              Open in Google Maps
            </a>
          </section>
        ) : (
          stops.length > 0 && (
            <section className="rounded-md bg-ok-bg p-4 text-ok-fg">
              <h2 className="text-heading">All stops done</h2>
              <p className="text-body">Head back to the depot and clock out.</p>
            </section>
          )
        )}

        <section>
          <h2 className="mb-2 text-heading">Today’s stops</h2>
          <ol className="flex flex-col gap-2">
            {stops.map((o, i) => {
              const isDone = o.status === 'delivered' || o.status === 'failed';
              return (
                <li key={o.id} className={`flex items-center gap-2 rounded-md border bg-surface pr-2 ${o.id === next?.id ? 'border-ink' : 'border-line'} ${isDone ? 'opacity-70' : ''}`}>
                  <Link href={`/driver/scan?id=${o.id}`} className="flex min-h-touch-driver min-w-0 flex-1 items-center gap-3 px-3 py-2">
                    <span className="w-6 text-center font-mono text-data">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-semibold">{o.recipient.name}</span>
                      <span className="block truncate text-caption text-muted">
                        {o.deliverSlot} · {o.recipient.address}
                      </span>
                    </span>
                    <StatusChip status={o.status} />
                  </Link>
                  {!isDone && <NavButton active={navStop?.id === o.id} onClick={() => navigate(o.id)} />}
                </li>
              );
            })}
          </ol>
        </section>
      </main>

      {/* Thumb bar */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface">
        <div className="mx-auto grid max-w-md grid-cols-[1fr_2fr] gap-2 px-4 py-3">
          <Button variant="secondary" size="lg" icon="alert" onClick={() => setIssueOpen(true)}>
            Issue
          </Button>
          {me.clockedInAt ? (
            <ButtonLink href={next ? `/driver/scan?id=${next.id}&camera=1` : '/driver/scan?camera=1'} size="lg" icon="camera">
              Update status
            </ButtonLink>
          ) : (
            <Button size="lg" icon="camera" disabled title="Clock in first">
              Update status
            </Button>
          )}
        </div>
      </div>

      <IssueModal open={issueOpen} onClose={() => setIssueOpen(false)} driverId={me.id} driverName={me.name} />
      <Modal
        open={clockOutOpen}
        title="Clock out?"
        onClose={() => setClockOutOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setClockOutOpen(false)}>
              Stay on shift
            </Button>
            <Button onClick={() => { store.clockOut(me.id); setClockOutOpen(false); toast(`Clocked out after ${hours.toFixed(1)}h`); }}>Clock out</Button>
          </>
        }
      >
        <p className="text-body-lg">
          {open.length ? `You still have ${open.length} open stop${open.length === 1 ? '' : 's'}. HQ will be told.` : 'All stops are done. Nice work today.'}
        </p>
      </Modal>
    </div>
  );
}

/** Shows the way to this stop on the map above. */
function NavButton({ active, onClick, large }: { active: boolean; onClick: () => void; large?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex min-h-touch-driver flex-none items-center justify-center gap-2 rounded-md border font-semibold ${large ? 'text-body-lg' : 'px-3 text-body'} ${
        active ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface text-ink'
      }`}
    >
      <Icon name="nav" /> {active ? (large ? 'Navigating' : 'Going') : 'Navigate'}
    </button>
  );
}

function IssueModal({ open, onClose, driverId, driverName }: { open: boolean; onClose: () => void; driverId: string; driverName: string }) {
  const { setDelay, messageDriver } = useStore();
  const toast = useToast();
  const [kind, setKind] = useState<(typeof ISSUES)[number] | ''>('');
  const [note, setNote] = useState('');
  const [delay, setDelayMin] = useState(20);
  const [error, setError] = useState('');
  useEffect(() => {
    if (open) {
      setKind('');
      setNote('');
      setError('');
    }
  }, [open]);
  const icons: Record<(typeof ISSUES)[number], IconName> = { 'Traffic delay': 'clock', 'Vehicle problem': 'truck', Accident: 'alert', 'Customer issue': 'users', Other: 'chat' };
  return (
    <Modal
      open={open}
      title="Report an issue"
      onClose={onClose}
      footer={
        <Button
          size="lg"
          full
          onClick={() => {
            if (!kind) return setError('Choose what happened.');
            if (kind === 'Traffic delay') setDelay(driverId, delay);
            // Stored in the shared message log so HQ sees it. TODO: push to HQ in real time.
            messageDriver('HQ', `From ${driverName}: ${kind}${kind === 'Traffic delay' ? `, about ${delay} min late` : ''}${note ? `. ${note}` : ''}`);
            toast('HQ has been told');
            onClose();
          }}
        >
          Send to HQ
        </Button>
      }
    >
      <fieldset className="mb-4 grid grid-cols-2 gap-2">
        <legend className="mb-2 text-label text-ink">What happened?</legend>
        {ISSUES.map((i) => (
          <label key={i} className={`flex min-h-touch-driver cursor-pointer items-center gap-2 rounded-md border px-3 text-body ${kind === i ? 'border-brand bg-brand-tint text-brand' : 'border-line-strong'}`}>
            <input type="radio" name="issue" className="sr-only" checked={kind === i} onChange={() => setKind(i)} />
            <Icon name={icons[i]} /> {i}
          </label>
        ))}
      </fieldset>
      {error && <p className="mb-3 text-caption text-danger-fg">{error}</p>}
      {kind === 'Traffic delay' && (
        <div className="mb-4">
          <p className="mb-2 text-label">About how late?</p>
          <div className="flex gap-2">
            {[10, 20, 30, 60].map((m) => (
              <button key={m} type="button" aria-pressed={delay === m} onClick={() => setDelayMin(m)} className={`min-h-touch-driver flex-1 rounded-md border font-mono text-data ${delay === m ? 'border-brand bg-brand-tint text-brand' : 'border-line-strong'}`}>
                {m}m
              </button>
            ))}
          </div>
        </div>
      )}
      <Textarea label="Note for HQ (optional)" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}

/** Live weather for Sendai from Open-Meteo (free, no key). Swap the coordinates for the driver's GPS. */
function Weather() {
  const [w, setW] = useState<{ t: number; code: number } | null | 'err'>(null);
  useEffect(() => {
    fetch('https://api.open-meteo.com/v1/forecast?latitude=38.27&longitude=140.87&current=temperature_2m,weather_code')
      .then((r) => r.json())
      .then((j) => setW({ t: Math.round(j.current.temperature_2m), code: j.current.weather_code }))
      .catch(() => setW('err'));
  }, []);
  if (w === 'err') return <p className="text-caption text-muted">Weather unavailable</p>;
  if (!w) return <p className="text-caption text-muted">Loading weather…</p>;
  const [icon, label]: [IconName, string] = w.code === 0 ? ['sun', 'Clear'] : w.code < 50 ? ['cloud', 'Cloudy'] : w.code < 70 || (w.code >= 80 && w.code < 90) ? ['rain', 'Rain'] : w.code < 80 ? ['cloud', 'Snow'] : ['rain', 'Storm'];
  return (
    <div className="flex flex-col items-center rounded-md bg-sunken px-4 py-2">
      <Icon name={icon} size={24} />
      <span className="font-mono text-data">{w.t}°C</span>
      <span className="text-caption text-muted">{label}</span>
    </div>
  );
}
