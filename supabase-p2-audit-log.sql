-- ClipForge P2 (audit, item 10): append-only audit log.
-- Run in Supabase SQL Editor (project pcmyhsbcnmmcmxnfhpwm).
--
-- Records auth-sensitive actions the server performs: login/register
-- attempts (success + failure), account connect/disconnect, publish
-- initiations, and mutating API-key calls (publish / reschedule /
-- delete / mark-published). Read polls are deliberately NOT logged.
-- The server writes fire-and-forget; a logging failure never fails the
-- request. No UI reads this table in P2 scope — query it from the
-- Supabase dashboard when investigating an incident.
--
-- RLS is enabled with INTENTIONALLY NO policies, same posture as
-- app_users / quota_usage: only the service-role key (server-side) can
-- read/write; the anon key gets nothing.

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid references public.app_users(id),
  action text not null,
  target_type text,
  target_id text,
  detail jsonb,
  ip text,
  success boolean not null default true
);

alter table public.audit_log enable row level security;

create index if not exists idx_audit_log_created on public.audit_log (created_at desc);
create index if not exists idx_audit_log_action on public.audit_log (action, created_at desc);
