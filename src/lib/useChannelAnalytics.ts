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

import { useState, useEffect, useCallback, useRef } from 'react';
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
  skipped?: string[];
  errors?: string[];
}

// Client-side cache for channel analytics (v1.8.4, item 3).
//
// Reopening Analytics used to re-fetch everything: on a slow connection
// the page sat on skeletons for seconds. The payload is now cached in
// localStorage per query (platform/period/account/rankBy/limit), TTL
// 15 min to match the server-side cache. On open, cached data renders
// immediately with a "Cached" indicator while a background refresh
// revalidates; if the refresh fails or the user is offline, the cached
// data stays on screen with a retry — never a blank page (consistent
// with the v1.8.2 skeleton/offline work). The 15-min server-side
// refresh throttle is untouched: this only caches GET responses, and
// manual Refresh still POSTs /api/analytics/refresh.
const ANALYTICS_CACHE_PREFIX = 'clipforge:analytics:v1:';
const ANALYTICS_CACHE_TTL_MS = 15 * 60 * 1000;

interface AnalyticsCacheEntry {
  savedAt: number;
  data: ChannelAnalyticsData;
}

function readAnalyticsCache(key: string): AnalyticsCacheEntry | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AnalyticsCacheEntry;
    if (!parsed || typeof parsed.savedAt !== 'number' || !parsed.data) return null;
    if (parsed.data.platform === undefined) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeAnalyticsCache(key: string, data: ChannelAnalyticsData): void {
  try {
    window.localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data } satisfies AnalyticsCacheEntry));
  } catch {
    // Storage full or unavailable (private mode): evict older analytics
    // caches and retry once; if that fails, run uncached.
    try {
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(ANALYTICS_CACHE_PREFIX) && k !== key) window.localStorage.removeItem(k);
      }
      window.localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data } satisfies AnalyticsCacheEntry));
    } catch {
      /* run uncached */
    }
  }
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
  // DEF-06: accounts the server skipped (15-min cache still fresh) —
  // surfaced so a Refresh that fetched nothing says so.
  const [refreshSkipped, setRefreshSkipped] = useState<string[] | null>(null);
  // Item 3: is the data on screen from the local cache (stale until the
  // background refresh lands), and when was it cached?
  const [fromCache, setFromCache] = useState(false);
  const [cachedAt, setCachedAt] = useState<number | null>(null);
  const [revalidating, setRevalidating] = useState(false);

  const cacheKey = `${ANALYTICS_CACHE_PREFIX}${platform}:${period}:${account}:${rankBy}:${limit}`;

  // DEF-02: request-sequence guard. Tab switches fire a new load() each
  // time with no cleanup, and GET /channels is slow (live platform API
  // calls) — the previous tab's fetch resolves after the next tab's, and
  // the unconditional setData below let the last resolver win, so each
  // tab showed the previous tab's payload. A superseded fetch now
  // applies nothing, and a payload for another platform never applies.
  const requestSeq = useRef(0);

  const load = useCallback(async (opts?: { background?: boolean }) => {
    const background = !!opts?.background;
    const mySeq = ++requestSeq.current;
    if (!background) setError(null);
    if (background) setRevalidating(true);
    try {
      const res = await fetch(
        `/api/analytics/channels?platform=${platform}&period=${period}&account=${encodeURIComponent(account)}&rankBy=${rankBy}&limit=${limit}`
      );
      if (!res.ok) throw new Error(`Channel analytics failed (HTTP ${res.status})`);
      const json = (await res.json()) as ChannelAnalyticsData;
      if (mySeq !== requestSeq.current) return; // superseded by a newer tab/filter
      if (json.platform !== platform) return; // belt-and-braces: never apply another platform's payload
      setData(json);
      setFromCache(false);
      setCachedAt(null);
      writeAnalyticsCache(cacheKey, json);
    } catch (e: any) {
      // Keep whatever is on screen (cached data or a previous fetch) —
      // a failed refresh must never blank the page.
      if (mySeq !== requestSeq.current) return;
      setError(e?.message || 'Failed to load channel analytics');
    } finally {
      if (mySeq !== requestSeq.current) return;
      if (background) setRevalidating(false);
      else setLoading(false);
    }
  }, [platform, period, account, rankBy, limit, cacheKey]);

  useEffect(() => {
    // Show cached data immediately, then revalidate in the background —
    // unless the cache is still fresh (<15 min, matching the server-side
    // cache TTL), in which case a re-fetch would return the same payload
    // and only costs a round-trip on a slow connection.
    // No cache: the usual loading state (skeletons) + foreground fetch.
    const cached = readAnalyticsCache(cacheKey);
    // DEF-02: never render a cached payload for another platform.
    if (cached && cached.data.platform !== platform) {
      setData(null);
      setFromCache(false);
      setCachedAt(null);
      setLoading(true);
      void load();
    } else if (cached) {
      setData(cached.data);
      setCachedAt(cached.savedAt);
      setFromCache(true);
      setError(null);
      setLoading(false);
      if (Date.now() - cached.savedAt >= ANALYTICS_CACHE_TTL_MS) {
        void load({ background: true });
      }
    } else {
      setData(null);
      setFromCache(false);
      setCachedAt(null);
      setLoading(true);
      void load();
    }
    // DEF-02: switching tabs invalidates any in-flight fetch.
    return () => { requestSeq.current++; };
  }, [cacheKey, load]);

  // Manual sync: POST /api/analytics/refresh re-fetches every connected
  // account from its platform (throttled to once per 15 min per account
  // server-side), then this page reloads from the fresh snapshots.
  const refresh = useCallback(async () => {
    setRefreshing(true);
    setRefreshErrors(null);
    setRefreshSkipped(null);
    try {
      const res = await fetch('/api/analytics/refresh', { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as ChannelRefreshResult;
      if (!res.ok) throw new Error(body?.message || `Refresh failed (HTTP ${res.status})`);
      if (body?.errors?.length) setRefreshErrors(body.errors);
      if (body?.skipped?.length) setRefreshSkipped(body.skipped);
      await load();
    } catch (e: any) {
      setError(e?.message || 'Failed to refresh channel analytics');
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const cachedLabel = cachedAt
    ? new Date(cachedAt).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: 'UTC',
      }) + ' UTC'
    : null;

  return { data, loading, error, refreshing, refreshErrors, refreshSkipped, refresh, reload: load, fromCache, cachedLabel, revalidating };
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
