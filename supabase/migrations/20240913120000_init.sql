-- Supabase (PostgreSQL) initial schema for TruckTrack demo
-- 4 core tables + supporting tables

-- Drivers table
CREATE TABLE IF NOT EXISTS public.drivers (
  id text PRIMARY KEY,
  pin text NOT NULL,
  name text NOT NULL,
  phone text NOT NULL,
  vehicle text NOT NULL,
  plate text NOT NULL,
  route int NOT NULL,
  max_hours int NOT NULL,
  clocked_in_at timestamptz NULL,
  shift_log jsonb NOT NULL DEFAULT '[]'::jsonb,
  delay_min int NOT NULL DEFAULT 0,
  route_sent_at timestamptz NULL
);

-- Orders table (nested JSON for parties and history)
CREATE TABLE IF NOT EXISTS public.orders (
  id text PRIMARY KEY,
  created_at timestamptz NOT NULL,
  channel text NOT NULL,
  sender jsonb NOT NULL,
  recipient jsonb NOT NULL,
  size text NOT NULL,
  pieces int NOT NULL,
  contents text NOT NULL,
  pickup_date date NOT NULL,
  pickup_slot text NOT NULL,
  deliver_date date NOT NULL,
  deliver_slot text NOT NULL,
  status text NOT NULL,
  driver_id text NULL REFERENCES public.drivers(id) ON DELETE SET NULL,
  fail_reason text NULL,
  delivered_at timestamptz NULL,
  history jsonb NOT NULL DEFAULT '[]'::jsonb,
  x double precision NOT NULL,
  y double precision NOT NULL
);

-- Messages (customer/driver notifications)
CREATE TABLE IF NOT EXISTS public.messages (
  id text PRIMARY KEY,
  order_id text NULL REFERENCES public.orders(id) ON DELETE SET NULL,
  channel text NOT NULL,
  "to" text NOT NULL,
  text text NOT NULL,
  at timestamptz NOT NULL
);

-- Route stops – ordered list of order IDs per driver
CREATE TABLE IF NOT EXISTS public.route_stops (
  driver_id text NOT NULL REFERENCES public.drivers(id) ON DELETE CASCADE,
  order_id text NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  position int NOT NULL,
  PRIMARY KEY (driver_id, order_id)
);

-- Simple sequence table for generating next TT- number (stores next value, not last used)
CREATE TABLE IF NOT EXISTS public.seq (
  id int PRIMARY KEY CHECK (id = 1),
  next_seq bigint NOT NULL
);

-- Ensure a default row exists for seq (will be overwritten on first app load if needed)
INSERT INTO public.seq (id, next_seq)
VALUES (1, 30000)
ON CONFLICT (id) DO NOTHING;

-- Grant permissive RLS policies for development (remove later for production)
-- Note: Supabase enables RLS off by default; these are explicit to make it clear they are dev‑only.
ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.route_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seq ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public read" ON public.drivers FOR SELECT USING (true);
CREATE POLICY "public read" ON public.orders FOR SELECT USING (true);
CREATE POLICY "public read" ON public.messages FOR SELECT USING (true);
CREATE POLICY "public read" ON public.route_stops FOR SELECT USING (true);
CREATE POLICY "public read" ON public.seq FOR SELECT USING (true);

CREATE POLICY "public write" ON public.drivers FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public write" ON public.orders FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public write" ON public.messages FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public write" ON public.route_stops FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public write" ON public.seq FOR ALL USING (true) WITH CHECK (true);
