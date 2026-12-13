// Supabase client – loaded only when env vars are supplied
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  // eslint‑disable-next-line no‑process‑env
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  // eslint‑disable-next-line no‑process‑env
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
  { auth: { persistSession: false } }
);

export const isSupabase = Boolean(
  // eslint‑disable-next-line no‑process‑env
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  // eslint‑disable-next-line no‑process‑env
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);
