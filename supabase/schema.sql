-- =====================================================================
-- ShieldVault Store — Supabase schema
-- Run this once in Supabase → SQL Editor → New query → Run.
-- Safe to re-run: it uses IF NOT EXISTS / ON CONFLICT DO NOTHING.
-- =====================================================================

-- ---------- Admins (who may use the admin dashboard) ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- Store data ----------
-- Each row keeps the app's object in "data" (jsonb); a few columns are
-- pulled out for filtering and reporting.
create table if not exists public.products (
  id         text primary key,
  created_at timestamptz not null default now(),
  data       jsonb not null
);

create table if not exists public.settings (
  id         int primary key default 1 check (id = 1),
  data       jsonb not null,               -- { rates, taxes, corp, pay }
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id                text primary key,       -- SV-YYMMDD-XXXX
  created_at        timestamptz not null default now(),
  status            text not null default 'Pending',  -- Pending | Paid | License Sent | Refunded
  razorpay_order_id text unique,
  payment_id        text,
  total             numeric,
  currency          text,
  data              jsonb not null
);
create index if not exists orders_created_at_idx on public.orders (created_at desc);

create table if not exists public.quotes (
  id         text primary key,              -- Q-YYMMDD-XXXX
  created_at timestamptz not null default now(),
  status     text not null default 'New',   -- New | Quoted | Won | Lost
  data       jsonb not null
);

-- ---------- Row Level Security ----------
alter table public.admins   enable row level security;
alter table public.products enable row level security;
alter table public.settings enable row level security;
alter table public.orders   enable row level security;
alter table public.quotes   enable row level security;

drop policy if exists "admins read own row" on public.admins;
create policy "admins read own row" on public.admins
  for select to authenticated using (user_id = auth.uid());

-- Products: everyone can read; only admins can change.
drop policy if exists "public read products" on public.products;
create policy "public read products" on public.products for select using (true);
drop policy if exists "admins manage products" on public.products;
create policy "admins manage products" on public.products
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Settings (exchange rates, tax, offers): everyone can read; only admins can change.
drop policy if exists "public read settings" on public.settings;
create policy "public read settings" on public.settings for select using (true);
drop policy if exists "admins manage settings" on public.settings;
create policy "admins manage settings" on public.settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Orders: created only by the server (service-role key bypasses RLS).
-- Admins can read and update status. Shoppers cannot read anyone's orders.
drop policy if exists "admins read orders" on public.orders;
create policy "admins read orders" on public.orders
  for select to authenticated using (public.is_admin());
drop policy if exists "admins update orders" on public.orders;
create policy "admins update orders" on public.orders
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Quotes: anyone can send a new request; only admins can read / update / delete.
drop policy if exists "anyone can request a quote" on public.quotes;
create policy "anyone can request a quote" on public.quotes
  for insert to anon, authenticated with check (status = 'New');
drop policy if exists "admins manage quotes" on public.quotes;
create policy "admins manage quotes" on public.quotes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- Seed data (sample catalogue, USD) ----------
insert into public.products (id, data) values
  ('p1', $json${"id":"p1","name":"Quick Heal Total Security","brand":"Quick Heal","mrp":149.99,"price":89.99,"validity":"1 Year","devices":1,"category":"Total Security","grad":3,"description":"Trusted all-round protection with ransomware shield, safe banking and parental control.","features":["Anti-Ransomware","Safe Banking","Parental Control","Webcam Protection","PC Tuner"],"inStock":true,"rating":4.6}$json$::jsonb),
  ('p2', $json${"id":"p2","name":"Kaspersky Premium","brand":"Kaspersky","mrp":199.99,"price":119.99,"validity":"1 Year","devices":3,"category":"Total Security","grad":2,"description":"Premium protection with unlimited VPN, password manager and identity protection for PC, Mac & mobile.","features":["Unlimited VPN","Password Manager","Identity Protection","Performance Boost","Remote IT Support"],"inStock":true,"rating":4.8}$json$::jsonb),
  ('p3', $json${"id":"p3","name":"Bitdefender Total Security","brand":"Bitdefender","mrp":219.99,"price":129.99,"validity":"1 Year","devices":5,"category":"Total Security","grad":4,"description":"Award-winning multi-layer protection for Windows, macOS, Android and iOS with minimal system impact.","features":["Multi-Layer Ransomware","Anti-Tracker","Microphone Monitor","200 MB/day VPN","Autopilot"],"inStock":true,"rating":4.8}$json$::jsonb),
  ('p4', $json${"id":"p4","name":"Norton 360 Deluxe","brand":"Norton","mrp":189.99,"price":109.99,"validity":"1 Year","devices":3,"category":"Internet Security","grad":1,"description":"Device security plus Secure VPN, 25 GB cloud backup and dark web monitoring in one subscription.","features":["Secure VPN","25 GB Cloud Backup","Dark Web Monitoring","SafeCam","Password Manager"],"inStock":true,"rating":4.7}$json$::jsonb),
  ('p5', $json${"id":"p5","name":"McAfee Total Protection","brand":"McAfee","mrp":249.99,"price":139.99,"validity":"1 Year","devices":10,"category":"Total Security","grad":0,"description":"Family-wide protection for up to 10 devices with identity monitoring, secure VPN and web protection.","features":["10 Devices","Identity Monitoring","Secure VPN","Web Protection","File Shredder"],"inStock":true,"rating":4.5}$json$::jsonb),
  ('p6', $json${"id":"p6","name":"ESET NOD32 Antivirus","brand":"ESET","mrp":159.99,"price":99.99,"validity":"3 Years","devices":1,"category":"Antivirus","grad":5,"description":"Lightweight, fast legendary antivirus — ideal for gamers and older PCs. Long 3-year validity.","features":["Low System Footprint","Gamer Mode","Anti-Phishing","Exploit Blocker","UEFI Scanner"],"inStock":false,"rating":4.6}$json$::jsonb)
on conflict (id) do nothing;

insert into public.settings (id, data) values (1, $json${
  "rates": { "USD": 1, "EUR": 0.92, "GBP": 0.79, "INR": 84.5, "AED": 3.6725, "CNY": 7.25, "JPY": 152, "RUB": 95, "BRL": 5.6, "IDR": 16000 },
  "taxes": { "US": 0, "IN": 18, "AE": 5, "CN": 13, "ES": 21, "FR": 20, "DE": 19, "JP": 10, "RU": 20, "BR": 0, "ID": 11, "GB": 20 },
  "corp":  { "discount": 15, "minQty": 5 },
  "pay":   { "chargeCurrencies": ["USD", "EUR", "GBP", "AED"] }
}$json$::jsonb)
on conflict (id) do nothing;

-- ---------- Make yourself an admin ----------
-- 1) Supabase → Authentication → Users → "Add user" (email + password, tick "Auto Confirm").
-- 2) Run this with your email:
--    insert into public.admins (user_id)
--    select id from auth.users where email = 'you@example.com'
--    on conflict do nothing;
