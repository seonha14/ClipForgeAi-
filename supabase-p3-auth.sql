-- ClipForge P3: WhatsApp on register + email verification (Resend).
-- Run in Supabase SQL Editor (project pcmyhsbcnmmcmxnfhpwm) BEFORE deploying
-- the P3 code — the new register/login code reads these columns, so deploy
-- only after this SQL has run.
--
-- Columns:
--   whatsapp                        — owner WhatsApp number, marketing only,
--                                     never used for login. Nullable: the
--                                     existing owner registered before P3.
--   email_verified                  — false for new registrations until the
--                                     Resend link is clicked. NOT NULL
--                                     DEFAULT false.
--   email_verification_token_hash   — SHA-256 of the single-use token; the
--                                     raw token is never stored or logged.
--   email_verification_expires_at   — token expiry (24h from register).
--
-- Backfill: every EXISTING owner row is marked email_verified = true, so
-- the current owner is never locked out when login starts requiring a
-- verified email. New registrations stay false until they verify.
--
-- Safe to re-run (IF NOT EXISTS + backfill only touches rows that are
-- still unverified with no token pending — i.e. pre-P3 rows).

alter table public.app_users add column if not exists whatsapp text;
alter table public.app_users add column if not exists email_verified boolean not null default false;
alter table public.app_users add column if not exists email_verification_token_hash text;
alter table public.app_users add column if not exists email_verification_expires_at timestamptz;

-- Existing owners (registered before P3) are verified by definition —
-- they already log in today. Without this backfill they would be locked
-- out the moment the P3 code goes live.
update public.app_users
set email_verified = true
where email_verified = false
  and email_verification_token_hash is null;

create index if not exists idx_app_users_email_verified on public.app_users (email_verified);
