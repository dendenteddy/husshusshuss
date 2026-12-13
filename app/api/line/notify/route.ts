import { NextResponse } from 'next/server';
import { hasLine, push, text } from '@/lib/line';
import { lineUserFor } from '@/lib/line-orders';
import { hasRedis } from '@/lib/redis';

export const runtime = 'nodejs';

/**
 * Sends a LINE message to the customer of one LINE order.
 * Only orders that came through the chatbot can be messaged (by their L- reference).
 * TODO: before launch, allow this only for signed-in HQ staff (the demo login is browser-only).
 */
export async function POST(req: Request) {
  if (!hasLine || !hasRedis) return NextResponse.json({ sent: false, reason: 'not connected' });
  const { ref, message } = (await req.json().catch(() => ({}))) as { ref?: string; message?: string };
  if (!ref || !message?.trim()) return NextResponse.json({ sent: false }, { status: 400 });
  const to = await lineUserFor(ref);
  if (!to) return NextResponse.json({ sent: false }, { status: 404 });
  const sent = await push(to, [text(message.trim().slice(0, 2000))]);
  return NextResponse.json({ sent });
}
