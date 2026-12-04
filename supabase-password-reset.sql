-- ClipForge password reset + login lockout (revision batch 2026-12-04, v1.5.0).
--
-- RUN THIS IN SUPABASE SQL EDITOR (project pcmyhsbcnmmcmxnfhpwm) — the same
-- way the RLS/quota/retention SQL was run.
--
-- WHY: forgot-password (#9) stores a single-use reset token (SHA-256 hash,
-- 1h expiry) on app_users; brute-force lockout (#10) counts failed logins
-- per account and locks it for 15 minutes after 5 failures.
--
-- The server code is defensive: until this SQL has been run, forgot-password
-- answers with the same generic "link sent" message but sends nothing (the
-- token cannot be stored), reset-password answers "invalid or expired",
-- and login keeps working with only the in-memory per-IP rate limiter —
-- nothing crashes. Run this SQL to activate the features.
--
-- RLS posture unchanged: app_users has RLS enabled with NO policies (only
-- the service-role key can read/write, same as P0/P3).

alter table public.app_users add column if not exists password_reset_token_hash text;
alter table public.app_users add column if not exists password_reset_expires_at timestamptz;
alter table public.app_users add column if not exists failed_login_attempts integer not null default 0;
alter table public.app_users add column if not exists locked_until timestamptz;

create index if not exists idx_app_users_password_reset_token_hash
  on public.app_users (password_reset_token_hash);
