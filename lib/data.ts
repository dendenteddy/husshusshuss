import type { Driver, Order, Party, Size, Slot, State, Status, Channel } from './types';

/** Demo data. Everything here is made up; replace with your database. */

export const DEPOT = { x: 50, y: 52, name: 'TruckTrack depot, Wakabayashi-ku' };

export function today(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Stable fake map position from an address, until real geocoding is connected. */
export function placeFor(address: string) {
  let h = 2166136261;
  for (const ch of address) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const x = 8 + (Math.abs(h) % 84);
  const y = 8 + (Math.abs(h >> 8) % 80);
  return { x, y };
}

const drivers: Driver[] = [
  { id: 'D-101', pin: '1234', name: 'Hiroshi Kato', phone: '090-0000-0101', vehicle: '2t box truck', plate: 'Miyagi 400 A 12-34', route: 1, maxHours: 9, clockedInAt: null, shiftLog: [], delayMin: 0, routeSentAt: null },
  { id: 'D-102', pin: '1234', name: 'Yuki Mori', phone: '090-0000-0102', vehicle: 'Light van', plate: 'Miyagi 480 KA 56-78', route: 2, maxHours: 8, clockedInAt: null, shiftLog: [], delayMin: 0, routeSentAt: null },
  { id: 'D-103', pin: '1234', name: 'Daisuke Abe', phone: '090-0000-0103', vehicle: '2t box truck', plate: 'Miyagi 400 SA 90-12', route: 3, maxHours: 9, clockedInAt: null, shiftLog: [], delayMin: 0, routeSentAt: null },
];

type Seed = [string, string, string, string, Size, string, Slot, Status, string | null, Channel];
// [sender name, sender address, recipient name, recipient address, size, contents, deliver slot, status, driver, channel]
const seeds: Seed[] = [
  ['Tanaka Shoten', '2-4-1 Ichibancho, Aoba-ku, Sendai', 'Kenji Sato', '5-12-3 Nagamachi, Taihaku-ku, Sendai', '80', 'Dry goods', '09:00–12:00', 'delivered', 'D-101', 'photo'],
  ['Tanaka Shoten', '2-4-1 Ichibancho, Aoba-ku, Sendai', 'Mika Ito', '1-8-20 Oroshimachi, Wakabayashi-ku, Sendai', '60', 'Documents', '09:00–12:00', 'delivered', 'D-101', 'photo'],
  ['Kozo Farm', '33 Akiu Yumoto, Taihaku-ku, Sendai', 'Hotel Aoba', '3-1-5 Kokubuncho, Aoba-ku, Sendai', '120', 'Vegetables, keep upright', '12:00–14:00', 'on_route', 'D-101', 'type'],
  ['Kozo Farm', '33 Akiu Yumoto, Taihaku-ku, Sendai', 'Cafe Hoshi', '2-10-8 Tsutsujigaoka, Miyagino-ku, Sendai', '80', 'Vegetables', '14:00–16:00', 'scheduled', 'D-101', 'type'],
  ['Sendai Print Works', '4-6-2 Oroshimachi, Wakabayashi-ku, Sendai', 'Izumi City Hall annex', '2-1-1 Izumichuo, Izumi-ku, Sendai', '100', 'Printed flyers, 4 boxes', '14:00–16:00', 'scheduled', 'D-101', 'call'],
  ['Sendai Print Works', '4-6-2 Oroshimachi, Wakabayashi-ku, Sendai', 'Ryo Suzuki', '1-3-7 Haranomachi, Miyagino-ku, Sendai', '60', 'Business cards', '09:00–12:00', 'delivered', 'D-102', 'form'],
  ['Umi Seafood', '1-1 Shiogama Port, Shiogama', 'Sushi Kaede', '2-5-11 Chuo, Aoba-ku, Sendai', '100', 'Chilled seafood', '12:00–14:00', 'on_route', 'D-102', 'photo'],
  ['Umi Seafood', '1-1 Shiogama Port, Shiogama', 'Aya Takahashi', '6-2-9 Kamisugi, Aoba-ku, Sendai', '60', 'Chilled seafood', '16:00–18:00', 'scheduled', 'D-102', 'photo'],
  ['Mori Hardware', '7-3-1 Nakayama, Aoba-ku, Sendai', 'Kimura Construction', '3-14-2 Fukuromachi, Taihaku-ku, Sendai', '140', 'Tools, heavy', '12:00–14:00', 'failed', 'D-103', 'call'],
  ['Mori Hardware', '7-3-1 Nakayama, Aoba-ku, Sendai', 'Nao Yamada', '1-22-4 Yagiyama, Taihaku-ku, Sendai', '80', 'Paint', '14:00–16:00', 'scheduled', 'D-103', 'type'],
  ['Hana Florist', '1-9-3 Kokubuncho, Aoba-ku, Sendai', 'Grand Hall Izumi', '5-6-1 Izumi Chuo, Izumi-ku, Sendai', '120', 'Flower stands, fragile', '16:00–18:00', 'received', null, 'form'],
  ['Hana Florist', '1-9-3 Kokubuncho, Aoba-ku, Sendai', 'Satomi Ono', '4-3-8 Nishikicho, Aoba-ku, Sendai', '60', 'Bouquet', '18:00–21:00', 'received', null, 'type'],
];

const phone = (i: number) => `090-0000-${String(2000 + i)}`;

export function seedState(): State {
  const t = today();
  const now = new Date().toISOString();
  const orders: Order[] = seeds.map((s, i) => {
    const [sn, sa, rn, ra, size, contents, slot, status, driverId, channel] = s;
    const sender: Party = { name: sn, address: sa, phone: phone(i * 2) };
    const recipient: Party = { name: rn, address: ra, phone: phone(i * 2 + 1) };
    return {
      id: `TT-${24801 + i}`,
      createdAt: now,
      channel,
      sender,
      recipient,
      size,
      pieces: 1,
      contents,
      pickupDate: t,
      pickupSlot: '09:00–12:00',
      deliverDate: t,
      deliverSlot: slot,
      status,
      driverId,
      failReason: status === 'failed' ? 'Not home' : undefined,
      deliveredAt: status === 'delivered' ? now : undefined,
      history: [{ at: now, text: 'Order received' }],
      ...placeFor(ra),
    };
  });
  const routes: Record<string, string[]> = {};
  for (const d of drivers) routes[d.id] = orders.filter((o) => o.driverId === d.id).map((o) => o.id);
  const start = new Date(new Date().setHours(8, 2, 0, 0)).toISOString();
  // Mori and Abe are already on shift; Kato hasn't clocked in yet, so the driver app shows the Clock in step.
  const ds = drivers.map((d) => ({ ...d, shiftLog: [], clockedInAt: d.id === 'D-101' ? null : start }));
  ds[2].delayMin = 25;
  ds.forEach((d) => (d.routeSentAt = now));
  return { orders, drivers: ds, routes, messages: [], session: { hq: null, driver: null }, seq: 24801 + seeds.length };
}
