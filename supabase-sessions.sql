-- ClipForge server-side sessions (hacker fix #1, 2026-12-04).
--
-- WHY: login sessions were JWTs valid 7 days that could not be revoked
-- server-side — a stolen cookie stayed usable for its full lifetime even
-- after the owner changed or reset the password. Login now also writes a
-- row here, requireAuth checks the presented JWT against this table on
-- every request, and changing or resetting the password deletes ALL rows
-- for the user (every other session dies immediately, including a stolen
-- one). The 7-day lifetime and the httpOnly cookie are unchanged.
--
-- RUN THIS IN SUPABASE SQL EDITOR (project pcmyhsbcnmmcmxnfhpwm) — the
-- same way the RLS / quota / oauth-states SQL was run.
--
-- The server code is defensive: until this SQL has been run, the table
-- does not exist and requireAuth falls back to JWT-only verification
-- (with a loud one-time warning in the Fly logs) so the deploy never
-- locks the owner out. Once this SQL is run, revocation is active — and
-- every JWT issued BEFORE the deploy stops working (no row), so the
-- owner must log in again once. That is expected.
--
-- RLS posture unchanged: app_sessions has RLS enabled with NO policies
-- (only the service-role key can read/write, same as P0 / quota /
-- oauth_states). Tokens are stored only as SHA-256 hashes, never raw.
--
-- Safe to re-run (IF NOT EXISTS).

create table if not exists public.app_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_seen_at timestamptz,
  user_agent text,
  ip text
);

create index if not exists idx_app_sessions_user_id
  on public.app_sessions (user_id);
create index if not exists idx_app_sessions_expires_at
  on public.app_sessions (expires_at);

alter table public.app_sessions enable row level security;
