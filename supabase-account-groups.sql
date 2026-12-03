-- ClipForge Account Groups (Wahdx model, 2026-12-03): named groups of
-- connected accounts. Picking a group in the Upload Center selects all its
-- accounts at once. Run in Supabase SQL Editor (project pcmyhsbcnmmcmxnfhpwm)
-- BEFORE deploying the code that reads it (the app-data endpoint tolerates
-- a missing table, but the CRUD endpoints need it).
--
-- RLS is enabled with INTENTIONALLY NO policies, same posture as the P2
-- audit_log table: only the service-role key (server-side) can read/write;
-- the anon key gets nothing. The server enforces ownership in the query
-- (user_id = owner OR user_id IS NULL, P2 pattern) and stamps user_id on
-- every insert.
--
-- The user_id column stays NULLABLE on purpose, matching the P2 migration:
-- the owner row may not exist yet when this runs, and the server treats
-- NULL user_id rows as the owner's until the backfill lands. Safe to
-- re-run (IF NOT EXISTS + backfill only touches NULL rows).

create table if not exists public.account_groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.app_users(id),
  name text not null,
  account_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.account_groups enable row level security;

-- Backfill to the single owner (no-op when app_users is still empty —
-- the server's IS NULL arm covers those rows).
update public.account_groups set user_id = (select id from public.app_users order by created_at asc limit 1) where user_id is null;

create index if not exists idx_account_groups_user_id on public.account_groups (user_id);
create index if not exists idx_account_groups_created on public.account_groups (created_at desc);
