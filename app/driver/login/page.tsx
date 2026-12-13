'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { Input } from '@/components/Field';
import { Logo } from '@/components/Logo';
import { useStore } from '@/lib/store';

export default function DriverLogin() {
  const router = useRouter();
  const { state, ready, loginDriver } = useStore();
  const [id, setId] = useState('');
  const [pin, setPin] = useState('');
  const [errors, setErrors] = useState<{ id?: string; pin?: string; form?: string }>({});

  useEffect(() => {
    if (ready && state.session.driver) router.replace('/driver');
  }, [ready, state.session.driver, router]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    const clean = id.trim().toUpperCase();
    if (!/^D-\d{3}$/.test(clean)) next.id = 'Driver ID looks like D-101.';
    if (!/^\d{4}$/.test(pin)) next.pin = 'PIN is 4 digits.';
    // TODO: check against your drivers table / auth provider.
    const d = state.drivers.find((x) => x.id === clean);
    if (!next.id && !next.pin && (!d || d.pin !== pin)) next.form = 'Driver ID or PIN is wrong. Ask HQ to reset it.';
    setErrors(next);
    if (Object.keys(next).length) return;
    loginDriver(clean);
    router.push('/driver');
  }

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-between bg-paper px-4 py-8">
      <Logo size={36} label="Driver" />
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-title">Good morning</h1>
          <p className="text-body-lg text-muted">Sign in to see today’s route.</p>
        </div>
        {errors.form && (
          <p role="alert" className="rounded-sm bg-danger-bg px-3 py-2 text-body text-danger-fg">
            {errors.form}
          </p>
        )}
        <Input label="Driver ID" autoCapitalize="characters" autoComplete="username" placeholder="D-101" value={id} onChange={(e) => setId(e.target.value)} error={errors.id} className="[&_input]:min-h-touch-driver [&_input]:text-body-lg" />
        <Input label="PIN" type="password" inputMode="numeric" maxLength={4} autoComplete="current-password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} error={errors.pin} className="[&_input]:min-h-touch-driver [&_input]:text-body-lg" />
        <Button type="submit" size="lg" full>
          Sign in
        </Button>
      </form>
      <p className="rounded-sm bg-sunken px-3 py-2 text-caption text-muted">
        Demo drivers: <span className="font-mono">D-101</span>, <span className="font-mono">D-102</span>, <span className="font-mono">D-103</span> · PIN <span className="font-mono">1234</span>
      </p>
    </main>
  );
}
