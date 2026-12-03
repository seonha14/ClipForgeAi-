/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Eye,
  Heart,
  Users,
  Video,
  Youtube,
  Music,
  Instagram,
  Facebook,
  RefreshCw,
  Activity,
  Play,
  BarChart3,
} from 'lucide-react';
import { StatCard, SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { formatNumber, cn } from '../lib/utils';
import type { Platform } from '../types';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

// Analytics page (Wahdx-style, ClipForge brutalism).
//
// Replaces the old parked "Channel Analytics" page (operational metrics +
// publishing-activity bar chart, unrouted since the slim menu). The old
// version is preserved in git history if any of it is ever wanted back.
//
// The Dashboard already fetches + normalizes everything this page needs
// (unifiedAnalytics: overview + per-platform snapshots + content rows), so
// this page derives all of its views client-side from the store and never
// refetches per platform.
//
// Platform filter is LOCAL single-select state on purpose: the store's
// activePlatforms / togglePlatformFilter drive the Dashboard's multi-select
// filter, and touching them from here (or calling fetchUnifiedAnalytics
// with a single platform, which REPLACES the store's content rows with that
// platform's) would disturb the Dashboard. The Dashboard stays exactly
// as-is.
//
// HONESTY RULE (2026-12-03 analytics fix): only YouTube currently has a
// real stats path. TikTok needs the video.list scope (NOT in the app's
// approved scopes, app under review) and IG/FB insights need extra
// permissions, so those platforms have NO snapshot. A platform without a
// snapshot shows '--' on the stat cards and the empty states below —
// numbers are NEVER fabricated, mocked, or random-generated here.

type PlatformFilter = 'all' | Platform;

const FILTER_TABS: { id: PlatformFilter; label: string; icon?: React.ElementType }[] = [
  { id: 'all', label: 'All' },
  { id: 'youtube', label: 'YouTube', icon: Youtube },
  { id: 'tiktok', label: 'TikTok', icon: Music },
  { id: 'instagram', label: 'Instagram', icon: Instagram },
  { id: 'facebook_reels', label: 'Facebook', icon: Facebook },
];

const ALL_PLATFORMS: Platform[] = ['youtube', 'tiktok', 'instagram', 'facebook_reels'];

function platformIcon(platform: Platform, size = 12) {
  if (platform === 'youtube') return <Youtube size={size} className="text-rose-500" />;
  if (platform === 'tiktok') return <Music size={size} className="text-cyan-600" />;
  if (platform === 'instagram') return <Instagram size={size} className="text-purple-600" />;
  return <Facebook size={size} className="text-blue-600" />;
}

function platformLabel(platform: Platform): string {
  if (platform === 'facebook_reels') return 'Facebook';
  return platform.charAt(0).toUpperCase() + platform.slice(1);
}

export default function Analytics() {
  const {
    unifiedAnalytics,
    isLoading: storeLoading,
    refreshUnifiedAnalytics,
    fetchUnifiedAnalytics,
  } = useStore();
  const [selected, setSelected] = useState<PlatformFilter>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [rankBy, setRankBy] = useState<'views' | 'likes'>('views');
  const [showCount, setShowCount] = useState<number>(10);

  useEffect(() => {
    // Cache-aware: no-op when the Dashboard's boot fetch is still fresh.
    fetchUnifiedAnalytics();
  }, [fetchUnifiedAnalytics]);

  // Platforms the current filter covers.
  const covered: Platform[] = selected === 'all' ? ALL_PLATFORMS : [selected];

  // Same aggregation as the Dashboard's filteredOverview, driven by the
  // local single-select instead of the store's multi-select.
  const filteredOverview = React.useMemo(() => {
    if (!unifiedAnalytics) return null;
    const overview = unifiedAnalytics.overview;
    if (selected === 'all') return overview;
    const snap = unifiedAnalytics.platforms[selected];
    if (!snap) return null;
    const filteredContent = unifiedAnalytics.content.filter((c) => c.platform === selected);
    const totalViews = snap.totalViews ?? 0;
    const totalLikes = snap.totalLikes ?? 0;
    const totalComments = snap.totalComments ?? 0;
    const engagementRate =
      totalViews > 0 ? ((totalLikes + totalComments) / totalViews) * 100 : 0;
    return {
      ...overview,
      totalViews,
      totalLikes,
      totalSubscribers: snap.totalSubscribers ?? 0,
      engagementRate,
      contentCount: filteredContent.length,
    };
  }, [unifiedAnalytics, selected]);

  // Honest empty state (same rule as the Dashboard): a selected platform
  // with NO snapshot at all shows '--', not 0. 'All' uses the aggregate.
  const hasFilteredData = React.useMemo(() => {
    if (!unifiedAnalytics) return false;
    if (selected === 'all') {
      return unifiedAnalytics.overview.totalViews > 0 || unifiedAnalytics.content.length > 0;
    }
    return !!unifiedAnalytics.platforms?.[selected];
  }, [unifiedAnalytics, selected]);

  const filteredContent = React.useMemo(
    () => (unifiedAnalytics?.content || []).filter((c) => covered.includes(c.platform)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unifiedAnalytics, selected]
  );

  // 7-day views chart data — same construction as the Dashboard.
  const currentChartData = React.useMemo(() => {
    if (!unifiedAnalytics || unifiedAnalytics.content.length === 0) {
      return Array.from({ length: 7 }).map((_, i) => ({
        name: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i],
        views: 0,
      }));
    }
    const days = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d.toISOString().split('T')[0];
    });
    return days.map((day) => {
      const entry = filteredContent.filter((v) => (v.postedAt || '').startsWith(day));
      return {
        name: new Date(day).toLocaleDateString([], { weekday: 'short' }),
        views: entry.reduce((acc, curr) => acc + curr.views, 0),
      };
    });
  }, [unifiedAnalytics, filteredContent]);

  // Top videos — Wahdx "Top videos" style, ranked by views (or likes).
  // Content rows carry no permalink field, so no links are rendered here;
  // inventing one would be a fake link.
  const topVideos = React.useMemo(() => {
    const key = rankBy === 'views' ? 'views' : 'likes';
    return [...filteredContent].sort((a, b) => b[key] - a[key]).slice(0, showCount);
  }, [filteredContent, rankBy, showCount]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await refreshUnifiedAnalytics();
    setIsRefreshing(false);
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <SectionHeader
          title="Analytics"
          description={
            selected === 'all'
              ? 'Performance across all platforms.'
              : `${platformLabel(selected)} performance.`
          }
        />
        <button
          onClick={handleManualRefresh}
          disabled={isRefreshing}
          className="p-3 bg-neo-surface hover:bg-brand-lime/30 rounded-lg border-2 border-neo-border text-neo-text transition-all disabled:opacity-50 self-start md:self-auto"
          style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          aria-label="Refresh analytics"
          title="Refresh analytics"
        >
          <RefreshCw size={18} className={cn(isRefreshing && 'animate-spin')} />
        </button>
      </div>

      {/* Platform filter sub-menu — single-select tabs, Wahdx-style.
          All + the 4 ClipForge platforms only (no Threads: ClipForge does
          not publish there). */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter analytics by platform">
        {FILTER_TABS.map((tab) => {
          const TabIcon = tab.icon;
          const active = selected === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              onClick={() => setSelected(tab.id)}
              className={cn(
                'px-3 py-1.5 rounded-lg border-2 border-neo-border text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5',
                active
                  ? 'bg-brand-yellow text-neo-text'
                  : 'bg-neo-surface text-neo-text/50 hover:text-neo-text'
              )}
              style={active ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
            >
              {TabIcon && <TabIcon size={12} />}
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Snapshot stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          label="Total Views"
          value={hasFilteredData ? formatNumber(filteredOverview?.totalViews ?? 0) : '--'}
          icon={Eye}
        />
        <StatCard
          label="Total Likes"
          value={hasFilteredData ? formatNumber(filteredOverview?.totalLikes ?? 0) : '--'}
          icon={Heart}
        />
        <StatCard
          label="Followers"
          value={hasFilteredData ? formatNumber(filteredOverview?.totalSubscribers ?? 0) : '--'}
          icon={Users}
        />
        <StatCard
          label="Videos"
          value={hasFilteredData ? formatNumber(filteredOverview?.contentCount ?? 0) : '--'}
          icon={Video}
        />
      </div>
      {!hasFilteredData && unifiedAnalytics && !storeLoading && (
        <div className="text-center py-2">
          <p className="text-[10px] font-bold text-neo-text/40 uppercase tracking-widest">
            {selected === 'all'
              ? 'No analytics data yet — connect platforms and sync to see real performance data'
              : `No real stats for ${platformLabel(selected)} yet — only YouTube has a live stats connection`}
          </p>
        </div>
      )}

      {/* Performance Statistics — same 7-day views chart as the Dashboard */}
      <GlassCard className="h-[400px] flex flex-col p-8">
        <div className="flex items-center justify-between mb-10">
          <div>
            <h3 className="text-xl font-black text-neo-text">Performance Statistics</h3>
            <p className="text-xs text-neo-text/50 font-bold">Views over the last 7 days</p>
          </div>
          <div className="flex gap-2">
            <Badge variant="info">Views</Badge>
          </div>
        </div>
        <div className="flex-1 w-full">
          {currentChartData.every((d) => d.views === 0) ? (
            <div className="h-full flex flex-col items-center justify-center border-3 border-dashed border-neo-border rounded-lg gap-3">
              <Activity size={32} className="text-neo-text/20" />
              <p className="text-neo-text/50 text-sm font-bold">No view data yet</p>
              <p className="text-neo-text/30 text-xs font-medium">
                Publish content and sync to see performance here.
              </p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={currentChartData}>
                <defs>
                  <linearGradient id="colorViewsAnalytics" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(26,26,26,0.1)" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#1a1a1a', fontSize: 10, fontWeight: 700 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#1a1a1a', fontSize: 10, fontWeight: 700 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#ffffff', border: '3px solid #1a1a1a', borderRadius: '8px', boxShadow: '4px 4px 0px 0px #1a1a1a' }}
                  itemStyle={{ color: '#1a1a1a', fontWeight: 700 }}
                />
                <Area type="monotone" dataKey="views" stroke="#06b6d4" strokeWidth={3} fillOpacity={1} fill="url(#colorViewsAnalytics)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </GlassCard>

      {/* Top videos — Wahdx "Top videos" style ranked list */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h3 className="text-xl font-black text-neo-text">
              Top {selected === 'all' ? '' : `${platformLabel(selected)} `}Videos
            </h3>
            <p className="text-xs text-neo-text/50 font-bold">
              Videos published in this period; metrics are lifetime totals.
            </p>
          </div>
          <div className="flex items-end gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest">
                Rank by
              </span>
              <select
                value={rankBy}
                onChange={(e) => setRankBy(e.target.value as 'views' | 'likes')}
                className="px-3 py-2 bg-neo-surface border-2 border-neo-border rounded-lg text-xs font-black text-neo-text"
                style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
              >
                <option value="views">Top views</option>
                <option value="likes">Most liked</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest">
                Show
              </span>
              <select
                value={showCount}
                onChange={(e) => setShowCount(Number(e.target.value))}
                className="px-3 py-2 bg-neo-surface border-2 border-neo-border rounded-lg text-xs font-black text-neo-text"
                style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
              >
                <option value={5}>5 posts</option>
                <option value={10}>10 posts</option>
              </select>
            </label>
          </div>
        </div>

        {topVideos.length === 0 ? (
          <div className="p-10 border-3 border-dashed border-neo-border rounded-lg text-center">
            <BarChart3 className="mx-auto text-neo-text/30 mb-4" size={32} />
            <p className="text-neo-text/50 text-sm font-bold">No ranked videos yet</p>
            <p className="text-neo-text/30 text-xs font-medium mt-1">
              {selected === 'all'
                ? 'Publish content and sync to see the top videos here.'
                : `No videos with views for ${platformLabel(selected)} yet.`}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {topVideos.map((item, idx) => (
              <GlassCard
                key={`${item.platform}-${item.id}`}
                hoverable={false}
                className="p-4 flex items-center gap-4"
              >
                <span
                  className="text-lg font-black text-neo-text/40 w-8 shrink-0 text-center"
                  aria-label={`Rank ${idx + 1}`}
                >
                  {idx + 1}
                </span>
                <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 border-2 border-neo-border">
                  {item.thumbnailUrl ? (
                    <img src={item.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-neo-bg flex items-center justify-center">
                      <Play size={16} className="text-neo-text/30" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {platformIcon(item.platform)}
                    <h4 className="text-sm font-black text-neo-text truncate">{item.title}</h4>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      <Eye size={10} className="text-neo-text/50" />
                      <span className="text-xs font-bold text-neo-text">
                        {formatNumber(item.views)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Heart size={10} className="text-neo-text/50" />
                      <span className="text-xs font-bold text-neo-text">
                        {formatNumber(item.likes)}
                      </span>
                    </div>
                  </div>
                </div>
                <span
                  className="text-[8px] font-black text-neo-text uppercase tracking-widest bg-brand-yellow px-2 py-1 rounded border-2 border-neo-border shrink-0 hidden sm:inline-block"
                  style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                >
                  Rank #{idx + 1}
                </span>
              </GlassCard>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
