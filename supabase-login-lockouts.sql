-- ClipForge login lockout per account+IP (hacker fix #3, 2026-12-04).
--
-- WHY: the DB-backed brute-force lockout counted failed logins per
-- ACCOUNT (5 failures lock the account for 15 minutes). Anyone who knew
-- the owner email could lock the owner out of their own app by failing
-- the password 5 times from anywhere. The lockout is now keyed by
-- account+IP: failures from one IP only lock that (account, IP) pair,
-- so an attacker on another IP cannot lock the owner out. Thresholds
-- are unchanged: 5 failures / 15 minutes. The in-memory per-IP+email
-- limiter in the login handler is untouched (it was already per IP).
--
-- RUN THIS IN SUPABASE SQL EDITOR (project pcmyhsbcnmmcmxnfhpwm) — the
-- same way the RLS / quota / oauth-states SQL was run.
--
-- The server code is defensive: until this SQL has been run, the table
-- does not exist and login falls back to the old per-account columns
-- (failed_login_attempts / locked_until on app_users) — the previous
-- protection level, nothing crashes. Once this SQL is run, the new
-- table is authoritative. A successful login clears the pair's counters
-- (and the legacy columns, best-effort); password reset / confirmed
-- password change clears ALL pairs for the user.
--
-- Residual (documented, accepted by the fix's design): a distributed
-- attacker with many IPs can still try 5 guesses per IP per 15 min
-- against the account. bcrypt cost 12 makes each guess expensive
-- server-side, and the per-IP limiter still applies. The trade-off is
-- the point of this fix: no single stranger can lock the owner out.
--
-- RLS posture unchanged: RLS enabled with NO policies (only the
-- service-role key can read/write, same as P0).
--
-- Safe to re-run (IF NOT EXISTS).

create table if not exists public.login_lockouts (
  user_id uuid not null,
  ip text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, ip)
);

create index if not exists idx_login_lockouts_locked_until
  on public.login_lockouts (locked_until);

alter table public.login_lockouts enable row level security;
