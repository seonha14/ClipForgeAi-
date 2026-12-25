-- UploadIn beta-tester waitlist (maintenance page form).
-- Run in Supabase SQL editor; until then /api/beta-join stores signups
-- in app_settings as beta_join:<email> rows.
CREATE TABLE IF NOT EXISTS public.beta_testers (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nama TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL,
  link TEXT DEFAULT '',
  alasan TEXT DEFAULT '',
  invite_code TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.beta_testers ENABLE ROW LEVEL SECURITY;
