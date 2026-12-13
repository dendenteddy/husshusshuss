'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Reloads the page data every few seconds, without a full browser refresh. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(id);
  }, [router]);
  return null;
}
