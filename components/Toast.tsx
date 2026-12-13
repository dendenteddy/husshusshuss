'use client';
import { createContext, useCallback, useContext, useState } from 'react';
import { Icon } from './Icon';

type T = { id: number; text: string; tone: 'ok' | 'info' | 'danger' };
const Ctx = createContext<(text: string, tone?: T['tone']) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const push = useCallback((text: string, tone: T['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3200);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto flex max-w-md items-center gap-2 rounded-md bg-ink px-4 py-3 text-body text-paper shadow-sheet">
            <Icon name={t.tone === 'danger' ? 'alert' : t.tone === 'info' ? 'bell' : 'check'} />
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
