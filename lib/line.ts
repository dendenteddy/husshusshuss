// Server-only helpers for the LINE Messaging API (no SDK needed).
import crypto from 'node:crypto';

export type QuickReplyAction =
  | { type: 'message'; label: string; text: string }
  | { type: 'datetimepicker'; label: string; data: string; mode: 'date'; initial?: string; min?: string; max?: string };

export type LineMessage = {
  type: 'text';
  text: string;
  quickReply?: { items: { type: 'action'; action: QuickReplyAction }[] };
};

export type LineEvent = {
  type: string; // "message" | "postback" | "follow" | ...
  replyToken?: string;
  source: { type: string; userId?: string };
  message?: { type: string; text?: string };
  postback?: { data: string; params?: { date?: string } };
};

export const hasLine = Boolean(process.env.LINE_CHANNEL_SECRET && process.env.LINE_CHANNEL_ACCESS_TOKEN);

/** Checks that a webhook call really came from LINE. */
export function verifySignature(body: string, signature: string | null) {
  const secret = process.env.LINE_CHANNEL_SECRET;
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(body).digest();
  const given = Buffer.from(signature, 'base64');
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

async function call(path: string, body: unknown) {
  const res = await fetch(`https://api.line.me/v2/bot/message/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.LINE_CHANNEL_ACCESS_TOKEN}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) console.error(`LINE ${path} failed`, res.status, await res.text());
  return res.ok;
}

/** Answers one event (up to 5 messages). */
export const reply = (replyToken: string, messages: LineMessage[]) => call('reply', { replyToken, messages: messages.slice(0, 5) });

/** Sends messages to a customer at any time. */
export const push = (to: string, messages: LineMessage[]) => call('push', { to, messages: messages.slice(0, 5) });

/** A text message with optional quick-reply buttons under it (labels: 20 characters max). */
export function text(t: string, actions?: QuickReplyAction[]): LineMessage {
  const msg: LineMessage = { type: 'text', text: t };
  if (actions?.length) msg.quickReply = { items: actions.slice(0, 13).map((action) => ({ type: 'action', action })) };
  return msg;
}

export const say = (label: string, t = label): QuickReplyAction => ({ type: 'message', label: label.slice(0, 20), text: t });
