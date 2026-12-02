-- ClipForge P1 (audit L4): persistent YouTube quota tracker.
--
-- The in-memory counter in server.ts (estimatedQuotaUsedToday) resets to 0
-- on every Fly trial restart (~every 5 min), so the quota guard could never
-- be trusted. server.ts now persists every increment here and re-loads
-- today's row at boot + every 5 minutes.
--
-- RUN THIS IN SUPABASE SQL EDITOR (project pcmyhsbcnmmcmxnfhpwm) BEFORE
-- deploying the P1 image. If the table does not exist yet, the server keeps
-- working with the in-memory counter and logs a single warning — nothing
-- crashes — but the quota guard will still reset on restart until this
-- SQL has been run.
--
-- RLS is enabled with NO policies: only the service_role key (server-side)
-- can read/write; the anon key gets nothing, same posture as P0.

create table if not exists public.quota_usage (
  usage_date date primary key,
  units_used integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.quota_usage enable row level security;
