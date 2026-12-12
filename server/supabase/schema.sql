-- MarketProof persistence schema (Supabase / PostgreSQL)
--
-- Run this in the Supabase SQL editor (or as a migration) before setting
-- SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env.
--
-- The API uses the service-role key server-side only and scopes every query by
-- workspace_key. RLS is enabled so anon/authenticated clients cannot read these
-- tables directly; the service role bypasses RLS.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null unique,
  display_name text,
  email text,
  role text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Investigations (one row per snapshot)
-- ---------------------------------------------------------------------------
create table if not exists public.investigations (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'default',
  profile_id uuid references public.profiles(id) on delete set null,
  token_id text not null,
  mint text not null,
  symbol text,
  name text,
  query text,
  score integer check (score between 0 and 100),
  confidence text check (confidence in ('High', 'Medium', 'Low')),
  verdict text,
  provider text,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists investigations_workspace_created_idx
  on public.investigations (workspace_key, created_at desc);
create index if not exists investigations_workspace_token_idx
  on public.investigations (workspace_key, token_id, created_at desc);
create index if not exists investigations_mint_idx on public.investigations (mint);

-- ---------------------------------------------------------------------------
-- Verification findings (normalised evidence rows)
-- ---------------------------------------------------------------------------
create table if not exists public.verification_findings (
  id uuid primary key default gen_random_uuid(),
  investigation_id uuid not null references public.investigations(id) on delete cascade,
  name text not null,
  status text not null check (status in ('pass', 'warn', 'fail')),
  source text,
  observed text,
  expected text,
  recorded_at timestamptz not null default now()
);

create index if not exists findings_investigation_idx
  on public.verification_findings (investigation_id);

-- ---------------------------------------------------------------------------
-- Token watchlists
-- ---------------------------------------------------------------------------
create table if not exists public.token_watchlists (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'default',
  profile_id uuid references public.profiles(id) on delete set null,
  token_id text not null,
  mint text not null,
  symbol text,
  name text,
  created_at timestamptz not null default now(),
  unique (workspace_key, token_id)
);

create index if not exists watchlists_workspace_idx
  on public.token_watchlists (workspace_key, created_at);

-- ---------------------------------------------------------------------------
-- Monitoring preferences
-- ---------------------------------------------------------------------------
create table if not exists public.monitoring_preferences (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'default' unique,
  profile_id uuid references public.profiles(id) on delete set null,
  stale_price_alert_mins integer not null default 15 check (stale_price_alert_mins between 1 and 1440),
  spread_alert_pct numeric not null default 1 check (spread_alert_pct between 0.1 and 50),
  monitoring_enabled boolean not null default true,
  polling_interval_minutes integer not null default 15 check (polling_interval_minutes between 1 and 1440),
  price_change_alert_pct numeric not null default 5 check (price_change_alert_pct between 0.1 and 100),
  liquidity_decrease_alert_pct numeric not null default 20 check (liquidity_decrease_alert_pct between 0.1 and 100),
  volume_change_alert_pct numeric not null default 100 check (volume_change_alert_pct between 1 and 1000),
  email_alerts boolean not null default true,
  weekly_digest boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Existing deployments: add monitoring columns if the table predates them.
alter table public.monitoring_preferences
  add column if not exists monitoring_enabled boolean not null default true,
  add column if not exists polling_interval_minutes integer not null default 15,
  add column if not exists price_change_alert_pct numeric not null default 5,
  add column if not exists liquidity_decrease_alert_pct numeric not null default 20,
  add column if not exists volume_change_alert_pct numeric not null default 100;

-- ---------------------------------------------------------------------------
-- Monitoring runs & change alerts
-- ---------------------------------------------------------------------------
create table if not exists public.monitoring_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'default',
  trigger text not null check (trigger in ('schedule', 'manual', 'api')),
  status text not null default 'completed',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  checked_count integer not null default 0,
  failed_count integer not null default 0,
  alert_count integer not null default 0,
  token_ids text[] not null default '{}',
  details jsonb,
  created_at timestamptz not null default now()
);

create index if not exists monitoring_runs_workspace_started_idx
  on public.monitoring_runs (workspace_key, started_at desc);

create table if not exists public.monitoring_alerts (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'default',
  token_id text not null,
  mint text,
  symbol text,
  name text,
  severity text not null check (severity in ('high', 'medium', 'low', 'info')),
  kind text not null default 'change',
  title text not null,
  detail text not null,
  previous_value numeric,
  current_value numeric,
  change_pct numeric,
  evidence jsonb,
  previous_generated_at timestamptz,
  current_generated_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists monitoring_alerts_workspace_created_idx
  on public.monitoring_alerts (workspace_key, created_at desc);
create index if not exists monitoring_alerts_workspace_token_idx
  on public.monitoring_alerts (workspace_key, token_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Developer API keys (only the SHA-256 hash is stored)
-- ---------------------------------------------------------------------------
create table if not exists public.developer_api_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'default',
  profile_id uuid references public.profiles(id) on delete set null,
  label text not null,
  key_hash text not null unique,
  key_prefix text not null,
  scopes text[] not null default array['reports:read'],
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists api_keys_workspace_idx
  on public.developer_api_keys (workspace_key, created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at trigger for profiles and preferences
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists preferences_set_updated_at on public.monitoring_preferences;
create trigger preferences_set_updated_at
  before update on public.monitoring_preferences
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Lock direct client access. The API's service role bypasses RLS.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.investigations enable row level security;
alter table public.verification_findings enable row level security;
alter table public.token_watchlists enable row level security;
alter table public.monitoring_preferences enable row level security;
alter table public.monitoring_runs enable row level security;
alter table public.monitoring_alerts enable row level security;
alter table public.developer_api_keys enable row level security;
