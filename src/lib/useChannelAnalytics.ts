/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Channel-analytics data (Wahdx model, ClipForge brutalism style).
//
// The Analytics page reads ONLY GET /api/analytics/channels — never the
// publishing endpoint (that is Dashboard-only) and NEVER the old
// unifiedAnalytics store (useStore.ts still has a demo-mode MOCK fallback
// with invented numbers; it must never feed this page).
//
// Every number comes from the server: snapshot totals written by POST
// /api/analytics/refresh, live profile stats, Top videos, and (YouTube)
// daily views. A metric the token cannot fetch comes back null with a
// needs_reconnect state — the UI renders "—" + reason + Reconnect,
// never 0 and never a placeholder number.

import { useState, useEffect, useCallback } from 'react';
import type { Platform } from '../types';

export type ChannelPlatform = Platform;
export type ChannelPeriod = '7d' | '30d';
export type ChannelRankBy = 'views' | 'likes' | 'newest';

export interface ChannelStats {
  followers: number | null;
  following: number | null;
  likes: number | null;
  videos: number | null;
  views: number | null;
}

export interface ChannelAccountEntry {
  id: string;
  name: string;
  handle: string | null;
  avatarUrl: string | null;
  status: string;
  state: 'ok' | 'never_synced' | 'expired' | 'needs_reconnect';
  stateReason: string | null;
  missingScope: string | null;
  stats: ChannelStats;
  snapshotAt: string | null;
}

export interface ChannelCard {
  key: string;
  label: string;
  value: number | null;
  state: 'ok' | 'needs_reconnect' | 'expired' | 'unavailable';
  reason: string | null;
}

export interface ChannelTopVideo {
  rank: number;
  accountId: string;
  accountName: string;
  title: string;
  thumbnailUrl: string | null;
  permalinkUrl: string | null;
  platformLabel: string;
  views: number | null;
  likes: number | null;
  publishedAt: string | null;
}

export interface ChannelDailyPoint {
  date: string;
  label: string;
  views: number;
}

export interface ChannelRankOption {
  id: string;
  label: string;
}

export interface ChannelAnalyticsData {
  platform: ChannelPlatform;
  period: ChannelPeriod;
  rangeLabel: string;
  updatedAt: string;
  updatedLabel: string;
  snapshotAt: string | null;
  accounts: ChannelAccountEntry[];
  totals: ChannelStats;
  cards: ChannelCard[];
  rankOptions: ChannelRankOption[];
  rankBy: string;
  limit: number;
  topVideos: ChannelTopVideo[];
  topVideosState: 'ok' | 'needs_reconnect' | 'empty';
  topVideosReason: string | null;
  topVideosMissingScope: string | null;
  dailyViews: ChannelDailyPoint[] | null;
  dailyViewsState:
    | 'ok'
    | 'needs_reconnect'
    | 'needs_enable'
    | 'quota_limited'
    | 'empty'
    | 'unsupported';
  dailyViewsReason: string | null;
  dailyViewsEnableUrl: string | null;
}

export interface ChannelRefreshResult {
  message: string;
  refreshed: number;
  errors?: string[];
}

export function useChannelAnalytics(
  platform: ChannelPlatform,
  period: ChannelPeriod,
  account: string,
  rankBy: ChannelRankBy,
  limit: number
) {
  const [data, setData] = useState<ChannelAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshErrors, setRefreshErrors] = useState<string[] | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(
        `/api/analytics/channels?platform=${platform}&period=${period}&account=${encodeURIComponent(account)}&rankBy=${rankBy}&limit=${limit}`
      );
      if (!res.ok) throw new Error(`Channel analytics failed (HTTP ${res.status})`);
      setData((await res.json()) as ChannelAnalyticsData);
    } catch (e: any) {
      setError(e?.message || 'Failed to load channel analytics');
    } finally {
      setLoading(false);
    }
  }, [platform, period, account, rankBy, limit]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // Manual sync: POST /api/analytics/refresh re-fetches every connected
  // account from its platform (throttled to once per 15 min per account
  // server-side), then this page reloads from the fresh snapshots.
  const refresh = useCallback(async () => {
    setRefreshing(true);
    setRefreshErrors(null);
    try {
      const res = await fetch('/api/analytics/refresh', { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as ChannelRefreshResult;
      if (!res.ok) throw new Error(body?.message || `Refresh failed (HTTP ${res.status})`);
      if (body?.errors?.length) setRefreshErrors(body.errors);
      await load();
    } catch (e: any) {
      setError(e?.message || 'Failed to refresh channel analytics');
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  return { data, loading, error, refreshing, refreshErrors, refresh, reload: load };
}

// "Nov 4, 2026 – Dec 3, 2026 UTC" (Wahdx wording, UTC dates).
export function channelRangeLabel(period: ChannelPeriod): string {
  const days = period === '7d' ? 7 : 30;
  const end = new Date();
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - (days - 1));
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
  return `${fmt(start)} – ${fmt(end)} UTC`;
}
