import Link from 'next/link';
import { ButtonLink } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';

// Real LINE Official Account. Set NEXT_PUBLIC_LINE_URL in Vercel to change it.
const LINE_URL = process.env.NEXT_PUBLIC_LINE_URL ?? 'https://lin.ee/91dYNvY';
const PHONE_DISPLAY = '090-1234-5678';
const PHONE_TEL = 'tel:09012345678';

const nextSteps: [string, string][] = [
  ['Received', 'We confirm your order by LINE, text message or call.'],
  ['Picked up', 'Your driver collects it in the time slot you chose.'],
  ['Delivered', 'You get a message the moment it arrives.'],
];

export default function CustomerPage() {
  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-10 border-b border-line bg-surface">
        <div className="mx-auto flex max-w-xl items-center px-4 py-3">
          <Link href="/" aria-label="TruckTrack home">
            <Logo size={32} />
          </Link>
        </div>
      </header>

      <main className="mx-auto flex max-w-xl flex-col gap-8 px-4 pb-8 pt-8">
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-display">Book a pickup.</h1>
          <p className="text-body-lg text-muted">Pick one way to order. We confirm it and keep you updated until delivery.</p>
        </div>

        <nav aria-label="Ways to order" className="flex flex-col gap-3">
          {/* Opens the TruckTrack LINE account; the chatbot (app/api/line/webhook) takes the order. */}
          <a
            href={LINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-touch-driver w-full items-center justify-center gap-2 rounded-md bg-brand px-6 text-body-lg font-semibold text-on-brand hover:bg-brand/90"
          >
            <Icon name="chat" /> Order on LINE
          </a>
          <ButtonLink href="/order?mode=form" variant="secondary" size="lg" full icon="form">
            Order through website
          </ButtonLink>
          <a
            href={PHONE_TEL}
            className="inline-flex min-h-touch-driver w-full items-center justify-center gap-2 rounded-md border border-line-strong bg-surface px-6 text-body-lg font-semibold text-ink hover:bg-sunken"
          >
            <Icon name="phone" /> Call <span className="font-mono">{PHONE_DISPLAY}</span>
          </a>
        </nav>

        <section aria-labelledby="next-h" className="rounded-md border border-line bg-surface p-4">
          <h2 id="next-h" className="mb-3 text-heading">What happens next</h2>
          <ol className="flex flex-col">
            {nextSteps.map(([title, text], i) => {
              const last = i === nextSteps.length - 1;
              return (
                <li key={title} className="flex gap-3">
                  <div className="flex w-4 flex-none flex-col items-center" aria-hidden="true">
                    <span
                      className={`mt-1 rounded-full ${
                        i === 0
                          ? 'h-4 w-4 border-2 border-ink bg-accent'
                          : last
                            ? 'h-3 w-3 border-2 border-brand bg-surface'
                            : 'h-3 w-3 bg-brand'
                      }`}
                    />
                    {!last && <span className="w-0.5 flex-1 bg-brand" />}
                  </div>
                  <div className={last ? '' : 'pb-3'}>
                    <p className="text-body font-semibold">{title}</p>
                    <p className="text-body text-muted">{text}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-6 text-caption text-muted">
          <span>© TruckTrack</span>
          <span className="flex gap-4">
            <Link href="/order" className="underline">Demo order chat</Link>
            <Link href="/hq/login" className="underline">HQ login</Link>
            <Link href="/driver/login" className="underline">Driver app</Link>
          </span>
        </footer>
      </main>
    </div>
  );
}
