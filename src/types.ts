/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Platform = 'youtube' | 'tiktok' | 'instagram' | 'facebook_reels';
export type ContentStatus = 'draft' | 'queued' | 'scheduling' | 'uploading' | 'published' | 'failed' | 'archived' | 'scheduled' | 'processing' | 'posted';

export interface ScheduledUpload {
  id: string;
  userId?: string;
  platform: Platform;
  accountId: string;
  // UUID of the linked contents (Library) row. Must be the REAL contents
  // UUID — a random short id never matches contents.id and silently
  // breaks Library status sync.
  contentId?: string;
  title: string;
  description: string;
  hashtags: string[];
  videoUrl: string;
  thumbnailUrl?: string;
  scheduledAt: string;
  timezone: string;
  status: ContentStatus;
  publishResult?: any;
  retryCount?: number;
  lastError?: string;
  createdAt: string;
}

export type DataStatus = 'real' | 'mock' | 'partial' | 'cached' | 'not-connected';

export interface AnalyticsSnapshot {
  id: string;
  platform: Platform;
  accountId: string;
  totalViews: number;
  totalLikes: number;
  totalComments: number;
  totalShares: number;
  totalSubscribers: number;
  totalWatchTime: number;
  engagementRate: number;
  dataStatus: DataStatus;
  createdAt: string;
}

export interface ContentAnalytics {
  id: string;
  platform: Platform;
  accountId: string;
  contentId?: string;
  externalContentId: string;
  title: string;
  thumbnailUrl: string;
  postedAt: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  watchTime: number;
  engagementRate: number;
  dataStatus: DataStatus;
  visibility?: 'public' | 'private' | 'unlisted';
  performanceStatus?: PerformanceStatus;
}

export interface UnifiedAnalytics {
  overview: {
    totalViews: number;
    totalLikes: number;
    totalComments: number;
    totalShares: number;
    totalSubscribers: number;
    totalWatchTime: number;
    engagementRate: number;
    contentCount: number;
    bestPlatform: Platform;
  };
  platforms: Record<Platform, AnalyticsSnapshot | null>;
  content: ContentAnalytics[];
  lastRefresh: string;
}

export type PerformanceStatus = 'high' | 'medium' | 'low';
export type TrendScore = 'High' | 'Medium' | 'Low';
export type CompetitionLevel = 'Easy' | 'Medium' | 'Hard';

export interface Content {
  id: string;
  title: string;
  description: string;
  caption: string;
  hashtags: string[];
  thumbnailUrl: string;
  videoUrl: string;
  platforms: Platform[];
  scheduleDate: string;
  scheduleTime: string;
  visibility: 'public' | 'private' | 'unlisted';
  status: ContentStatus;
  createdAt: string;
}

export interface ConnectedAccount {
  id: string;
  platform: Platform;
  accountName: string;
  username?: string;
  platform_account_id?: string;
  avatarUrl?: string;
  status: 'connected' | 'disconnected' | 'expired' | 'active';
  // P0 (C1): OAuth tokens NEVER reach the browser. The server only sends
  // hasToken (does this row hold a real token server-side?).
  hasToken?: boolean;
  expiresAt?: string;
  createdAt: string;
  // How this account connected (server-derived from the row's payload):
  // "instagram_direct" = Instagram Login (no Facebook Page), undefined =
  // legacy rows, which all came via a Facebook Page.
  authMethod?: string;
}

// Account Group (Wahdx model, 2026-12-03): a named set of connected
// accounts. Picking one in the Upload Center selects all its accounts.
// accountIds are ConnectedAccount ids; members that were disconnected
// since are ignored silently at selection time.
export interface AccountGroup {
  id: string;
  name: string;
  accountIds: string[];
  createdAt: string;
}

export interface TrendIdea {
  id: string;
  keyword: string;
  targetAudience: string;
  contentStyle: string;
  platformTarget: Platform;
  idea: string;
  title: string;
  description: string;
  hashtags: string[];
  hook: string;
  angle: string;
  cta: string;
  trendScore: TrendScore;
  competitionLevel: CompetitionLevel;
  recommendedTime: string;
  createdAt: string;
}

export interface UploadLog {
  id: string;
  contentId: string;
  platform: Platform;
  status: ContentStatus;
  message: string;
  uploadedVideoUrl?: string;
  uploadedVideoId?: string;
  createdAt: string;
}

export interface VideoPerformance {
  id: string;
  title: string;
  thumbnail: string;
  publishedAt: string;
  visibility: string;
  statistics: {
    viewCount: string;
    likeCount: string;
    commentCount: string;
    favoriteCount: string;
  };
  analytics: {
    views: number;
    likes: number;
    comments: number;
    avgViewDuration: number;
    estimatedMinutesWatched: number;
    subscribersGained: number;
  };
}

export interface DashboardStats {
  totalContent: number;
  scheduledPosts: number;
  postedContent: number;
  failedUploads: number;
  trendOpportunities: number;
  totalViews: number;
  totalLikes: number;
  engagementRate: number;
  subscribers: number;
}
