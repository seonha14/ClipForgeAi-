-- Scheduler queue index (v1.8.10 — worker pool)
-- Run once in the Supabase SQL Editor (Dashboard -> SQL Editor -> New query).
-- Safe to run any time: CREATE INDEX IF NOT EXISTS, no downtime, no data change.
-- The 1-minute scheduler reads due queued rows ordered by scheduled_at
-- (see processScheduledUploads in server.ts); without this index every
-- tick scans the whole scheduled_uploads table. The index covers the
-- scheduler's filter + order + per-account grouping in one B-tree.
-- Also helps the queue endpoint (status IN queued/uploading) and the
-- stuck-row recovery query (status = uploading AND scheduled_at < cutoff).
CREATE INDEX IF NOT EXISTS idx_scheduled_uploads_queue
  ON public.scheduled_uploads (status, scheduled_at, account_id);
