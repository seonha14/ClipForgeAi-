-- ClipForge Instagram account-selection stash (revision batch 2026-12-04, v1.5.0).
--
-- RUN THIS IN SUPABASE SQL EDITOR (project pcmyhsbcnmmcmxnfhpwm) — the same
-- way the RLS/quota/retention SQL was run.
--
-- WHY: the legacy Instagram connect (Facebook Login) can now return MORE
-- than one Instagram account linked to the user's Pages. Instead of
-- auto-picking the first one, the callback stashes the candidates
-- server-side under a short-lived selection token and the Accounts page
-- shows a picker — the same pattern as fb_page_selections (PR #40).
--
-- The server code is defensive: until this SQL has been run, DB writes/reads
-- log an error and the flow falls back to the in-memory Map (same as the FB
-- flow before its SQL was run) — the picker still works on a single
-- machine, but can miss across Fly's machine switches. Run this SQL to
-- make the stash reliable.
--
-- RLS is enabled with NO policies: only the service_role key (server-side)
-- can read/write; the anon key gets nothing, same posture as P0 / quota.
-- Note: ig_account_selections.payload holds short-lived Page access tokens
-- (10-min TTL, single-use, deleted on consume) — the same tokens that end
-- up in connected_accounts; never expose this table to the frontend.

create table if not exists public.ig_account_selections (
  selection_token text primary key,
  payload jsonb not null,
  user_name text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists ig_account_selections_expires_at_idx
  on public.ig_account_selections (expires_at);

alter table public.ig_account_selections enable row level security;
