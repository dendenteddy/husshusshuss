'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { Input } from '@/components/Field';
import { Logo } from '@/components/Logo';
import { useStore } from '@/lib/store';

// Demo account. TODO: replace with real authentication (e.g. NextAuth / Auth.js, Clerk or Supabase Auth).
const DEMO = { email: 'dispatch@trucktrack.jp', password: 'demo1234' };

export default function HQLogin() {
  const router = useRouter();
  const { state, ready, loginHQ } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && state.session.hq) router.replace('/hq');
  }, [ready, state.session.hq, router]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) next.email = 'Enter a valid email address.';
    if (password.length < 6) next.password = 'Password is at least 6 characters.';
    if (!next.email && !next.password && (email.trim().toLowerCase() !== DEMO.email || password !== DEMO.password))
      next.form = 'Email or password is wrong.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    loginHQ(email.trim().toLowerCase());
    router.push('/hq');
  }

  return (
    <div className="flex min-h-screen flex-wrap">
      <aside className="flex flex-[1_1_480px] flex-col justify-between bg-ink p-8 text-paper">
        <span className="text-paper">
          <Logo size={40} />
        </span>
        <div>
          <h1 className="mb-4 max-w-md font-display text-display">Every stop, on time.</h1>
          <p className="max-w-md text-body-lg text-paper/80">Today’s orders, routes and drivers in one place.</p>
        </div>
        <svg viewBox="0 0 400 120" className="mt-8 w-full max-w-md" aria-hidden="true">
          <rect x="0" y="16" width="200" height="16" rx="8" fill="rgb(var(--brand))" />
          <rect x="48" y="48" width="280" height="16" rx="8" fill="rgb(var(--brand))" opacity="0.6" />
          <rect x="0" y="80" width="120" height="16" rx="8" fill="rgb(var(--accent))" />
        </svg>
      </aside>

      <main className="flex flex-[1_1_480px] items-center justify-center bg-paper p-8">
        <form onSubmit={submit} noValidate className="flex w-full max-w-sm flex-col gap-4">
          <div>
            <h2 className="font-display text-title">Sign in to HQ</h2>
            <p className="text-body text-muted">For dispatchers and managers.</p>
          </div>
          {errors.form && (
            <p role="alert" className="rounded-sm bg-danger-bg px-3 py-2 text-body text-danger-fg">
              {errors.form}
            </p>
          )}
          <Input label="Work email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
          <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
          <Button type="submit" size="lg" full disabled={busy}>
            Sign in
          </Button>
          <p className="rounded-sm bg-sunken px-3 py-2 text-caption text-muted">
            Demo account: <span className="font-mono">{DEMO.email}</span> / <span className="font-mono">{DEMO.password}</span>
          </p>
        </form>
      </main>
    </div>
  );
}
