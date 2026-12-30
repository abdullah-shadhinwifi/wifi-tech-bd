-- =========================================================
-- Wi-Fi Tech BD (ওয়াইফাই টেক বিডি) — Supabase PostgreSQL Schema
-- Run this first in Supabase Dashboard -> SQL Editor -> New Query
-- =========================================================

-- 1. Key-value JSONB table for store settings, analytics, and admin password hash
create table if not exists public.app_state (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Product categories
create table if not exists public.categories (
  id text primary key,
  name text not null,
  slug text not null,
  description text not null default '',
  image_url text not null default '/images/product-router.jpg',
  sort_order integer not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists categories_sort_order_idx
  on public.categories (sort_order asc, created_at asc);

-- 3. Products catalog
create table if not exists public.products (
  id text primary key,
  name text not null,
  sku text not null default '',
  category_id text not null references public.categories(id) on update cascade on delete restrict,
  brand text not null default '',
  model text not null default '',
  price_bdt integer not null check (price_bdt >= 0),
  compare_at_price_bdt integer not null default 0 check (compare_at_price_bdt >= 0),
  stock integer not null default 0 check (stock >= 0),
  warranty text not null default '১ বছর ওয়ারেন্টি',
  unit text not null default 'পিস',
  featured boolean not null default false,
  is_active boolean not null default true,
  images jsonb not null default '[]'::jsonb,
  short_description text not null default '',
  description text not null default '',
  specs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists products_category_id_idx
  on public.products (category_id);

create index if not exists products_created_at_idx
  on public.products (created_at desc);

-- 4. Customer orders
create table if not exists public.orders (
  id text primary key,
  created_at timestamptz not null default now(),
  customer_name text not null,
  customer_phone text not null,
  customer_email text not null default '',
  district text not null,
  address text not null,
  delivery_zone text not null default 'inside_dhaka',
  delivery_fee_bdt integer not null default 0,
  subtotal_bdt integer not null default 0,
  total_bdt integer not null default 0,
  payment_method text not null default 'Cash on Delivery',
  payment_sender_ref text not null default '',
  notes text not null default '',
  items jsonb not null default '[]'::jsonb,
  status text not null default 'Pending'
);

create index if not exists orders_created_at_idx
  on public.orders (created_at desc);

-- 5. Server-side admin sessions (stores SHA-256 hash of bearer token, never raw token)
create table if not exists public.admin_sessions (
  token_hash text primary key,
  username text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists admin_sessions_expires_at_idx
  on public.admin_sessions (expires_at);

-- =========================================================
-- Row Level Security (RLS)
-- Enabled on all tables with NO public anon policies.
-- Only the server backend using SUPABASE_SERVICE_ROLE_KEY can read/write.
-- =========================================================
alter table public.app_state enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.admin_sessions enable row level security;

-- Refresh PostgREST schema cache immediately
notify pgrst, 'reload schema';
