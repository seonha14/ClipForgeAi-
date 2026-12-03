-- 7-day Library retention (2026-12-03, user choice 19:03 WIB).
-- Publish-completion timestamp for scheduled_uploads, used by the
-- retention sweep to delete a video's Supabase file 7 days after ALL
-- its rows published (when Settings -> "Simpan konten Library 7 hari"
-- is ON, the default). Run in the Supabase SQL editor BEFORE deploying
-- the code that reads it (same order as supabase-account-groups.sql
-- in batch #23).
-- The server code degrades gracefully if this hasn't run yet (it falls
-- back to scheduled_at), but the retention clock is exact only with
-- this column, so run it — don't skip it.
ALTER TABLE public.scheduled_uploads ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_scheduled_uploads_published_at ON public.scheduled_uploads (published_at);

-- Backfill rows that already published before this column existed, so
-- their 7-day clock starts at their scheduled time instead of NULL.
UPDATE public.scheduled_uploads
SET published_at = scheduled_at
WHERE status = 'published' AND published_at IS NULL;
