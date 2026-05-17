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

-- Storage: A public bucket named 'videos' (override via SUPABASE_VIDEO_BUCKET env var) is auto-created on server startup if it does not exist. Supabase Storage admin permissions on the service-role key are required.
