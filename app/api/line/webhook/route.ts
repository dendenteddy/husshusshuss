import { NextResponse } from 'next/server';
import { redis } from '@/lib/redis';
import { reply, say, text, verifySignature, type LineEvent, type LineMessage, type QuickReplyAction } from '@/lib/line';
import { saveLineOrder } from '@/lib/line-orders';
import type { NewOrder } from '@/lib/store';
import { SIZES, SLOTS, type Size, type Slot } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The real LINE chatbot. It asks the same questions, in the same order, as the
 * demo chat in app/order/OrderChat.tsx, so orders look the same in HQ.
 * Finished orders wait in Redis until the HQ dashboard picks them up (lib/line-orders.ts).
 */

type Draft = {
  senderName: string; senderAddress: string; senderPhone: string;
  pickupDate: string; pickupSlot: Slot | '';
  recipientName: string; recipientAddress: string; recipientPhone: string;
  size: Size | ''; contents: string; deliverDate: string; deliverSlot: Slot | '';
};
type Key = keyof Draft;
type Session = { step: number; draft: Partial<Draft> };

const START = 'Book a pickup';
const START_AGAIN = 'Book another pickup';
const CONFIRM = 'Confirm order';
const RESTART = 'Start over';
const SESSION_TTL = 60 * 60 * 24; // forget unfinished orders after a day
const key = (userId: string) => `line:session:${userId}`;

const KG: Record<Size, number> = { '60': 2, '80': 5, '100': 10, '120': 15, '140': 20, '160': 25 };
const sizeLabel = (s: Size) => `${s} size (≤${KG[s]} kg)`;

/** YYYY-MM-DD in Japan, `offset` days from today. */
function dayJST(offset = 0) {
  return new Date(Date.now() + 9 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);
}
const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00+09:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Tokyo' });
const digits = (v: string) => v.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[^0-9]/g, '');
const DAY_WORDS: Record<string, number> = { today: 0, tomorrow: 1, 'in 2 days': 2 };

type Step = { key: Key; q: string; choices?: () => QuickReplyAction[]; read: (t: string, date?: string, d?: Partial<Draft>) => string | { error: string } };

const notEmpty = (t: string) => (t.trim() ? t.trim() : { error: 'Please send your answer as a text message.' });
const address = (t: string) => (t.trim().length < 6 ? { error: 'Please send the full address, with ward and city.' } : t.trim());
const phone = (t: string) => (digits(t).length >= 10 ? t.trim() : { error: 'That number looks short. Please send 10 or 11 digits.' });
const dayChoices = (field: string) => () => [
  say('Today'),
  say('Tomorrow'),
  say('In 2 days'),
  { type: 'datetimepicker', label: 'Other day', data: field, mode: 'date', initial: dayJST(), min: dayJST() } as QuickReplyAction,
];
const readDay = (t: string, date?: string) => {
  const word = DAY_WORDS[t.trim().toLowerCase()];
  const raw = date ?? (word !== undefined ? dayJST(word) : t.trim().replace(/\//g, '-'));
  const m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return { error: 'Please tap one of the days below.' };
  const d = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  return d < dayJST() ? { error: 'That day has already passed.' } : d;
};
const readSlot = (t: string) => ((SLOTS as readonly string[]).includes(t.trim()) ? t.trim() : { error: 'Please tap one of the times below.' });

const STEPS: Step[] = [
  { key: 'senderName', q: 'Who is sending it? Your name or shop name.', read: notEmpty },
  { key: 'senderAddress', q: 'What is the pickup address?', read: address },
  { key: 'senderPhone', q: 'Your phone number?', read: phone },
  { key: 'pickupDate', q: 'Which day should we pick it up?', choices: dayChoices('pickupDate'), read: readDay },
  { key: 'pickupSlot', q: 'What time is good for pickup?', choices: () => SLOTS.map((s) => say(s)), read: readSlot },
  { key: 'recipientName', q: 'Who are we delivering to?', read: notEmpty },
  { key: 'recipientAddress', q: 'What is the delivery address?', read: address },
  { key: 'recipientPhone', q: 'Their phone number?', read: phone },
  {
    key: 'size',
    q: 'How big is the package?',
    choices: () => SIZES.map((s) => say(sizeLabel(s))),
    read: (t) => SIZES.find((s) => t.trim() === sizeLabel(s) || t.trim() === s) ?? { error: 'Please tap one of the sizes below.' },
  },
  { key: 'contents', q: "What's inside? Add 'fragile' or 'keep upright' if needed.", read: notEmpty },
  {
    key: 'deliverDate',
    q: 'Deliver by which day?',
    choices: dayChoices('deliverDate'),
    read: (t, date, d) => {
      const r = readDay(t, date);
      if (typeof r === 'string' && d?.pickupDate && r < d.pickupDate) return { error: 'The delivery day must be on or after the pickup day.' };
      return r;
    },
  },
  { key: 'deliverSlot', q: 'And by what time?', choices: () => SLOTS.map((s) => say(s)), read: readSlot },
];

function ask(i: number): LineMessage {
  const s = STEPS[i];
  return text(s.q, [...(s.choices?.() ?? []), say(RESTART)]);
}

function toOrder(d: Draft): NewOrder {
  return {
    channel: 'line',
    sender: { name: d.senderName, address: d.senderAddress, phone: d.senderPhone },
    recipient: { name: d.recipientName, address: d.recipientAddress, phone: d.recipientPhone },
    size: d.size as Size,
    pieces: 1,
    contents: d.contents,
    pickupDate: d.pickupDate,
    pickupSlot: d.pickupSlot as Slot,
    deliverDate: d.deliverDate,
    deliverSlot: d.deliverSlot as Slot,
  };
}

function summary(d: Draft) {
  return [
    "Here's your order. Is this right?",
    '',
    `Pickup: ${d.senderName} · ${d.senderAddress}`,
    `${fmtDay(d.pickupDate)} · ${d.pickupSlot}`,
    `Deliver to: ${d.recipientName} · ${d.recipientAddress} · ${d.recipientPhone}`,
    `Package: 1 box · ${sizeLabel(d.size as Size)} · ${d.contents}`,
    `Deliver by: ${fmtDay(d.deliverDate)} · ${d.deliverSlot}`,
  ].join('\n');
}

async function handle(event: LineEvent) {
  const userId = event.source.userId;
  const token = event.replyToken;
  if (!userId || !token) return;

  if (event.type === 'follow') {
    await reply(token, [text('Hello from TruckTrack. You can book a pickup right here in this chat.', [say(START)])]);
    return;
  }
  if (event.type !== 'message' && event.type !== 'postback') return;

  const t = event.message?.type === 'text' ? (event.message.text ?? '').trim() : '';
  const date = event.postback?.params?.date;

  if (/^(start over|cancel|restart|やり直し|キャンセル)$/i.test(t)) {
    await redis.del(key(userId));
    await reply(token, [text('No problem, your order was cancelled.', [say(START)])]);
    return;
  }

  let session = await redis.get<Session>(key(userId));

  if (!session || t === START || t === START_AGAIN) {
    session = { step: 0, draft: {} };
    await redis.set(key(userId), session, { ex: SESSION_TTL });
    await reply(token, [text("Let's book a pickup. A few quick questions; tap “Start over” any time."), ask(0)]);
    return;
  }

  // All answers in: waiting for Confirm.
  if (session.step >= STEPS.length) {
    if (t !== CONFIRM) {
      await reply(token, [text(summary(session.draft as Draft), [say(CONFIRM), say(RESTART)])]);
      return;
    }
    const saved = await saveLineOrder(userId, toOrder(session.draft as Draft));
    await redis.del(key(userId));
    await reply(token, [
      text(
        `Thanks! We've received your order (reference ${saved.ref}).\n\nWe'll send your order number here as soon as our team confirms it.`,
        [say(START_AGAIN)],
      ),
    ]);
    return;
  }

  const step = STEPS[session.step];
  const value = step.read(t, date, session.draft);
  if (typeof value !== 'string') {
    await reply(token, [text(value.error), ask(session.step)]);
    return;
  }

  session.draft = { ...session.draft, [step.key]: value };
  session.step += 1;
  await redis.set(key(userId), session, { ex: SESSION_TTL });
  await reply(token, [
    session.step < STEPS.length ? ask(session.step) : text(summary(session.draft as Draft), [say(CONFIRM), say(RESTART)]),
  ]);
}

export async function POST(req: Request) {
  const body = await req.text();
  if (!verifySignature(body, req.headers.get('x-line-signature'))) {
    return NextResponse.json({ error: 'Bad signature' }, { status: 401 });
  }
  const { events = [] } = JSON.parse(body) as { events?: LineEvent[] };
  // LINE's "Verify" button sends no events.
  await Promise.all(events.map((e) => handle(e).catch((err) => console.error('LINE event failed', err))));
  return NextResponse.json({ ok: true });
}
