-- ClipForge email-verified password change (revision batch 3, v1.7.0, #5).
--
-- RUN THIS IN SUPABASE SQL EDITOR (project pcmyhsbcnmmcmxnfhpwm) — the same
-- way the password-reset SQL was run.
--
-- WHY: changing a password now needs email confirmation. The request step
-- (POST /api/auth/change-password) stores the NEW password only as a
-- bcrypt hash in pending_password_hash, plus a single-use confirmation
-- token (SHA-256 hash, 1h expiry) — the same pattern as forgot-password.
-- The password is only applied when POST /api/auth/change-password/confirm
-- consumes the link. Plaintext is never stored.
--
-- The server code is defensive: until this SQL has been run, the request
-- step answers 503 ("Password change is unavailable right now") and sends
-- nothing, and the confirm step answers "invalid or expired" — nothing
-- crashes, and no password is ever applied without confirmation. Run this
-- SQL to activate the feature.
--
-- RLS posture unchanged: app_users has RLS enabled with NO policies (only
-- the service-role key can read/write, same as P0/P3).

alter table public.app_users add column if not exists pending_password_hash text;
alter table public.app_users add column if not exists pending_password_token_hash text;
alter table public.app_users add column if not exists pending_password_expires_at timestamptz;

create index if not exists idx_app_users_pending_password_token_hash
  on public.app_users (pending_password_token_hash);
