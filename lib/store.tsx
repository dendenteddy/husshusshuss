'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEPOT, placeFor, seedState } from './data';
import { fromModel } from './model-sync';
import type { Driver, Order, Party, Size, Slot, State, Channel, Message } from './types';
import { supabase, isSupabase } from './supabase';

/**
 * Demo data layer. State lives in the browser (localStorage) and syncs between tabs,
 * so you can place an order as a customer, see it on the HQ dashboard and deliver it
 * as a driver. Each action below is where a real API call goes (order database,
 * LINE Messaging API, routing service, driver status).
 */

const KEY = 'trucktrack-demo-v1';

export type NewOrder = {
  channel: Channel;
  sender: Party;
  recipient: Party;
  size: Size;
  pieces: number;
  contents: string;
  pickupDate: string;
  pickupSlot: Slot;
  deliverDate: string;
  deliverSlot: Slot;
  /** Reference of an order placed through the real LINE chatbot (see app/api/line). */
  lineRef?: string;
};

type Actions = {
  createOrder: (o: NewOrder) => Order;
  updateOrder: (id: string, patch: Partial<NewOrder> & { driverId?: string | null }) => void;
  assignDriver: (orderId: string, driverId: string | null) => void;
  autoAssign: () => number;
  moveStop: (driverId: string, orderId: string, dir: -1 | 1) => void;
  optimizeRoute: (driverId: string) => void;
  sendRoute: (driverId: string) => void;
  notify: (orderId: string, channel: 'LINE' | 'SMS', text: string) => void;
  messageDriver: (driverId: string, text: string) => void;
  setDelay: (driverId: string, min: number) => void;
  loginHQ: (email: string) => void;
  logoutHQ: () => void;
  loginDriver: (id: string) => void;
  logoutDriver: () => void;
  clockIn: (driverId: string) => void;
  clockOut: (driverId: string) => void;
  startRoute: (driverId: string) => void;
  markDelivered: (orderId: string, proofPhoto?: string) => void;
  markFailed: (orderId: string, reason: string, proofPhoto?: string) => void;
  reset: () => void;
};

type Ctx = { state: State; ready: boolean } & Actions;
const StoreContext = createContext<Ctx | null>(null);

const nowIso = () => new Date().toISOString();
const uid = () => Math.random().toString(36).slice(2, 10);
const slotEnd = (slot: Slot) => slot.split('–')[1];

export function deadlineOf(o: Order) {
  return new Date(`${o.deliverDate}T${slotEnd(o.deliverSlot)}:00`);
}

function log(o: Order, text: string): Order {
  return { ...o, history: [...o.history, { at: nowIso(), text }] };
}

const RECEIVED_FROM: Record<Channel, string> = {
  photo: 'via LINE',
  type: 'via LINE',
  call: 'via LINE',
  form: 'via LINE',
  manual: 'added by HQ',
  line: 'via the LINE chatbot',
};

/**
 * Sends a real LINE message for orders that came through the LINE chatbot.
 * Orders from the demo chat have no LINE account behind them, so nothing is sent.
 */
function sendLine(o: Order | undefined, message: string) {
  if (!o?.lineRef) return;
  fetch('/api/line/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref: o.lineRef, message }),
  }).catch(() => {});
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(seedState);
  const [ready, setReady] = useState(false);
  const skipSave = useRef(true);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Load saved state after mount, and follow changes from other tabs.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setState(JSON.parse(raw));
    } catch {}
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue) {
        skipSave.current = true;
        setState(JSON.parse(e.newValue));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
  }, [state, ready]);

  // Load the model's data, and again whenever data/my_input.json changes (local development).
  useEffect(() => {
    if (!ready) return;
    const sync = async () => {
      try {
        const data = await (await fetch('/api/plan', { cache: 'no-store' })).json();
        if (!data || data.error || data.version === stateRef.current.planVersion) return;
        const next = fromModel(data);
        if (next) setState((s) => ({ ...s, ...keepLineOrders(s, next) }));
      } catch {} // keep what is on screen and try again
    };
    sync();
    const id = setInterval(sync, 3000);
    return () => clearInterval(id);
  }, [ready]);

  const set = useCallback((fn: (s: State) => State) => setState((s) => fn(s)), []);
  const patchOrder = (s: State, id: string, fn: (o: Order) => Order): State => ({
    ...s,
    orders: s.orders.map((o) => (o.id === id ? fn(o) : o)),
  });
  const patchDriver = (s: State, id: string, fn: (d: Driver) => Driver): State => ({
    ...s,
    drivers: s.drivers.map((d) => (d.id === id ? fn(d) : d)),
  });
  const actions: Actions = useMemo(() => {
    const a: Actions = {
      createOrder: (n) => {
        // Number from the latest state (ref), so the caller gets the order back straight away.
        const s0 = stateRef.current;
        const id = `TT-${Math.max(s0.seq, ...s0.orders.map((o) => Number(o.id.slice(3)) + 1))}`;
        const created: Order = {
          ...n,
          id,
          createdAt: nowIso(),
          status: 'received',
          driverId: null,
          history: [{ at: nowIso(), text: `Order received (${RECEIVED_FROM[n.channel]}${n.lineRef ? `, ref ${n.lineRef}` : ''})` }],
          ...placeFor(n.recipient.address),
        };
        set((s) => ({ ...s, seq: Number(id.slice(3)) + 1, orders: [...s.orders, created] }));
        return created;
      },
      updateOrder: (id, patch) =>
        set((s) => {
          const { driverId, ...rest } = patch;
          let next = patchOrder(s, id, (o) => {
            const r = { ...o, ...rest };
            if (rest.recipient) Object.assign(r, placeFor(rest.recipient.address));
            return log(r, 'Order details edited by HQ');
          });
          if (driverId !== undefined) next = assignIn(next, id, driverId);
          return next;
        }),
      assignDriver: (orderId, driverId) => set((s) => assignIn(s, orderId, driverId)),
      autoAssign: () => {
        let count = 0;
        set((s) => {
          let next = s;
          for (const o of s.orders.filter((o) => o.status === 'received' && !o.driverId)) {
            const onShift = next.drivers.filter((d) => d.clockedInAt);
            const pool = onShift.length ? onShift : next.drivers;
            const target = [...pool].sort(
              (x, y) =>
                (next.routes[x.id] || []).filter((id) => openStop(next, id)).length -
                (next.routes[y.id] || []).filter((id) => openStop(next, id)).length,
            )[0];
            next = assignIn(next, o.id, target.id);
            count++;
          }
          return next;
        });
        return count;
      },
      moveStop: (driverId, orderId, dir) =>
        set((s) => {
          const list = [...(s.routes[driverId] || [])];
          const i = list.indexOf(orderId);
          const j = i + dir;
          if (i < 0 || j < 0 || j >= list.length) return s;
          [list[i], list[j]] = [list[j], list[i]];
          return { ...s, routes: { ...s.routes, [driverId]: list } };
        }),
      optimizeRoute: (driverId) =>
        set((s) => {
          // Placeholder routing: done stops first, then open stops by delivery window,
          // nearest-neighbour from the depot within each window. Swap in your routing algorithm here.
          const ids = s.routes[driverId] || [];
          const byId = new Map(s.orders.map((o) => [o.id, o]));
          const done = ids.filter((id) => !openStop(s, id));
          const open = ids.filter((id) => openStop(s, id)).map((id) => byId.get(id)!);
          const ordered: Order[] = [];
          let pos = { x: DEPOT.x, y: DEPOT.y };
          const windows = Array.from(new Set(open.map((o) => o.deliverSlot))).sort();
          for (const w of windows) {
            const left = open.filter((o) => o.deliverSlot === w);
            while (left.length) {
              left.sort((p, q) => Math.hypot(p.x - pos.x, p.y - pos.y) - Math.hypot(q.x - pos.x, q.y - pos.y));
              const n = left.shift()!;
              ordered.push(n);
              pos = n;
            }
          }
          return { ...s, routes: { ...s.routes, [driverId]: [...done, ...ordered.map((o) => o.id)] } };
        }),
      sendRoute: (driverId) =>
        set((s) => ({
          ...patchDriver(s, driverId, (d) => ({ ...d, routeSentAt: nowIso() })),
          messages: [...s.messages, { id: uid(), orderId: '', channel: 'Driver', to: driverId, text: 'Your route was updated by HQ.', at: nowIso() }],
        })),
      notify: (orderId, channel, text) => {
        if (channel === 'LINE') sendLine(stateRef.current.orders.find((x) => x.id === orderId), text);
        set((s) => {
          const o = s.orders.find((x) => x.id === orderId);
          if (!o) return s;
          const next = patchOrder(s, orderId, (x) => log(x, `${channel} sent to customer: "${text}"`));
          return { ...next, messages: [...s.messages, { id: uid(), orderId, channel, to: o.sender.name, text, at: nowIso() }] };
        });
      },
      messageDriver: (driverId, text) =>
        set((s) => ({ ...s, messages: [...s.messages, { id: uid(), orderId: '', channel: 'Driver', to: driverId, text, at: nowIso() }] })),
      setDelay: (driverId, min) => set((s) => patchDriver(s, driverId, (d) => ({ ...d, delayMin: min }))),
      loginHQ: (email) => set((s) => ({ ...s, session: { ...s.session, hq: email } })),
      logoutHQ: () => set((s) => ({ ...s, session: { ...s.session, hq: null } })),
      loginDriver: (id) => set((s) => ({ ...s, session: { ...s.session, driver: id } })),
      logoutDriver: () => set((s) => ({ ...s, session: { ...s.session, driver: null } })),
      clockIn: (id) =>
        set((s) =>
          patchDriver(s, id, (d) => ({ ...d, clockedInAt: nowIso(), shiftLog: [...d.shiftLog, { in: nowIso(), out: null }] })),
        ),
      clockOut: (id) =>
        set((s) =>
          patchDriver(s, id, (d) => ({
            ...d,
            clockedInAt: null,
            shiftLog: d.shiftLog.map((x, i) => (i === d.shiftLog.length - 1 && !x.out ? { ...x, out: nowIso() } : x)),
          })),
        ),
      startRoute: (id) =>
        set((s) => {
          let next = s;
          for (const oid of s.routes[id] || []) {
            const o = next.orders.find((x) => x.id === oid);
            if (o && o.status === 'scheduled') next = patchOrder(next, oid, (x) => log({ ...x, status: 'on_route' }, 'Out for delivery'));
          }
          return next;
        }),
      markDelivered: (orderId, proofPhoto) => {
        const text = `Your parcel ${orderId} was delivered.`;
        sendLine(stateRef.current.orders.find((x) => x.id === orderId), text);
        set((s) => {
          const o = s.orders.find((x) => x.id === orderId);
          const next = patchOrder(s, orderId, (x) =>
            log({ ...x, status: 'delivered', deliveredAt: nowIso(), failReason: undefined, proofPhoto: proofPhoto ?? x.proofPhoto }, `Delivered (${proofPhoto ? 'photo taken' : 'scanned'} by driver)`),
          );
          return o ? { ...next, messages: [...next.messages, { id: uid(), orderId, channel: 'LINE', to: o.sender.name, text, at: nowIso() }] } : next;
        });
      },
      markFailed: (orderId, reason, proofPhoto) => {
        const text = `We couldn't deliver ${orderId} (${reason}). We'll contact you to rebook.`;
        sendLine(stateRef.current.orders.find((x) => x.id === orderId), text);
        set((s) => {
          const o = s.orders.find((x) => x.id === orderId);
          const next = patchOrder(s, orderId, (x) =>
            log({ ...x, status: 'failed', failReason: reason, proofPhoto: proofPhoto ?? x.proofPhoto }, `Couldn't deliver: ${reason}. Returning to warehouse.`),
          );
          return o ? { ...next, messages: [...next.messages, { id: uid(), orderId, channel: 'LINE', to: o.sender.name, text, at: nowIso() }] } : next;
        });
      },
      reset: () => {
        const fresh = seedState();
        setState(fresh);
      },
    };
    return a;
  }, [set]);

  // While HQ is signed in, pick up orders placed through the real LINE chatbot (app/api/line).
  // Each order is claimed once on the server, so two HQ tabs never add it twice.
  const hqSignedIn = ready && !!state.session.hq;
  useEffect(() => {
    if (!hqSignedIn) return;
    let stopped = false;
    const pull = async () => {
      try {
        const res = await fetch('/api/line/orders', { cache: 'no-store' });
        if (!res.ok) return;
        const { orders } = (await res.json()) as { orders: { ref: string; order: NewOrder }[] };
        for (const p of orders) {
          if (stopped || stateRef.current.orders.some((o) => o.lineRef === p.ref)) continue;
          const claim = await fetch('/api/line/orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ref: p.ref }),
          }).then((r) => r.json()).catch(() => ({ ok: false }));
          if (!claim.ok) continue;
          const created = actions.createOrder({ ...p.order, channel: 'line', lineRef: p.ref });
          sendLine(created, `Your order number is ${created.id}. We'll message you here when a driver is on the way.`);
        }
      } catch {
        // offline or Redis not set up: try again on the next round
      }
    };
    pull();
    const id = setInterval(pull, 10000);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [hqSignedIn, actions]);

  return <StoreContext.Provider value={{ state, ready, ...actions }}>{children}</StoreContext.Provider>;
}

/** Keeps real LINE chatbot orders (claimed only once on the server) when the data file reloads. */
function keepLineOrders(s: State, next: Partial<State>): Partial<State> {
  const line = s.orders.filter((o) => o.lineRef);
  return {
    ...next,
    orders: [...(next.orders ?? []), ...line.map((o) => ({ ...o, driverId: null, status: o.status === 'scheduled' ? ('received' as const) : o.status }))],
    // Never go back, so new order numbers don't reuse ones already given to customers.
    seq: Math.max(s.seq, next.seq ?? 0),
  };
}

function openStop(s: State, orderId: string) {
  const o = s.orders.find((x) => x.id === orderId);
  return !!o && o.status !== 'delivered' && o.status !== 'failed';
}

function assignIn(s: State, orderId: string, driverId: string | null): State {
  const routes: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(s.routes)) routes[k] = v.filter((x) => x !== orderId);
  if (driverId) routes[driverId] = [...(routes[driverId] || []), orderId];
  const driver = s.drivers.find((d) => d.id === driverId);
  return {
    ...s,
    routes,
    orders: s.orders.map((o) => {
      if (o.id !== orderId) return o;
      const status = driverId ? (o.status === 'received' ? 'scheduled' : o.status) : o.status === 'scheduled' ? 'received' : o.status;
      return log({ ...o, driverId, status }, driverId ? `Assigned to ${driver?.name}` : 'Unassigned');
    }),
  };
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

/** Stops for a driver, in route order, with their orders. */
export function useRoute(driverId: string | null | undefined) {
  const { state } = useStore();
  return useMemo(() => {
    if (!driverId) return [];
    const byId = new Map(state.orders.map((o) => [o.id, o]));
    return (state.routes[driverId] || []).map((id) => byId.get(id)).filter(Boolean) as Order[];
  }, [state, driverId]);
}
