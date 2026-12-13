import Link from 'next/link';
import { ButtonLink } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { Logo } from '@/components/Logo';

const ways: { icon: IconName; title: string; text: string; mode: string }[] = [
  { icon: 'camera', title: 'Photo of slip', text: 'Snap a filled-in shipping slip.', mode: 'photo' },
  { icon: 'chat', title: 'Type it', text: 'Answer a few quick questions in the chat.', mode: 'type' },
  { icon: 'phone', title: 'Call', text: 'Say your order and we fill in the slip.', mode: 'call' },
  { icon: 'form', title: 'Fill a form', text: 'A step-by-step form, just in case.', mode: 'form' },
];

const steps = [
  ['Send your order on LINE', 'Pickup address, delivery address, size and deadline.'],
  ['Check and confirm', 'The assistant sends a summary. Tap Confirm, or fix anything that’s off.'],
  ['Track it to the door', 'We message you on pickup, on any delay and on delivery.'],
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-10 border-b border-line bg-surface">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-2">
          <Link href="/" aria-label="TruckTrack home">
            <Logo size={32} />
          </Link>
          <ButtonLink href="/order" variant="ghost" size="sm" icon="chat">
            Order
          </ButtonLink>
        </div>
      </header>

      <main className="mx-auto max-w-xl">
        <section className="bg-ink px-4 pb-8 pt-8 text-paper">
          <p className="mb-3 text-label uppercase tracking-[0.06em] text-accent">Regional pickup &amp; delivery</p>
          <h1 className="mb-4 font-display text-display">Book a pickup in one LINE message.</h1>
          <p className="mb-6 text-body-lg text-paper/80">Snap your shipping slip, type the details or just call. We confirm your order in the chat and keep you posted until it’s delivered.</p>
          {/* TODO: LINE Login (OAuth) → LIFF app / Messaging API chatbot. The demo opens the simulated chat. */}
          <ButtonLink href="/order" variant="line" size="lg" full icon="chat">
            Order on LINE
          </ButtonLink>
          <p className="mt-3 text-center text-caption text-paper/70">Sign in with LINE. No new account needed.</p>
        </section>

        <section className="px-4 pt-8">
          <h2 className="mb-1 font-display text-title">Send your order your way</h2>
          <p className="mb-4 text-body text-muted">Our chat assistant reads it and fills in the slip for you.</p>
          <div className="grid grid-cols-2 gap-3">
            {ways.map((w) => (
              <Link key={w.mode} href={`/order?mode=${w.mode}`} className="flex flex-col gap-2 rounded-md border border-line bg-surface p-4 hover:border-brand">
                <span className="text-brand">
                  <Icon name={w.icon} size={24} />
                </span>
                <span className="text-heading">{w.title}</span>
                <span className="text-body text-muted">{w.text}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="px-4 pt-8">
          <h2 className="mb-4 font-display text-title">How it works</h2>
          <ol className="flex flex-col gap-4">
            {steps.map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-brand-tint font-mono text-data text-brand">{i + 1}</span>
                <div>
                  <h3 className="text-heading">{t}</h3>
                  <p className="text-body text-muted">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-4 mt-8 rounded-md border border-line bg-surface p-4">
          <h2 className="mb-2 text-heading">Service area &amp; hours</h2>
          <p className="text-body text-muted">Area: [YOUR SERVICE AREA]</p>
          <p className="mb-4 text-body text-muted">Same-day pickup for orders before [CUTOFF TIME]</p>
          <ButtonLink href="/order" variant="secondary" full>
            Start an order
          </ButtonLink>
        </section>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-6 text-caption text-muted">
          <span>© TruckTrack</span>
          <span className="flex gap-4">
            <Link href="/hq/login" className="underline">HQ login</Link>
            <Link href="/driver/login" className="underline">Driver app</Link>
          </span>
        </footer>
      </main>
    </div>
  );
}
