-- SQL script to create the necessary tables for scheduled uploads
-- Run this in your Supabase SQL Editor

CREATE TABLE IF NOT EXISTS public.scheduled_uploads (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    content_id TEXT, -- Reference to the main content record
    user_id UUID,
    platform TEXT NOT NULL,
    account_id TEXT NOT NULL,
    title TEXT,
    description TEXT,
    hashtags TEXT[],
    video_url TEXT NOT NULL,
    thumbnail_url TEXT,
    scheduled_at TIMESTAMPTZ NOT NULL,
    timezone TEXT DEFAULT 'UTC',
    status TEXT DEFAULT 'queued', -- queued, uploading, published, failed
    publish_result JSONB,
    retry_count INTEGER DEFAULT 0,
    last_error TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ... existing scheduled_uploads table ...

-- Analytics snapshots for overall platform performance
CREATE TABLE IF NOT EXISTS public.platform_analytics_snapshots (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    platform TEXT NOT NULL,
    account_id TEXT NOT NULL,
    total_views BIGINT DEFAULT 0,
    total_likes BIGINT DEFAULT 0,
    total_comments BIGINT DEFAULT 0,
    total_shares BIGINT DEFAULT 0,
    total_followers BIGINT DEFAULT 0,
    total_watch_time BIGINT DEFAULT 0,
    engagement_rate FLOAT DEFAULT 0,
    data_status TEXT DEFAULT 'real', -- real, mock, partial, cached
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Individual content analytics per platform
CREATE TABLE IF NOT EXISTS public.content_platform_analytics (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    platform TEXT NOT NULL,
    account_id TEXT NOT NULL,
    content_id TEXT, -- Relation to internal contents table
    external_content_id TEXT, -- Platform specific ID (e.g. YouTube Video ID)
    title TEXT,
    thumbnail_url TEXT,
    posted_at TIMESTAMPTZ,
    views BIGINT DEFAULT 0,
    likes BIGINT DEFAULT 0,
    comments BIGINT DEFAULT 0,
    shares BIGINT DEFAULT 0,
    watch_time BIGINT DEFAULT 0,
    engagement_rate FLOAT DEFAULT 0,
    data_status TEXT DEFAULT 'real',
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_platform_snapshots_acc ON public.platform_analytics_snapshots (account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_platform_analytics_acc ON public.content_platform_analytics (account_id, posted_at DESC);

-- ============================================================================
-- BAGIAN TAMBAHAN (2026-12-01, fix redeploy gratis)
-- Melengkapi schema lama. Tabel-tabel di bawah DIPAKAI kode (server.ts,
-- src/store/useStore.ts, src/types.ts) tapi TIDAK ADA di schema lama, jadi
-- upsert OAuth, antrean, dan log publish gagal dengan error 42P01
-- (relation does not exist).
-- Kolom di-infer dari pemakaian nyata di kode; kolom generik (user_id,
-- payload JSONB) ditambah supaya insert dari frontend/backend yang memakai
-- field ekstra tidak gagal. Aman dijalankan berulang (IF NOT EXISTS).
-- Catatan: tabel scheduled_uploads / platform_analytics_snapshots /
-- content_platform_analytics di atas TIDAK dihapus.
-- ============================================================================

-- Akun platform yang terhubung via OAuth (YouTube, TikTok, Instagram, FB Reels).
-- external_id WAJIB unique: kode upsert memakai onConflict: 'external_id'
-- (YouTube = Google user id, TikTok = open_id, IG = IG user id, FB = Page id).
CREATE TABLE IF NOT EXISTS public.connected_accounts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID,
    platform TEXT NOT NULL, -- youtube | tiktok | instagram | facebook_reels
    account_name TEXT,
    access_token TEXT,
    refresh_token TEXT,
    expires_at TIMESTAMPTZ,
    status TEXT DEFAULT 'active', -- active | expired | disconnected
    external_id TEXT UNIQUE,
    payload JSONB,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Konten/video utama yang di-upload user (dipakai scheduler lama
-- /api/scheduler/run + update status posted/failed/processing di server.ts).
CREATE TABLE IF NOT EXISTS public.contents (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID,
    title TEXT,
    description TEXT,
    caption TEXT,
    video_url TEXT,
    thumbnail_url TEXT,
    platforms TEXT[] DEFAULT '{}', -- platform tujuan, mis. {youtube,tiktok}
    platform TEXT,
    status TEXT DEFAULT 'draft', -- draft | scheduled | processing | posted | failed | queued | uploading | published | archived
    schedule_date DATE,
    schedule_time TEXT,
    visibility TEXT DEFAULT 'private', -- public | private | unlisted
    hashtags TEXT[],
    payload JSONB,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Ide tren dari Trend Analyzer (useStore.generateTrendIdeas insert).
CREATE TABLE IF NOT EXISTS public.trend_ideas (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID,
    keyword TEXT,
    target_audience TEXT,
    content_style TEXT,
    platform_target TEXT,
    idea TEXT,
    title TEXT,
    description TEXT,
    hashtags TEXT[],
    hook TEXT,
    angle TEXT,
    cta TEXT,
    trend_score INTEGER,
    competition_level TEXT, -- Easy | Medium | Hard
    recommended_time TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Analitik per konten (dibaca useStore.fetchInitialData sebagai
-- 'content_analytics'; bentuknya mengikuti tipe ContentAnalytics di
-- src/types.ts). Beda dari content_platform_analytics di atas yang dipakai
-- refresh analytics YouTube — keduanya dipertahankan.
CREATE TABLE IF NOT EXISTS public.content_analytics (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID,
    platform TEXT NOT NULL,
    account_id TEXT,
    content_id TEXT,
    external_content_id TEXT,
    title TEXT,
    thumbnail_url TEXT,
    posted_at TIMESTAMPTZ,
    views BIGINT DEFAULT 0,
    likes BIGINT DEFAULT 0,
    comments BIGINT DEFAULT 0,
    shares BIGINT DEFAULT 0,
    watch_time BIGINT DEFAULT 0,
    engagement_rate FLOAT DEFAULT 0,
    data_status TEXT DEFAULT 'real', -- real | mock | partial | cached
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Log hasil publish per platform (server.ts insert: content_id, platform,
-- status, message, uploaded_video_url, uploaded_video_id).
-- content_id sengaja TEXT (bukan UUID/FK): pemanggil memakai id string dari
-- frontend yang tidak selalu UUID murni.
CREATE TABLE IF NOT EXISTS public.upload_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    content_id TEXT,
    platform TEXT,
    status TEXT, -- posted | failed | processing
    message TEXT,
    uploaded_video_url TEXT,
    uploaded_video_id TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Snapshot analitik YouTube harian (server.ts upsert onConflict
-- 'account_id,created_at' dengan created_at = tanggal YYYY-MM-DD).
CREATE TABLE IF NOT EXISTS public.analytics_snapshots (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    account_id TEXT NOT NULL,
    platform TEXT DEFAULT 'youtube',
    total_views BIGINT DEFAULT 0,
    total_watch_time BIGINT DEFAULT 0,
    total_subscribers BIGINT DEFAULT 0,
    total_likes BIGINT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE (account_id, created_at)
);

-- Index pendukung (aman diulang).
CREATE INDEX IF NOT EXISTS idx_connected_accounts_platform ON public.connected_accounts (platform, status);
CREATE INDEX IF NOT EXISTS idx_connected_accounts_external ON public.connected_accounts (external_id);
CREATE INDEX IF NOT EXISTS idx_contents_status_schedule ON public.contents (status, schedule_date);
CREATE INDEX IF NOT EXISTS idx_upload_logs_content ON public.upload_logs (content_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_trend_ideas_created ON public.trend_ideas (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_analytics_account ON public.content_analytics (account_id, created_at DESC);
-- content_platform_analytics butuh unique ini: kode upsert memakai
-- onConflict 'account_id,external_content_id' (tanpa ini upsert gagal).
CREATE UNIQUE INDEX IF NOT EXISTS idx_content_platform_analytics_unique
    ON public.content_platform_analytics (account_id, external_content_id);

-- 2026-12-02: frontend uses the anon key with no Supabase Auth (single-user app).
-- RLS enabled with no policy blocks all anon reads (Connected Accounts showed
-- empty even though the server saved accounts). Disable RLS on app tables.
ALTER TABLE connected_accounts DISABLE ROW LEVEL SECURITY;
ALTER TABLE contents DISABLE ROW LEVEL SECURITY;
ALTER TABLE trend_ideas DISABLE ROW LEVEL SECURITY;
ALTER TABLE content_analytics DISABLE ROW LEVEL SECURITY;
ALTER TABLE content_platform_analytics DISABLE ROW LEVEL SECURITY;
ALTER TABLE platform_analytics_snapshots DISABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_snapshots DISABLE ROW LEVEL SECURITY;
ALTER TABLE upload_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE scheduled_uploads DISABLE ROW LEVEL SECURITY;
