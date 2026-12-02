-- ClipForge P0 auth — owner login table (2026-12-03).
-- Run in Supabase SQL Editor (project pcmyhsbcnmmcmxnfhpwm).
--
-- Design (user decision 2026-12-03 01:42 WIB): register + login with
-- email + password only, NO WA, NO OTP. Passwords are stored as bcrypt
-- hashes (bcryptjs, cost 12) — never plaintext, never a dummy password.
-- The server reads/writes this table with the service-role key, which
-- bypasses RLS. RLS is enabled with INTENTIONALLY NO policy for anon or
-- authenticated roles: only the service role may touch app_users.
-- The first (and only) owner self-registers through the /register page
-- after deploy; the server refuses registration once a row exists and
-- refuses any email other than OWNER_EMAIL.

CREATE TABLE IF NOT EXISTS public.app_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;

-- NOTE: no CREATE POLICY statements here on purpose. With RLS enabled and
-- no policy, anon/authenticated PostgREST access is denied outright and
-- only the service-role key (server) can read/write this table.
