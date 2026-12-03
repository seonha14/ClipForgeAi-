-- ClipForge AI: app_settings table for the 10-minute stagger toggle
-- (user 2026-12-03 10:22 WIB — delay ON/OFF, so the app can run without
-- the trial-machine stagger once the infra is capable).
-- Run this in the Supabase SQL editor (project pcmyhsbcnmmcmxnfhpwm).
-- RLS is disabled for consistency with the other 9 tables (single-user
-- app, no Supabase Auth; the server uses the service_role key).
CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT 'true'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.app_settings DISABLE ROW LEVEL SECURITY;
INSERT INTO public.app_settings (key, value)
VALUES ('stagger_enabled', 'true'::jsonb)
ON CONFLICT (key) DO NOTHING;
