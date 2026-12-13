import Link from 'next/link';
import { Icon, type IconName } from '@/components/Icon';
import { Logo } from '@/components/Logo';

const doors: { href: string; icon: IconName; who: string; text: string; action: string }[] = [
  { href: '/customer', icon: 'box', who: 'Customers', text: 'Send a parcel. Order online, on LINE or by phone.', action: 'Place an order' },
  { href: '/hq/login', icon: 'grid', who: 'HQ', text: 'Plan truck loads and routes, and follow today’s deliveries.', action: 'HQ log in' },
  { href: '/driver/login', icon: 'truck', who: 'Drivers', text: 'See your route, clock in and update each stop.', action: 'Driver log in' },
];

export default function Landing() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto max-w-5xl px-4 py-4">
          <Logo size={36} />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-8 px-4 py-12">
        <div className="flex flex-col gap-3 text-center">
          <h1 className="font-display text-display">Every stop, on time.</h1>
          <p className="text-body-lg text-muted">TruckTrack plans truck loads and routes for delivery teams.</p>
        </div>

        <nav aria-label="Choose who you are" className="grid gap-4 md:grid-cols-3">
          {doors.map((d) => (
            <Link key={d.href} href={d.href} className="group flex flex-col gap-3 rounded-lg border border-line bg-surface p-6 transition-colors hover:border-brand">
              <span className="flex h-12 w-12 items-center justify-center rounded-md bg-brand-tint text-brand">
                <Icon name={d.icon} size={24} />
              </span>
              <h2 className="text-heading">{d.who}</h2>
              <p className="flex-1 text-body text-muted">{d.text}</p>
              <span className="inline-flex min-h-touch items-center justify-center gap-2 rounded-md bg-brand px-4 text-body font-semibold text-on-brand group-hover:bg-brand/90">
                {d.action} <Icon name="chevron" size={16} />
              </span>
            </Link>
          ))}
        </nav>
      </main>

      <footer className="border-t border-line py-6 text-center text-caption text-muted">© TruckTrack</footer>
    </div>
  );
}
