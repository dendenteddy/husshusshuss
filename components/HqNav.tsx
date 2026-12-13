'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import { Logo } from './Logo';

type Page = 'dashboard' | 'drivers';

const SECTIONS = ['overview', 'routes', 'orders']; // top-to-bottom order on the dashboard

/** Which dashboard section is on screen, so its menu item can be highlighted. */
function useCurrentSection(enabled: boolean) {
  const [current, setCurrent] = useState('overview');
  useEffect(() => {
    if (!enabled) return;
    const update = () => {
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let found = SECTIONS[0];
      for (const id of SECTIONS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.35) found = id;
      }
      setCurrent(atBottom ? SECTIONS[SECTIONS.length - 1] : found);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [enabled]);
  return current;
}

/** HQ side menu. Stays in place while the page scrolls (stacks on top on narrow screens). */
export function HqNav({ page, children }: { page: Page; children?: ReactNode }) {
  const section = useCurrentSection(page === 'dashboard');
  const on = (id: string) => page === 'dashboard' && section === id;
  return (
    <nav aria-label="HQ" className="flex flex-[1_1_220px] flex-col gap-1 border-b border-line bg-surface p-4 lg:sticky lg:top-0 lg:h-screen lg:max-w-[240px] lg:self-start lg:overflow-y-auto lg:border-b-0 lg:border-r">
      <div className="mb-4 px-2">
        <Logo size={28} label="HQ" />
      </div>
      <div className="flex flex-wrap gap-1 lg:flex-col">
        <NavItem href="/hq#overview" icon="grid" label="Overview" active={on('overview')} />
        <NavItem href="/hq#orders" icon="box" label="Orders" active={on('orders')} />
        <NavItem href="/hq#routes" icon="route" label="Routes" active={on('routes')} />
        <NavItem href="/hq/drivers" icon="users" label="Drivers" active={page === 'drivers'} />
        <NavItem href="/hq/plan" icon="route" label="Pickup plan" />
      </div>
      {children}
    </nav>
  );
}

function NavItem({ href, icon, label, active }: { href: string; icon: IconName; label: string; active?: boolean }) {
  return (
    <Link href={href} aria-current={active ? 'true' : undefined} className={`flex min-h-touch items-center gap-3 rounded-md px-3 text-body ${active ? 'bg-brand-tint font-semibold text-brand' : 'text-ink hover:bg-sunken'}`}>
      <Icon name={icon} /> {label}
    </Link>
  );
}
