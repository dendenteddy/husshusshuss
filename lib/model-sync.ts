/** Turns the model's input and plan into the website's orders, drivers and routes. */
import type { Driver, Order, Slot, State } from './types';

type Row = Record<string, any>;
export type ModelData = { version: string; error: string; input: Row | null; plan: Row | null };

const pad = (n: number) => String(n).padStart(2, '0');

export function fromModel({ version, input, plan }: ModelData): Partial<State> | null {
  if (!input || !plan) return null;
  const users: Row[] = input.users ?? [];
  // Driver IDs follow the website's login IDs: D-101, D-102, ...
  const driverIds = new Map<string, string>(input.driver_shifts.map((s: Row, i: number) => [s.driver_id, `D-${101 + i}`]));

  const drivers: Driver[] = input.driver_shifts.map((s: Row, i: number) => {
    const v: Row = input.vehicles.find((x: Row) => x.id === s.vehicle_id) ?? {};
    return {
      id: driverIds.get(s.driver_id)!,
      pin: '1234',
      name: users.find((u) => u.id === s.driver_id)?.name ?? s.driver_id,
      phone: '',
      vehicle: `${v.max_box_capacity ?? '?'}-box truck`,
      plate: v.plate_number ?? '',
      route: ((i % 4) + 1) as Driver['route'],
      maxHours: Number(s.max_hours ?? 8),
      clockedInAt: s.status === 'active' ? s.clock_in_at ?? null : null,
      shiftLog: [],
      delayMin: 0,
      routeSentAt: null,
      plannedMin: plan.routes.find((r: Row) => r.driver_id === s.driver_id)?.estimated_duration_min,
      lat: s.current_lat ?? undefined,
      lng: s.current_lng ?? undefined,
    };
  });

  // Fit all dropoff coordinates into the schematic map (0-100).
  const lats: number[] = input.orders.map((o: Row) => o.dropoff_lat).filter((n: unknown) => typeof n === 'number');
  const lngs: number[] = input.orders.map((o: Row) => o.dropoff_lng).filter((n: unknown) => typeof n === 'number');
  const scale = (n: number, all: number[]) => 10 + (80 * (n - Math.min(...all))) / (Math.max(...all) - Math.min(...all) || 1);

  const routes: Record<string, string[]> = Object.fromEntries(drivers.map((d) => [d.id, []]));
  const assigned = new Map<string, string>();
  for (const r of plan.routes) {
    const driverId = driverIds.get(r.driver_id);
    if (!driverId) continue;
    plan.route_stops
      .filter((s: Row) => s.route_id === r.id && s.stop_type === 'dropoff')
      .sort((a: Row, b: Row) => a.sequence_number - b.sequence_number)
      .forEach((s: Row) => {
        const code = s._tracking_code ?? s.order_id;
        routes[driverId].push(code);
        assigned.set(code, driverId);
      });
  }

  let planDate: string | undefined;
  const orders: Order[] = input.orders.map((o: Row) => {
    const id: string = o.tracking_code ?? o.id;
    const due = new Date(o.deadline_at);
    const date = `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}`;
    planDate ??= date;
    const driverId = assigned.get(id) ?? null;
    const from = o.pickup_address ?? 'Pickup';
    const to = o.dropoff_address ?? 'Dropoff';
    return {
      id,
      createdAt: new Date().toISOString(),
      channel: 'manual',
      sender: { name: from, address: from, phone: '' },
      recipient: { name: to, address: to, phone: '' },
      size: '80',
      pieces: o.box_count,
      contents: `${o.box_count} boxes`,
      pickupDate: date,
      pickupSlot: '09:00–12:00',
      deliverDate: date,
      // The website reads the deadline from the end of the slot.
      deliverSlot: `09:00–${pad(due.getHours())}:${pad(due.getMinutes())}` as Slot,
      status: driverId ? 'scheduled' : 'received',
      driverId,
      history: [{ at: new Date().toISOString(), text: 'Loaded from data file' }],
      lat: o.dropoff_lat ?? undefined,
      lng: o.dropoff_lng ?? undefined,
      x: typeof o.dropoff_lng === 'number' ? scale(o.dropoff_lng, lngs) : 50,
      y: typeof o.dropoff_lat === 'number' ? 100 - scale(o.dropoff_lat, lats) : 50,
    };
  });

  const seq = Math.max(0, ...orders.map((o) => Number(o.id.slice(3)) || 0)) + 1;
  return { orders, drivers, routes, seq, planVersion: version, planDate };
}
