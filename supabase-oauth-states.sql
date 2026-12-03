-- ClipForge OAuth persistence (2026-12-03).
--
-- WHY: the OAuth `state` check and the Facebook Page-selection stash lived
-- in an httpOnly cookie + in-memory Maps. Fly runs 2 machines that
-- stop/restart every ~5 min, and phone Chrome can lose the state cookie
-- (double-click issuing two states, 56 open tabs / a second dashboard tab
-- starting another flow, >10 min between start and callback). Result:
--   - Google callback: plain "OAuth state mismatch" 400 (2026-12-03 09:18 WIB)
--   - Facebook Page modal: "Page selection has expired or was not found"
--     seconds after it was created — the callback stashed it on machine A,
--     the modal fetch landed on machine B (2026-12-03 09:19 WIB).
-- Persisting both in Supabase makes them survive machine switches,
-- restarts, lost cookies and stale tabs (10-min TTL still applies).
--
-- RUN THIS IN SUPABASE SQL EDITOR (project pcmyhsbcnmmcmxnfhpwm) — the
-- same way the RLS/quota SQL was run. The server code is defensive: until
-- this SQL has been run, DB writes/reads log an error and the flow falls
-- back to the cookie + in-memory Map, so nothing crashes — but the two
-- bugs above can still happen until this is run.
--
-- RLS is enabled with NO policies: only the service_role key (server-side)
-- can read/write; the anon key gets nothing, same posture as P0 / quota.
-- Note: fb_page_selections.payload holds short-lived Page access tokens
-- (10-min TTL, single-use, deleted on consume) — the same tokens that end
-- up in connected_accounts; never expose this table to the frontend.

create table if not exists public.oauth_states (
  state text primary key,
  platform text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists oauth_states_expires_at_idx
  on public.oauth_states (expires_at);

alter table public.oauth_states enable row level security;

create table if not exists public.fb_page_selections (
  selection_token text primary key,
  payload jsonb not null,
  user_name text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists fb_page_selections_expires_at_idx
  on public.fb_page_selections (expires_at);

alter table public.fb_page_selections enable row level security;
