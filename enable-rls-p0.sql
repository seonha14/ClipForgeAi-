-- ClipForge P0 — re-enable Row Level Security (2026-12-03).
-- Run in Supabase SQL Editor. This is the exact reverse of
-- fix-rls-disable.sql (2026-12-02 10:07 WIB), which left all 9 tables
-- world-readable through the anon key (audit C1).
--
-- INTENTIONALLY NO POLICY for anon on any table here: with RLS enabled
-- and no policy, anon PostgREST access is denied outright. The server
-- keeps working because it uses the service-role key, which bypasses RLS.
-- The browser no longer talks to Supabase at all (all reads/writes go
-- through authenticated server endpoints) — so the UI will NOT break
-- when this runs, unlike the 2026-12-02 emergency note in the P0 plan.

ALTER TABLE public.connected_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trend_ideas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upload_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_analytics_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_platform_analytics ENABLE ROW LEVEL SECURITY;
