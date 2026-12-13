import { NextResponse } from 'next/server';
import { hasRedis } from '@/lib/redis';
import { claimLineOrder, pendingLineOrders } from '@/lib/line-orders';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** LINE orders waiting for HQ. Empty if Redis isn't set up yet. */
export async function GET() {
  if (!hasRedis) return NextResponse.json({ orders: [], connected: false });
  return NextResponse.json({ orders: await pendingLineOrders(), connected: true });
}

/** HQ takes one order. Only the first caller gets { ok: true }. */
export async function POST(req: Request) {
  if (!hasRedis) return NextResponse.json({ ok: false }, { status: 503 });
  const { ref } = (await req.json().catch(() => ({}))) as { ref?: string };
  if (!ref) return NextResponse.json({ ok: false }, { status: 400 });
  return NextResponse.json({ ok: await claimLineOrder(ref) });
}
