-- ClipForge P2 (audit H4): user_id on every user-data table + backfill.
-- Run in Supabase SQL Editor (project pcmyhsbcnmmcmxnfhpwm).
--
-- Five tables already have a `user_id UUID` column (supabase-schema.sql
-- added it as a generic column) but the server never set or filtered it;
-- four tables lack the column entirely. This adds the missing columns,
-- backfills ALL existing rows to the single owner in app_users, and
-- indexes user_id on all nine tables.
--
-- The column stays NULLABLE on purpose: the owner row may not exist yet
-- when this runs (registration happens after deploy), and the server
-- treats NULL user_id rows as the owner's (no second tenant ever
-- existed) until the backfill lands. Safe to re-run (IF NOT EXISTS +
-- backfill only touches NULL rows).
--
-- The server (P2) stamps user_id on every insert and filters every
-- read/update/delete by `user_id = owner OR user_id IS NULL`, so the app
-- keeps working before AND after this SQL runs. No FK constraint is
-- added, matching the existing schema style (plain UUID columns).

-- Tables missing the column entirely:
alter table public.upload_logs add column if not exists user_id uuid;
alter table public.analytics_snapshots add column if not exists user_id uuid;
alter table public.platform_analytics_snapshots add column if not exists user_id uuid;
alter table public.content_platform_analytics add column if not exists user_id uuid;

-- Backfill every existing row to the single owner (no-op when app_users
-- is still empty — the server's IS NULL arm covers those rows).
update public.scheduled_uploads set user_id = (select id from public.app_users order by created_at asc limit 1) where user_id is null;
update public.connected_accounts set user_id = (select id from public.app_users order by created_at asc limit 1) where user_id is null;
update public.contents set user_id = (select id from public.app_users order by created_at asc limit 1) where user_id is null;
update public.trend_ideas set user_id = (select id from public.app_users order by created_at asc limit 1) where user_id is null;
update public.content_analytics set user_id = (select id from public.app_users order by created_at asc limit 1) where user_id is null;
update public.upload_logs set user_id = (select id from public.app_users order by created_at asc limit 1) where user_id is null;
update public.analytics_snapshots set user_id = (select id from public.app_users order by created_at asc limit 1) where user_id is null;
update public.platform_analytics_snapshots set user_id = (select id from public.app_users order by created_at asc limit 1) where user_id is null;
update public.content_platform_analytics set user_id = (select id from public.app_users order by created_at asc limit 1) where user_id is null;

-- Indexes for the ownership filter on every user-data table.
create index if not exists idx_scheduled_uploads_user_id on public.scheduled_uploads (user_id);
create index if not exists idx_connected_accounts_user_id on public.connected_accounts (user_id);
create index if not exists idx_contents_user_id on public.contents (user_id);
create index if not exists idx_trend_ideas_user_id on public.trend_ideas (user_id);
create index if not exists idx_content_analytics_user_id on public.content_analytics (user_id);
create index if not exists idx_upload_logs_user_id on public.upload_logs (user_id);
create index if not exists idx_analytics_snapshots_user_id on public.analytics_snapshots (user_id);
create index if not exists idx_platform_analytics_snapshots_user_id on public.platform_analytics_snapshots (user_id);
create index if not exists idx_content_platform_analytics_user_id on public.content_platform_analytics (user_id);
