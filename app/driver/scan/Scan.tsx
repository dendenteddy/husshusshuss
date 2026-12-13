'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { Textarea } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { StatusChip } from '@/components/StatusChip';
import { useToast } from '@/components/Toast';
import { useRoute, useStore } from '@/lib/store';
import { FAIL_REASONS } from '@/lib/types';

// BarcodeDetector is built into Chrome on Android. Other browsers fall back to typing the code.
type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

export default function Scan() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const { state, ready, markDelivered, markFailed } = useStore();
  const me = state.drivers.find((d) => d.id === state.session.driver);
  const stops = useRoute(me?.id);

  const [code, setCode] = useState(params.get('id') ?? '');
  const [found, setFound] = useState<string | null>(params.get('id'));
  const [lookupError, setLookupError] = useState('');
  const [camera, setCamera] = useState<'off' | 'on' | 'unsupported' | 'denied'>('off');
  const [failing, setFailing] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (ready && !state.session.driver) router.replace('/driver/login');
  }, [ready, state.session.driver, router]);

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  // "Update status" on the route screen opens this page with the camera already on.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!ready || !me || autoStarted.current || params.get('camera') !== '1') return;
    autoStarted.current = true;
    startCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, me]);

  const order = state.orders.find((o) => o.id === found);
  const mine = order && order.driverId === me?.id;

  function lookup(raw: string) {
    const v = raw.trim().toUpperCase().replace(/^TT(\d)/, 'TT-$1');
    const o = state.orders.find((x) => x.id === v);
    if (!o) {
      setLookupError(`No parcel with code ${v || '(empty)'}.`);
      setFound(null);
      return;
    }
    setLookupError('');
    setFailing(false);
    setReason('');
    if (o.id !== found) setPhoto(null);
    setFound(o.id);
    setCode(o.id);
  }

  async function startCamera() {
    // The live camera works in every modern browser (for the proof photo).
    // QR scanning needs BarcodeDetector (Chrome on Android); elsewhere the driver picks or types the code.
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera('unsupported');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
      streamRef.current = stream;
      setCamera('on');
      const v = videoRef.current!;
      v.srcObject = stream;
      await v.play().catch(() => {});
      if (!BD) return;
      const det = new BD({ formats: ['qr_code', 'code_128'] });
      const tick = async () => {
        if (!streamRef.current) return;
        try {
          const r = await det.detect(v);
          if (r[0]?.rawValue) {
            stopCamera();
            lookup(r[0].rawValue);
            return;
          }
        } catch {}
        setTimeout(tick, 300);
      };
      tick();
    } catch {
      setCamera('denied');
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamera('off');
  }

  /** Proof photo, kept small (640px JPEG) so it fits in the demo's browser storage. */
  function takePhoto() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * scale);
    c.height = Math.round(v.videoHeight * scale);
    c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
    setPhoto(c.toDataURL('image/jpeg', 0.6));
    stopCamera();
    toast('Photo added');
  }

  function delivered() {
    if (!order) return;
    markDelivered(order.id, photo ?? undefined);
    toast(`${order.id} delivered. Customer notified.`);
    router.push('/driver');
  }

  function failed() {
    if (!order) return;
    if (!reason) return setReasonError('Choose a reason.');
    markFailed(order.id, note.trim() ? `${reason} (${note.trim()})` : reason, photo ?? undefined);
    toast(`${order.id} marked for return to warehouse`, 'info');
    router.push('/driver');
  }

  if (!ready || !me) return null;
  const closed = order && (order.status === 'delivered' || order.status === 'failed');

  return (
    <div className="mx-auto min-h-[100dvh] max-w-md bg-paper">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-surface px-2 py-2">
        <Link href="/driver" aria-label="Back to route" className="flex h-14 w-14 items-center justify-center rounded-md hover:bg-sunken">
          <Icon name="back" size={24} />
        </Link>
        <h1 className="text-heading">Update status</h1>
      </header>

      <main className="flex flex-col gap-4 p-4">
        {!me.clockedInAt && (
          <p className="rounded-md bg-warn-bg px-4 py-3 text-body text-warn-fg">You’re not clocked in. Clock in on the route screen before delivering.</p>
        )}

        {/* Camera */}
        <section className="overflow-hidden rounded-md bg-ink text-paper">
          {camera === 'on' ? (
            <div className="relative">
              <video ref={videoRef} playsInline muted className="aspect-square w-full object-cover" />
              <div className="pointer-events-none absolute inset-12 rounded-lg border-4 border-accent" />
              <p className="absolute inset-x-4 top-4 rounded-md bg-ink/80 px-3 py-2 text-center text-body">
                {order ? 'Take a photo of the parcel or slip as proof.' : 'Point at the QR code on the slip, or take a photo.'}
              </p>
              <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-4">
                <Button variant="secondary" onClick={stopCamera}>
                  Close
                </Button>
                <button type="button" onClick={takePhoto} aria-label="Take photo" className="h-20 w-20 rounded-full border-4 border-ink bg-white shadow-[0_0_0_3px_white]" />
              </div>
            </div>
          ) : photo ? (
            <div className="flex flex-col gap-3 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt="Proof photo" className="w-full rounded-md object-cover" />
              <video ref={videoRef} className="hidden" />
              <Button variant="secondary" size="lg" icon="camera" onClick={() => { setPhoto(null); startCamera(); }}>
                Retake photo
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 p-6 text-center">
              <video ref={videoRef} className="hidden" />
              <Icon name="qr" size={48} />
              <p className="text-body-lg">
                {camera === 'unsupported'
                  ? 'The camera isn’t available in this browser. Type the code below.'
                  : camera === 'denied'
                    ? 'Camera access was blocked. Allow it in settings, or type the code below.'
                    : 'Scan the QR code on the slip, or take a proof photo.'}
              </p>
              <button type="button" onClick={startCamera} className="flex min-h-touch-driver w-full items-center justify-center gap-2 rounded-md bg-accent text-body-lg font-semibold text-on-accent">
                <Icon name="camera" /> Open camera
              </button>
            </div>
          )}
        </section>

        {/* Manual entry */}
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            lookup(code);
          }}
        >
          <div className="flex flex-1 flex-col gap-1">
            <label htmlFor="code" className="text-label">
              Or type the parcel code
            </label>
            <input id="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="TT-24804" autoCapitalize="characters" className="min-h-touch-driver rounded-sm border border-line-strong bg-surface px-3 font-mono text-body-lg outline-none focus:border-brand" />
          </div>
          <Button type="submit" size="lg" variant="secondary">
            Find
          </Button>
        </form>
        {lookupError && <p className="text-body text-danger-fg">{lookupError}</p>}

        {/* Result */}
        {order && (
          <section className="rounded-md border-2 border-ink bg-surface p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-data">{order.id}</span>
              <StatusChip status={order.status} />
            </div>
            <h2 className="text-heading">{order.recipient.name}</h2>
            <p className="mb-1 text-body-lg">{order.recipient.address}</p>
            <p className="mb-4 text-body text-muted">
              {order.pieces} × {order.size} size · {order.contents} · by {order.deliverSlot.split('–')[1]}
            </p>

            {!mine ? (
              <p className="rounded-sm bg-warn-bg px-3 py-2 text-body text-warn-fg">This parcel isn’t on your route. Call HQ before you hand it over.</p>
            ) : closed ? (
              <p className="rounded-sm bg-sunken px-3 py-2 text-body">
                Already {order.status === 'delivered' ? 'delivered' : `marked for return (${order.failReason})`}.
              </p>
            ) : !failing ? (
              <div className="flex flex-col gap-2">
                <Button variant="ok" size="lg" full icon="check" disabled={!me.clockedInAt} onClick={delivered}>
                  Delivered
                </Button>
                <Button variant="danger" size="lg" full icon="x" disabled={!me.clockedInAt} onClick={() => setFailing(true)}>
                  Couldn’t deliver
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <fieldset className="grid grid-cols-2 gap-2">
                  <legend className="mb-2 text-label">Why not?</legend>
                  {FAIL_REASONS.map((r) => (
                    <label key={r} className={`flex min-h-touch-driver cursor-pointer items-center justify-center rounded-md border px-2 text-body ${reason === r ? 'border-danger-fg bg-danger-bg text-danger-fg' : 'border-line-strong'}`}>
                      <input type="radio" name="reason" className="sr-only" checked={reason === r} onChange={() => { setReason(r); setReasonError(''); }} />
                      {r}
                    </label>
                  ))}
                </fieldset>
                {reasonError && <p className="text-caption text-danger-fg">{reasonError}</p>}
                <Textarea label="Note (optional)" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="grid grid-cols-[1fr_2fr] gap-2">
                  <Button variant="secondary" size="lg" onClick={() => setFailing(false)}>
                    Back
                  </Button>
                  <Button variant="danger" size="lg" onClick={failed}>
                    Return to warehouse
                  </Button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Demo helper: pick a code without a printed slip */}
        <section>
          <h2 className="mb-2 text-label text-muted">Parcels on your route</h2>
          <div className="flex flex-wrap gap-2">
            {stops.map((o) => (
              <button key={o.id} type="button" onClick={() => lookup(o.id)} className={`min-h-touch rounded-full border px-3 font-mono text-data ${o.id === found ? 'border-brand bg-brand-tint text-brand' : 'border-line-strong'}`}>
                {o.id}
              </button>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
