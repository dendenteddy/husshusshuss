// Server-only. Orders placed through the LINE chatbot wait here until HQ picks them up.
// The HQ dashboard keeps its data in the browser (see lib/store.tsx), so it polls
// /api/line/orders, claims each new order once and adds it to its own list.
import { redis } from './redis';
import type { NewOrder } from './store';

export type LineOrder = {
  ref: string; // L-1001, shown to the customer until HQ gives the TT- number
  lineUserId: string;
  createdAt: string;
  order: NewOrder;
};

const ORDERS = 'line:orders'; // hash ref -> LineOrder
const CLAIMED = 'line:claimed'; // hash ref -> time HQ took it

export async function saveLineOrder(lineUserId: string, order: NewOrder): Promise<LineOrder> {
  const n = await redis.incr('line:seq');
  const saved: LineOrder = { ref: `L-${1000 + n}`, lineUserId, createdAt: new Date().toISOString(), order };
  await redis.hset(ORDERS, { [saved.ref]: saved });
  return saved;
}

/** LINE orders HQ hasn't taken yet, oldest first. */
export async function pendingLineOrders(): Promise<LineOrder[]> {
  const [all, claimed] = await Promise.all([
    redis.hgetall<Record<string, LineOrder>>(ORDERS),
    redis.hgetall<Record<string, string>>(CLAIMED),
  ]);
  return Object.values(all ?? {})
    .filter((o) => !claimed?.[o.ref])
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** True only for the first HQ screen that asks, so an order is never added twice. */
export async function claimLineOrder(ref: string): Promise<boolean> {
  return (await redis.hsetnx(CLAIMED, ref, new Date().toISOString())) === 1;
}

export async function lineUserFor(ref: string): Promise<string | null> {
  return (await redis.hget<LineOrder>(ORDERS, ref))?.lineUserId ?? null;
}
