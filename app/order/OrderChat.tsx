'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Mark } from '@/components/Logo';
import { Modal } from '@/components/Modal';
import { OrderForm, SIZE_HINT, draftFromOrder, draftToOrder, emptyDraft, phoneOk, validate, type Draft } from '@/components/OrderForm';
import { useToast } from '@/components/Toast';
import { today } from '@/lib/data';
import { useStore, type NewOrder } from '@/lib/store';
import { SIZES, SLOTS, type Channel } from '@/lib/types';

/**
 * Simulated LINE chat. In production this conversation runs in the LINE Messaging API
 * (webhook → your chatbot), with photo OCR and a Voice API behind it.
 */

type Mode = 'photo' | 'type' | 'call' | 'form';
type Msg =
  | { id: number; from: 'bot' | 'user'; kind: 'text'; text: string }
  | { id: number; from: 'user'; kind: 'photo'; url: string }
  | { id: number; from: 'user'; kind: 'audio'; url: string }
  | { id: number; from: 'bot'; kind: 'summary'; order: Omit<NewOrder, 'channel'>; channel: Channel; settled?: boolean };

type Step = { key: keyof Draft; q: string; choices?: { label: string; value: string }[]; check?: (v: string) => string | null };

const dayChoices = () => [
  { label: 'Today', value: today() },
  { label: 'Tomorrow', value: today(1) },
  { label: 'In 2 days', value: today(2) },
];

const STEPS: Step[] = [
  { key: 'senderName', q: 'Who is sending it? Your name or shop name.' },
  { key: 'senderAddress', q: 'What is the pickup address?', check: (v) => (v.trim().length < 6 ? 'Please send the full address, with ward and city.' : null) },
  { key: 'senderPhone', q: 'Your phone number?', check: (v) => (phoneOk(v) ? null : 'That number looks short. Please send 10 or 11 digits.') },
  { key: 'pickupDate', q: 'Which day should we pick it up?', choices: dayChoices() },
  { key: 'pickupSlot', q: 'What time is good for pickup?', choices: SLOTS.map((s) => ({ label: s, value: s })) },
  { key: 'recipientName', q: 'Who are we delivering to?' },
  { key: 'recipientAddress', q: 'What is the delivery address?', check: (v) => (v.trim().length < 6 ? 'Please send the full address, with ward and city.' : null) },
  { key: 'recipientPhone', q: 'Their phone number?', check: (v) => (phoneOk(v) ? null : 'That number looks short. Please send 10 or 11 digits.') },
  { key: 'size', q: 'How big is the package?', choices: SIZES.map((s) => ({ label: SIZE_HINT[s], value: s })) },
  { key: 'contents', q: "What's inside? Add 'fragile' or 'keep upright' if needed." },
  { key: 'deliverDate', q: 'Deliver by which day?', choices: dayChoices() },
  { key: 'deliverSlot', q: 'And by what time?', choices: SLOTS.map((s) => ({ label: s, value: s })) },
];

// What the photo reader returns in this demo. Replace with your OCR service's result.
const SAMPLE_SLIP: Omit<NewOrder, 'channel'> = {
  sender: { name: 'Tanaka Shoten', address: '2-4-1 Ichibancho, Aoba-ku, Sendai', phone: '022-000-0000' },
  recipient: { name: 'Kenji Sato', address: '5-12-3 Nagamachi, Taihaku-ku, Sendai', phone: '090-0000-0000' },
  size: '80',
  pieces: 1,
  contents: 'Dry goods',
  pickupDate: today(1),
  pickupSlot: '09:00–12:00',
  deliverDate: today(2),
  deliverSlot: '14:00–16:00',
};

const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export default function OrderChat() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const { createOrder } = useStore();

  const nextId = useRef(1);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [mode, setMode] = useState<Mode | null>(null);
  const [step, setStep] = useState(-1);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const [formChannel, setFormChannel] = useState<Channel>('form');
  const [callbackAsk, setCallbackAsk] = useState(false);
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  type NoId<T> = T extends unknown ? Omit<T, 'id'> : never;
  const push = (m: NoId<Msg>) => setMsgs((x) => [...x, { ...(m as Msg), id: nextId.current++ }]);
  const bot = (t: string, delay = 500) =>
    new Promise<void>((res) => {
      setTyping(true);
      setTimeout(() => {
        setTyping(false);
        push({ from: 'bot', kind: 'text', text: t });
        res();
      }, delay);
    });

  // Greeting, then jump straight into a mode if the landing page sent one.
  const greeted = useRef(false);
  useEffect(() => {
    if (greeted.current) return;
    greeted.current = true;
    push({ from: 'bot', kind: 'text', text: 'Hi! I’m the TruckTrack assistant. How would you like to send your order?' });
    const m = params.get('mode') as Mode | null;
    if (m && ['photo', 'type', 'call', 'form'].includes(m)) setTimeout(() => choose(m), 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, typing]);

  const LABEL: Record<Mode, string> = { photo: 'Send photo', type: 'Type it', call: 'Call', form: 'Fill a form' };

  async function choose(m: Mode) {
    setMode(m);
    setCallbackAsk(false);
    push({ from: 'user', kind: 'text', text: LABEL[m] });
    if (m === 'photo') {
      await bot('Great. Take a photo of your filled-in shipping slip, or pick one from your camera roll.');
    } else if (m === 'type') {
      setDraft(emptyDraft());
      await bot('Sure, a few quick questions. You can tap Cancel any time.');
      setStep(0);
      await bot(STEPS[0].q, 400);
    } else if (m === 'call') {
      await bot('You can call us now and say your order, or leave your number and we’ll call you back within 10 minutes.');
    } else {
      openForm(emptyDraft(), 'form');
    }
  }

  function openForm(d: Draft, channel: Channel) {
    setDraft(d);
    setFormErrors({});
    setFormChannel(channel);
    setFormOpen(true);
  }

  async function showSummary(order: Omit<NewOrder, 'channel'>, channel: Channel, intro: string) {
    await bot(intro);
    push({ from: 'bot', kind: 'summary', order, channel });
  }

  // Typed answers walk through STEPS.
  async function answer(value: string, label?: string) {
    const s = STEPS[step];
    push({ from: 'user', kind: 'text', text: label ?? value });
    const err = s.check?.(value);
    if (err) {
      await bot(err);
      return;
    }
    const d = { ...draft, [s.key]: value };
    setDraft(d);
    const next = step + 1;
    if (next < STEPS.length) {
      setStep(next);
      await bot(STEPS[next].q, 400);
    } else {
      setStep(-1);
      const errs = validate(d);
      if (Object.keys(errs).length) {
        await bot('Something doesn’t add up (the delivery day must be on or after pickup). Please fix it in the form.');
        openForm(d, 'type');
        return;
      }
      await showSummary(draftToOrder(d), 'type', 'Thanks! Here’s your order. Is this right?');
    }
  }

  async function send() {
    const v = text.trim();
    if (!v) return;
    setText('');
    if (mode === 'type' && step >= 0) return answer(v);
    if (callbackAsk) {
      push({ from: 'user', kind: 'text', text: v });
      if (!phoneOk(v)) return bot('That number looks short. Please send 10 or 11 digits.');
      setCallbackAsk(false);
      // TODO: create a callback task for HQ.
      return bot(`Got it. We’ll call ${v} within 10 minutes and fill in your slip for you.`);
    }
    push({ from: 'user', kind: 'text', text: v });
    await bot('Thanks! To place an order, pick one of the options below.');
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    push({ from: 'user', kind: 'photo', url: URL.createObjectURL(file) });
    setTyping(true);
    // TODO: send the photo to your OCR service and map its fields onto the order.
    setTimeout(async () => {
      setTyping(false);
      await showSummary(SAMPLE_SLIP, 'photo', 'Here’s what I read from your slip. Please check every line. (Demo: the slip reader isn’t connected yet, so these are sample details.)');
    }, 1200);
  }

  async function toggleRecord() {
    if (recording) {
      recorder.current?.stop();
      setRecording(false);
      return;
    }
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      toast('Voice messages need microphone access in your browser.', 'danger');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        push({ from: 'user', kind: 'audio', url: URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })) });
        // TODO: send to the Voice API for transcription, then fill the order from the transcript.
        await bot('Got your voice message. Our team will turn it into a slip and send it back here to confirm. Want to fill the form now instead?');
      };
      rec.start();
      recorder.current = rec;
      setRecording(true);
    } catch {
      toast('Microphone permission was blocked.', 'danger');
    }
  }

  function submitForm() {
    const errs = validate(draft);
    setFormErrors(errs);
    if (Object.keys(errs).length) return;
    setFormOpen(false);
    setStep(-1);
    showSummary(draftToOrder(draft), formChannel, 'Thanks! Here’s your order. Is this right?');
  }

  function confirm(m: Extract<Msg, { kind: 'summary' }>) {
    const o = createOrder({ ...m.order, channel: m.channel });
    setMsgs((x) => x.map((y) => (y.id === m.id ? { ...y, settled: true } : y)));
    toast(`Order ${o.id} confirmed`);
    router.push(`/order/confirmed?id=${o.id}`);
  }

  function edit(m: Extract<Msg, { kind: 'summary' }>) {
    openForm(draftFromOrder(m.order), m.channel);
  }

  function cancel() {
    setStep(-1);
    setMode(null);
    setCallbackAsk(false);
    push({ from: 'user', kind: 'text', text: 'Cancel' });
    bot('No problem. How would you like to send your order?');
  }

  const current = step >= 0 ? STEPS[step] : null;
  const showModes = step < 0 && !typing && !callbackAsk && !recording;

  return (
    <div className="mx-auto flex h-[100dvh] max-w-xl flex-col bg-sunken">
      <header className="flex flex-none items-center gap-2 border-b border-line bg-surface px-2 py-2">
        <Link href="/" aria-label="Back to TruckTrack" className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-sunken">
          <Icon name="back" />
        </Link>
        <Mark size={36} />
        <div className="flex-1">
          <p className="text-body font-semibold">TruckTrack Orders</p>
          <p className="text-caption text-muted">Assistant · replies right away</p>
        </div>
        <a href="tel:0120000000" aria-label="Call TruckTrack" className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-sunken">
          <Icon name="phone" />
        </a>
      </header>

      <div className="flex-1 overflow-y-auto px-3 py-4" aria-live="polite">
        <div className="flex flex-col gap-3">
          {msgs.map((m) => (
            <Bubble key={m.id} m={m} onConfirm={confirm} onEdit={edit} />
          ))}
          {typing && (
            <div className="w-16 rounded-md rounded-tl-sm bg-surface px-4 py-3 text-muted" aria-label="Assistant is typing">
              •••
            </div>
          )}
          {callbackAsk && <p className="self-center text-caption text-muted">Type your phone number below</p>}
          <div ref={endRef} />
        </div>
      </div>

      {/* Quick replies */}
      <div className="flex-none border-t border-line bg-surface">
        {(showModes || current?.choices) && (
          <div className="flex gap-2 overflow-x-auto px-3 pt-3">
            {current?.choices
              ? current.choices.map((c) => (
                  <Chip key={c.value} onClick={() => answer(c.value, c.label)}>
                    {c.label}
                  </Chip>
                ))
              : mode === 'photo'
                ? [
                    <label key="pick" htmlFor="slip-photo" className="inline-flex min-h-touch flex-none cursor-pointer items-center gap-2 rounded-full bg-brand px-4 text-label text-on-brand">
                      <Icon name="camera" size={16} /> Take or choose photo
                    </label>,
                    <Chip key="other" onClick={() => setMode(null)}>Other options</Chip>,
                  ]
                : mode === 'call'
                ? [
                    <a key="call" href="tel:0120000000" className="inline-flex min-h-touch flex-none items-center gap-2 rounded-full bg-brand px-4 text-label text-on-brand">
                      <Icon name="phone" size={16} /> Call now
                    </a>,
                    <Chip key="cb" onClick={() => { push({ from: 'user', kind: 'text', text: 'Call me back' }); setCallbackAsk(true); bot('Sure. What number should we call?'); }}>
                      Call me back
                    </Chip>,
                    <Chip key="other" onClick={() => setMode(null)}>Other options</Chip>,
                  ]
                : (['photo', 'type', 'call', 'form'] as Mode[]).map((m) => (
                    <Chip key={m} onClick={() => choose(m)}>
                      {LABEL[m]}
                    </Chip>
                  ))}
            {current && (
              <Chip onClick={cancel} subtle>
                Cancel
              </Chip>
            )}
          </div>
        )}

        <form
          className="flex items-center gap-2 px-2 pb-4 pt-2"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <IconButton icon="camera" label="Send a photo of your slip" onClick={() => { if (mode !== 'photo') { setMode('photo'); } fileRef.current?.click(); }} />
          <input id="slip-photo" ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ''; }} />
          <label htmlFor="chat-input" className="sr-only">
            Message
          </label>
          <input
            id="chat-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={current && !current.choices ? 'Type your answer…' : callbackAsk ? '090-1234-5678' : 'Type a message…'}
            inputMode={current?.key.endsWith('Phone') || callbackAsk ? 'tel' : 'text'}
            className="min-h-touch flex-1 rounded-full border border-line-strong bg-paper px-4 text-body outline-none focus:border-brand"
          />
          {text.trim() ? (
            <button type="submit" aria-label="Send" className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-on-brand">
              <Icon name="send" />
            </button>
          ) : (
            <button type="button" onClick={toggleRecord} aria-label={recording ? 'Stop recording' : 'Record a voice message'} className={`flex h-11 w-11 items-center justify-center rounded-full ${recording ? 'bg-danger-fg text-white' : 'bg-ink text-paper'}`}>
              <Icon name={recording ? 'x' : 'mic'} />
            </button>
          )}
        </form>
      </div>

      <Modal
        open={formOpen}
        title="Order details"
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitForm}>Review order</Button>
          </>
        }
      >
        <OrderForm value={draft} onChange={setDraft} errors={formErrors} />
      </Modal>
    </div>
  );
}

function Chip({ children, onClick, subtle }: { children: React.ReactNode; onClick: () => void; subtle?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`inline-flex min-h-touch flex-none items-center rounded-full border px-4 text-label ${subtle ? 'border-line text-muted' : 'border-brand bg-brand-tint text-brand'} hover:bg-brand-tint`}>
      {children}
    </button>
  );
}

function Bubble({ m, onConfirm, onEdit }: { m: Msg; onConfirm: (m: Extract<Msg, { kind: 'summary' }>) => void; onEdit: (m: Extract<Msg, { kind: 'summary' }>) => void }) {
  const mine = m.from === 'user';
  const shell = `max-w-[85%] rounded-md ${mine ? 'self-end rounded-tr-sm bg-brand text-on-brand' : 'self-start rounded-tl-sm bg-surface'}`;
  if (m.kind === 'text') return <p className={`${shell} px-4 py-2 text-body-lg`}>{m.text}</p>;
  if (m.kind === 'photo')
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={m.url} alt="Your shipping slip" className="w-48 self-end rounded-md border-4 border-brand object-cover" />
    );
  if (m.kind === 'audio') return <audio controls src={m.url} className="self-end" aria-label="Your voice message" />;
  const o = m.order;
  const rows: [string, string][] = [
    ['Pickup', `${o.sender.name} · ${o.sender.address}\n${fmtDay(o.pickupDate)} · ${o.pickupSlot}`],
    ['Deliver to', `${o.recipient.name} · ${o.recipient.address} · ${o.recipient.phone}`],
    ['Package', `${o.pieces} box${o.pieces > 1 ? 'es' : ''} · ${SIZE_HINT[o.size]} · ${o.contents}`],
    ['Deliver by', `${fmtDay(o.deliverDate)} · ${o.deliverSlot}`],
    ['Price', '[YOUR PRICE]'],
  ];
  return (
    <div className="w-full max-w-sm self-start rounded-md rounded-tl-sm bg-surface p-4">
      <dl className="mb-4 flex flex-col gap-3 border-b border-line pb-4">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-caption text-muted">{k}</dt>
            <dd className="whitespace-pre-line text-body font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      {m.settled ? (
        <p className="flex items-center gap-2 text-label text-ok-fg">
          <Icon name="check" size={16} /> Confirmed
        </p>
      ) : (
        <div className="flex gap-2">
          <Button variant="line" full onClick={() => onConfirm(m)}>
            Confirm order
          </Button>
          <Button variant="secondary" onClick={() => onEdit(m)}>
            Edit
          </Button>
        </div>
      )}
    </div>
  );
}
