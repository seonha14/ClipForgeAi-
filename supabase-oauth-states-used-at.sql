-- ClipForge OAuth replay tolerance (2026-12-03).
--
-- WHY: a successful OAuth callback URL (?state=...&code=...) can be hit a
-- second time — user reloads the "Connected!" tab, switches back to a
-- stale callback tab, or the browser re-requests it from bfcache/history.
-- Until now a consumed oauth_states row was DELETED on first use, so the
-- replay failed state verification and showed "authorization failed:
-- state_mismatch" even though the account was already connected (seen
-- 2026-12-03 09:37 WIB: YouTube "Testingggg" connected AND a
-- state_mismatch toast for the same flow).
--
-- FIX: keep the row and mark it used_at instead of deleting it. The
-- server then recognises a replay (same platform, within TTL, already
-- used) and redirects with success instead of an error. The provider's
-- `code` is single-use and spent, so no token exchange is retried.
-- A state that never existed / is expired / belongs to another platform
-- still fails exactly as before.
--
-- RUN THIS IN SUPABASE SQL EDITOR (project pcmyhsbcnmmcmxnfhpwm) — the
-- same way the oauth-states SQL was run. The server code is defensive:
-- until this SQL has been run, the select of `used_at` errors, is logged,
-- and verification falls back to the cookie path — nothing crashes, but
-- replays still show the error toast until this is run.
--
-- RLS is enabled with NO policies: only the service_role key (server-side)
-- can read/write; the anon key gets nothing, same posture as P0 / quota.

alter table public.oauth_states
  add column if not exists used_at timestamptz;

create index if not exists oauth_states_used_at_idx
  on public.oauth_states (used_at);
