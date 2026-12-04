/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Analytics page — CHANNEL analytics (Wahdx model, ClipForge brutalism).
//
// Views, followers/subscribers and total videos per channel/platform, so
// the user does not need to open each platform's studio app. Reads ONLY
// GET /api/analytics/channels (see src/lib/useChannelAnalytics) — never
// the publishing endpoint and never the old unifiedAnalytics store.
//
// DO-NOT-DUPLICATE (user correction 2026-12-04 04:51 WIB): this page
// contains ZERO Dashboard attributes — no Requests/Attempts/Published/
// Failed/Success rate, no Published-vs-failed chart, no By-platform
// publishing table, no Workspace status cards, no Next Post / queue /
// activity feed. Those stay Dashboard-only.
//
// Structure (copied from Wahdx, NOT its dark theme — ClipForge keeps its
// bright neo-brutalist style): platform pill tabs → snapshot card
// (date range, Updated + LIVE badge, Refresh, ACCOUNT + PERIOD) → honest
// note (totals are CURRENT snapshots) → stat cards adapted per platform
// → Accounts table → Top videos → Daily channel views (YouTube only).
//
// Honesty: a metric the token cannot fetch renders "—" + reason + a
// Reconnect action — never 0, never a placeholder number.

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Youtube,
  Music,
  Instagram,
  Facebook,
  RefreshCw,
  Users,
  UserPlus,
  Heart,
  Video,
  Eye,
  Activity,
  ExternalLink,
} from 'lucide-react';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import SafeImg from '../components/SafeImg';
import { TableSkeleton, ChartSkeleton, OfflineRetry } from '../components/Skeleton';
import { cn, formatNumber } from '../lib/utils';
import type { Platform } from '../types';
import {
  useChannelAnalytics,
  type ChannelPlatform,
  type ChannelPeriod,
  type ChannelRankBy,
  type ChannelCard,
  type ChannelAccountEntry,
  type ChannelTopVideo,
} from '../lib/useChannelAnalytics';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

const PLATFORM_TABS: { id: ChannelPlatform; label: string; icon: React.ElementType }[] = [
  { id: 'youtube', label: 'YouTube', icon: Youtube },
  { id: 'tiktok', label: 'TikTok', icon: Music },
  { id: 'instagram', label: 'Instagram', icon: Instagram },
  { id: 'facebook_reels', label: 'Facebook', icon: Facebook },
];

const PLATFORM_META: Record<
  ChannelPlatform,
  { title: string; description: string; note: string; openLabel: string }
> = {
  youtube: {
    title: 'YouTube analytics.',
    description:
      'Review the current audience snapshot across your YouTube channels, plus daily views and your latest or top-performing videos.',
    note: 'YouTube analytics are estimates and can lag public counters by up to two days.',
    openLabel: 'YouTube',
  },
  tiktok: {
    title: 'TikTok analytics.',
    description:
      'Review the current audience snapshot across your TikTok accounts, plus your latest or top-performing videos.',
    note: 'TikTok profile metrics are current totals captured when analytics was fetched; the selected date range does not change these totals.',
    openLabel: 'TikTok',
  },
  instagram: {
    title: 'Instagram analytics.',
    description:
      'Review the current audience snapshot across your Instagram accounts, plus your latest or top-performing videos.',
    note: 'Instagram profile metrics are current totals captured when analytics was fetched; the selected date range does not change these totals. Video totals count Reels and video posts.',
    openLabel: 'Instagram',
  },
  facebook_reels: {
    title: 'Facebook analytics.',
    description:
      'Review the current audience snapshot across your Facebook Pages, plus your latest or top-performing videos.',
    note: 'Facebook Page metrics are current totals captured when analytics was fetched; the selected date range does not change these totals. Views are a 28-day total from Page insights.',
    openLabel: 'Facebook',
  },
};

function platformLabel(platform: Platform): string {
  if (platform === 'facebook_reels') return 'Facebook';
  return platform.charAt(0).toUpperCase() + platform.slice(1);
}

// Shared by the desktop Top videos table and the mobile stacked cards, so
// the metric value can never drift between the two layouts.
function topVideoMetric(v: ChannelTopVideo, rankBy: string): string {
  if (rankBy === 'likes') return v.likes === null ? '—' : formatNumber(v.likes);
  if (rankBy === 'newest')
    return v.publishedAt
      ? new Date(v.publishedAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          timeZone: 'UTC',
        })
      : '—';
  return v.views === null ? '—' : formatNumber(v.views);
}

const CARD_ICONS: Record<string, React.ElementType> = {
  followers: Users,
  following: UserPlus,
  likes: Heart,
  videos: Video,
  views: Eye,
};

function statusBadge(state: ChannelAccountEntry['state']) {
  if (state === 'ok') return <Badge variant="success">Synced</Badge>;
  if (state === 'never_synced') return <Badge variant="warning">Not synced</Badge>;
  if (state === 'expired') return <Badge variant="error">Expired</Badge>;
  return <Badge variant="error">Needs reconnect</Badge>;
}

function AccountAvatar({ entry }: { entry: ChannelAccountEntry }) {
  // v1.4.3: a failed avatar load used to show the browser's broken-image
  // icon (the YouTube avatar URL is an external yt3.ggpht.com URL). Fall
  // back to the initial letter instead.
  const initials = (
    <span className="w-10 h-10 rounded-full bg-brand-yellow border-2 border-neo-border flex items-center justify-center text-sm font-black text-neo-text shrink-0">
      {(entry.name || '?').charAt(0).toUpperCase()}
    </span>
  );
  if (!entry.avatarUrl) return initials;
  return (
    <SafeImg
      src={entry.avatarUrl}
      alt=""
      className="w-10 h-10 rounded-full border-2 border-neo-border object-cover shrink-0"
      fallback={initials}
      loading="eager"
    />
  );
}

function ChannelStatCard({ card }: { card: ChannelCard }) {
  const Icon = CARD_ICONS[card.key] || Activity;
  const unavailable = card.state !== 'ok';
  return (
    <GlassCard className="p-5">
      <div className="flex justify-between items-start mb-4">
        <p className="text-neo-text/70 text-xs font-black uppercase tracking-wider">{card.label}</p>
        <div
          className="p-2 bg-brand-cyan/20 rounded-lg text-brand-cyan border-2 border-neo-border"
          style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
        >
          <Icon size={16} />
        </div>
      </div>
      <h3 className="text-2xl font-black text-neo-text tracking-tight">
        {card.value === null ? '—' : formatNumber(card.value)}
      </h3>
      {unavailable && card.reason && (
        <p className="text-xs text-neo-text/60 font-bold mt-2 leading-snug">{card.reason}</p>
      )}
      {unavailable && (card.state === 'needs_reconnect' || card.state === 'expired' ||
        // DEF-06: fallback — an "unavailable" card whose reason tells the
        // user to reconnect still links, even if the server did not
        // promote its state (future scope gaps).
        (card.state === 'unavailable' && /reconnect/i.test(card.reason || ''))) && (
        <Link
          to="/app/accounts"
          className="inline-block mt-2 text-xs font-black text-brand-purple hover:underline"
        >
          Reconnect account →
        </Link>
      )}
    </GlassCard>
  );
}

export default function Analytics() {
  const [platform, setPlatform] = useState<ChannelPlatform>('youtube');
  const [period, setPeriod] = useState<ChannelPeriod>('30d');
  const [account, setAccount] = useState<string>('all');
  const [rankBy, setRankBy] = useState<ChannelRankBy>('views');
  const [limit, setLimit] = useState<number>(10);

  const { data: rawData, loading, error, refreshing, refreshErrors, refreshSkipped, refresh, reload, fromCache, cachedLabel, revalidating } = useChannelAnalytics(
    platform,
    period,
    account,
    rankBy,
    limit
  );

  // DEF-02 (render guard): never render a payload for another platform —
  // a superseded fetch or stale cache shows skeletons/empty states, never
  // the wrong platform's numbers. (The hook also sequence-guards load().)
  const data = rawData?.platform === platform ? rawData : null;

  const meta = PLATFORM_META[platform];
  const accounts = data?.accounts ?? [];
  const effectiveRankBy = data?.rankBy || rankBy;
  const metricColumn =
    effectiveRankBy === 'likes' ? 'Likes' : effectiveRankBy === 'newest' ? 'Published' : 'Views';

  const handleTab = (id: ChannelPlatform) => {
    setPlatform(id);
    setAccount('all');
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <SectionHeader
          title="Analytics"
          description="Channel performance across your connected accounts — no need to open each platform's studio app."
        />
        <button
          onClick={refresh}
          disabled={refreshing || loading}
          className="p-3 bg-neo-surface hover:bg-brand-lime/30 rounded-lg border-2 border-neo-border text-neo-text transition-all disabled:opacity-50 self-start md:self-auto"
          style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          aria-label="Refresh analytics"
          // DEF-06: say why the button is disabled instead of going silent.
          title={loading ? 'Loading analytics…' : refreshing ? 'Refreshing analytics…' : 'Refresh analytics'}
        >
          <RefreshCw size={18} className={cn((refreshing || loading || revalidating) && 'animate-spin')} />
        </button>
      </div>

      {error && (
        <div className="p-4 border-3 border-rose-500 bg-rose-50 rounded-lg text-sm font-bold text-rose-800">
          {error}
        </div>
      )}

      {/* Platform pill tabs — horizontally scrollable, 4 platforms only */}
      <div
        className="flex gap-2 overflow-x-auto scrollbar-hide snap-x pb-1"
        role="tablist"
        aria-label="Filter analytics by platform"
      >
        {PLATFORM_TABS.map((tab) => {
          const TabIcon = tab.icon;
          const active = platform === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              onClick={() => handleTab(tab.id)}
              className={cn(
                'px-4 py-2 rounded-lg border-2 border-neo-border text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 shrink-0 snap-start',
                active
                  ? 'bg-brand-yellow text-neo-text'
                  : 'bg-neo-surface text-neo-text/50 hover:text-neo-text'
              )}
              style={active ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
            >
              <TabIcon size={14} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Per-platform title + description */}
      <div>
        <h2 className="text-3xl font-black text-neo-text mb-2">{meta.title}</h2>
        <p className="text-neo-text/80 text-base font-medium max-w-2xl">{meta.description}</p>
      </div>

      {!data && (loading || error) ? (
        <div className="space-y-6" aria-busy="true" aria-live="polite">
          {/* Snapshot skeleton: title + meta lines + refresh button +
              stat cards, mirroring the real snapshot card below. */}
          <div
            className="bg-neo-surface border-3 border-neo-border rounded-lg p-6 space-y-4"
            style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          >
            <div className="h-6 w-64 rounded skeleton-shimmer" />
            <div className="h-4 w-40 rounded skeleton-shimmer opacity-60" />
            <div className="h-10 w-32 rounded-lg skeleton-shimmer" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-20 rounded-lg skeleton-shimmer" />
              ))}
            </div>
          </div>
          <TableSkeleton rows={5} />
          {/* Fetch failed (internet dropped mid-load): the skeleton stays
              on screen instead of a blank page, with a retry. */}
          {error && <OfflineRetry onRetry={() => reload()} />}
        </div>
      ) : (
        <>
          {/* Current profile snapshot */}
          <GlassCard className="p-6" hoverable={false}>
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <span className="px-3 py-1 bg-brand-cyan/20 text-neo-text text-[10px] font-black uppercase tracking-widest rounded-md border-2 border-neo-border">
                {platformLabel(platform)}
              </span>
              <h3 className="text-xl font-black text-neo-text">Current profile snapshot</h3>
            </div>
            <p className="text-sm font-bold text-neo-text/70">{data?.rangeLabel}</p>
            <p className="text-sm font-bold text-neo-text/70 mt-1 flex flex-wrap items-center gap-2">
              Updated {data?.updatedLabel ?? '—'}
              <Badge variant="success">Live</Badge>
              {fromCache && <Badge variant="warning">Cached</Badge>}
            </p>
            {/* Item 3: the data on screen came from the local cache —
                show when it was cached so the user can judge staleness;
                a background refresh is already running (or the cache is
                still fresh). */}
            {fromCache && cachedLabel && (
              <p className="text-xs font-bold text-amber-700 mt-1">
                Showing cached data from {cachedLabel} — refreshes automatically when online.
              </p>
            )}
            <button
              onClick={refresh}
              disabled={refreshing || loading}
              className="mt-5 w-full sm:w-auto px-5 py-2.5 bg-neo-surface hover:bg-brand-lime/30 rounded-lg border-2 border-neo-border text-sm font-black text-neo-text transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              // DEF-06: busy label + title so a disabled Refresh explains itself.
              title={loading ? 'Loading analytics…' : refreshing ? 'Refreshing analytics…' : 'Refresh analytics'}
            >
              <RefreshCw size={16} className={cn((refreshing || revalidating) && 'animate-spin')} />
              {refreshing ? 'Refreshing…' : loading ? 'Loading…' : 'Refresh'}
            </button>
            <div className="flex flex-col sm:flex-row gap-4 mt-5">
              <label className="flex flex-col gap-1 flex-1">
                <span className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest">
                  Account
                </span>
                <select
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  className="px-3 py-2 bg-neo-surface border-2 border-neo-border rounded-lg text-xs font-black text-neo-text"
                  style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                >
                  <option value="all">All accounts</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 flex-1">
                <span className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest">
                  Period
                </span>
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as ChannelPeriod)}
                  className="px-3 py-2 bg-neo-surface border-2 border-neo-border rounded-lg text-xs font-black text-neo-text"
                  style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                >
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                </select>
              </label>
            </div>
            {refreshErrors && refreshErrors.length > 0 && (
              <div className="mt-4 p-3 border-2 border-amber-500 bg-amber-50 rounded-lg text-xs font-bold text-amber-800 space-y-1">
                <p>Refresh partially complete:</p>
                {refreshErrors.map((e, i) => (
                  <p key={i}>• {e}</p>
                ))}
              </div>
            )}
            {/* DEF-06: the server skips accounts whose 15-min cache is
                still fresh — say so instead of a silent "success". */}
            {refreshSkipped && refreshSkipped.length > 0 && (
              <div className="mt-4 p-3 border-2 border-neo-border/30 bg-neo-surface rounded-lg text-xs font-bold text-neo-text/70 space-y-1">
                <p>Already fresh — no new data fetched for:</p>
                {refreshSkipped.map((s, i) => (
                  <p key={i}>• {s}</p>
                ))}
              </div>
            )}
          </GlassCard>

          {/* Item 3: background refresh failed while cached data is on
              screen — the cached data stays visible (never a blank page)
              and the retry sits here, next to the data it refreshes. */}
          {error && data && <OfflineRetry onRetry={() => reload()} />}

          {/* Honest note — totals are CURRENT snapshots, not period totals */}
          <div className="p-5 bg-brand-cyan/15 border-3 border-neo-border rounded-lg text-sm font-bold text-neo-text leading-relaxed"
            style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
          >
            {meta.note}
          </div>

          {/* Stat cards — per platform, server-defined */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-6">
            {(data?.cards ?? []).map((card) => (
              <ChannelStatCard key={card.key} card={card} />
            ))}
            {(!data || data.cards.length === 0) && !loading && (
              <p className="col-span-full text-sm font-bold text-neo-text/50">
                No accounts connected for this platform yet.{' '}
                <Link to="/app/accounts" className="text-brand-purple hover:underline">
                  Connect one →
                </Link>
              </p>
            )}
          </div>

          {/* Accounts table */}
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-black text-neo-text">Accounts</h3>
              <p className="text-xs text-neo-text/50 font-bold">
                Current profile snapshot totals for each account.
              </p>
            </div>
            <GlassCard className="p-6 md:overflow-x-auto" hoverable={false}>
              {/* Desktop table — unchanged. Mobile gets stacked cards below. */}
              <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left min-w-[560px]">
                <thead>
                  <tr className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest border-b-2 border-neo-border">
                    <th className="pb-3 pr-4">Account</th>
                    <th className="pb-3 pr-4 text-right">
                      {platform === 'youtube' ? 'Subscribers' : 'Followers'}
                    </th>
                    <th className="pb-3 pr-4 text-right">Videos</th>
                    <th className="pb-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((a) => (
                    <tr
                      key={a.id}
                      className="border-b-2 border-neo-border/10 last:border-b-0 text-sm font-bold text-neo-text"
                    >
                      <td className="py-3 pr-4">
                        <span className="flex items-center gap-3">
                          <AccountAvatar entry={a} />
                          <span>
                            <span className="block">{a.name}</span>
                            {a.state !== 'ok' && a.stateReason && (
                              <span className="block text-xs font-bold text-neo-text/50 mt-0.5">
                                {a.stateReason}
                              </span>
                            )}
                          </span>
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right">
                        {a.stats.followers === null ? '—' : formatNumber(a.stats.followers)}
                      </td>
                      <td className="py-3 pr-4 text-right">
                        {a.stats.videos === null ? '—' : formatNumber(a.stats.videos)}
                      </td>
                      <td className="py-3 text-right">
                        <span className="inline-flex flex-col items-end gap-1">
                          {statusBadge(a.state)}
                          {(a.state === 'needs_reconnect' || a.state === 'expired') && (
                            <Link
                              to="/app/accounts"
                              className="text-xs font-black text-brand-purple hover:underline"
                            >
                              Reconnect →
                            </Link>
                          )}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {accounts.length === 0 && !loading && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-sm font-bold text-neo-text/50">
                        No {platformLabel(platform)} account connected yet.{' '}
                        <Link to="/app/accounts" className="text-brand-purple hover:underline">
                          Connect one →
                        </Link>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              </div>
              {/* Mobile stacked cards — below md only: avatar + name on top,
                  followers/videos/status in a bottom row. Same data, zero
                  horizontal scrolling. */}
              <div className="md:hidden space-y-4">
                {accounts.map((a) => (
                  <article
                    key={a.id}
                    className="border-2 border-neo-border/20 rounded-lg p-4"
                  >
                    <div className="flex items-center gap-3">
                      <AccountAvatar entry={a} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-neo-text truncate">
                          {a.name}
                        </span>
                        {a.state !== 'ok' && a.stateReason && (
                          <span className="block text-xs font-bold text-neo-text/50 mt-0.5 leading-snug">
                            {a.stateReason}
                          </span>
                        )}
                      </span>
                      {statusBadge(a.state)}
                    </div>
                    <div className="flex items-center gap-6 border-t-2 border-neo-border/10 mt-3 pt-3">
                      <span>
                        <span className="block text-sm font-black text-neo-text">
                          {a.stats.followers === null ? '—' : formatNumber(a.stats.followers)}
                        </span>
                        <span className="block text-[10px] font-black text-neo-text/50 uppercase tracking-widest">
                          {platform === 'youtube' ? 'Subscribers' : 'Followers'}
                        </span>
                      </span>
                      <span>
                        <span className="block text-sm font-black text-neo-text">
                          {a.stats.videos === null ? '—' : formatNumber(a.stats.videos)}
                        </span>
                        <span className="block text-[10px] font-black text-neo-text/50 uppercase tracking-widest">
                          Videos
                        </span>
                      </span>
                      {(a.state === 'needs_reconnect' || a.state === 'expired') && (
                        <Link
                          to="/app/accounts"
                          className="ml-auto text-xs font-black text-brand-purple hover:underline shrink-0"
                        >
                          Reconnect →
                        </Link>
                      )}
                    </div>
                  </article>
                ))}
                {accounts.length === 0 && !loading && (
                  <p className="py-6 text-center text-sm font-bold text-neo-text/50">
                    No {platformLabel(platform)} account connected yet.{' '}
                    <Link to="/app/accounts" className="text-brand-purple hover:underline">
                      Connect one →
                    </Link>
                  </p>
                )}
              </div>
            </GlassCard>
          </div>

          {/* Top videos */}
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-black text-neo-text">
                Top {platformLabel(platform)} videos
              </h3>
              <p className="text-xs text-neo-text/50 font-bold">
                Videos published in this period; metrics are lifetime totals.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest">
                  Rank by
                </span>
                <select
                  value={effectiveRankBy}
                  onChange={(e) => setRankBy(e.target.value as ChannelRankBy)}
                  className="px-3 py-2 bg-neo-surface border-2 border-neo-border rounded-lg text-xs font-black text-neo-text"
                  style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                >
                  {(data?.rankOptions ?? []).map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest">
                  Show
                </span>
                <select
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  className="px-3 py-2 bg-neo-surface border-2 border-neo-border rounded-lg text-xs font-black text-neo-text"
                  style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                >
                  <option value={5}>5 posts</option>
                  <option value={10}>10 posts</option>
                  <option value={20}>20 posts</option>
                </select>
              </label>
            </div>
            <GlassCard className="p-6 md:overflow-x-auto" hoverable={false}>
              {data?.topVideosState === 'needs_reconnect' ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm font-black text-neo-text">Top videos need a reconnect</p>
                  <p className="text-sm font-bold text-neo-text/60 max-w-md mx-auto">
                    {data.topVideosReason}
                  </p>
                  <Link
                    to="/app/accounts"
                    className="inline-block px-4 py-2 bg-brand-yellow rounded-lg border-2 border-neo-border text-xs font-black text-neo-text"
                    style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                  >
                    Reconnect account →
                  </Link>
                </div>
              ) : (
                <>
                {/* Desktop table — unchanged. Mobile gets stacked cards below. */}
                <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left min-w-[640px]">
                  <thead>
                    <tr className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest border-b-2 border-neo-border">
                      <th className="pb-3 pr-4">Rank</th>
                      <th className="pb-3 pr-4">Account</th>
                      <th className="pb-3 pr-4">Post</th>
                      <th className="pb-3 text-right">{metricColumn}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.topVideos ?? []).map((v) => (
                      <tr
                        key={`${v.accountId}-${v.rank}`}
                        className="border-b-2 border-neo-border/10 last:border-b-0 text-sm font-bold text-neo-text align-top"
                      >
                        <td className="py-4 pr-4">{v.rank}</td>
                        <td className="py-4 pr-4">{v.accountName}</td>
                        <td className="py-4 pr-4">
                          <span className="flex items-start gap-3">
                            {v.thumbnailUrl ? (
                              <SafeImg
                                src={v.thumbnailUrl}
                                alt=""
                                className="w-16 h-16 rounded-lg border-2 border-neo-border object-cover shrink-0"
                                fallback={
                                  <span className="w-16 h-16 rounded-lg bg-brand-yellow border-2 border-neo-border flex items-center justify-center shrink-0">
                                    <Video size={20} />
                                  </span>
                                }
                              />
                            ) : (
                              <span className="w-16 h-16 rounded-lg bg-brand-yellow border-2 border-neo-border flex items-center justify-center shrink-0">
                                <Video size={20} />
                              </span>
                            )}
                            <span>
                              <span className="block line-clamp-3 max-w-[220px]">
                                {v.title || '(no title)'}
                              </span>
                              <span className="block text-xs font-bold text-neo-text/50 mt-1">
                                Video
                              </span>
                              {v.permalinkUrl && (
                                <a
                                  href={v.permalinkUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-black text-brand-purple hover:underline mt-1"
                                >
                                  Open on {v.platformLabel}
                                  <ExternalLink size={12} />
                                </a>
                              )}
                            </span>
                          </span>
                        </td>
                        <td className="py-4 text-right">
                          {topVideoMetric(v, effectiveRankBy)}
                        </td>
                      </tr>
                    ))}
                    {(data?.topVideos ?? []).length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-sm font-bold text-neo-text/50">
                          {data?.topVideosReason || 'No videos in this period yet.'}
                          {accounts.length > 0 && data?.topVideosState === 'empty' && (
                            <>
                              {' '}
                              <button
                                onClick={refresh}
                                className="text-brand-purple hover:underline font-black"
                              >
                                Tap Refresh to fetch.
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                </div>
                {/* Mobile stacked cards — below md only: rank + title on top
                    (wraps, max 3 lines, never clipped at the edges), then a
                    bottom row with the metric + open link. Same data, zero
                    horizontal scrolling. */}
                <div className="md:hidden space-y-4">
                  {(data?.topVideos ?? []).map((v) => (
                    <article
                      key={`${v.accountId}-${v.rank}`}
                      className="border-2 border-neo-border/20 rounded-lg p-4"
                    >
                      <div className="flex items-start gap-3">
                        <span className="shrink-0 w-7 h-7 rounded-md bg-brand-yellow border-2 border-neo-border flex items-center justify-center text-xs font-black text-neo-text">
                          {v.rank}
                        </span>
                        <span className="min-w-0 flex-1 block text-sm font-bold text-neo-text leading-snug break-words line-clamp-3">
                          {v.title || '(no title)'}
                        </span>
                      </div>
                      <div className="flex items-start gap-3 mt-3">
                        {v.thumbnailUrl ? (
                          <SafeImg
                            src={v.thumbnailUrl}
                            alt=""
                            className="w-14 h-14 rounded-lg border-2 border-neo-border object-cover shrink-0"
                            fallback={
                              <span className="w-14 h-14 rounded-lg bg-brand-yellow border-2 border-neo-border flex items-center justify-center shrink-0">
                                <Video size={20} />
                              </span>
                            }
                          />
                        ) : (
                          <span className="w-14 h-14 rounded-lg bg-brand-yellow border-2 border-neo-border flex items-center justify-center shrink-0">
                            <Video size={20} />
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold text-neo-text truncate">
                            {v.accountName}
                          </span>
                          <span className="block text-xs font-bold text-neo-text/50 mt-1">
                            Video
                          </span>
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 border-t-2 border-neo-border/10 mt-3 pt-3">
                        <span>
                          <span className="block text-sm font-black text-neo-text">
                            {topVideoMetric(v, effectiveRankBy)}
                          </span>
                          <span className="block text-[10px] font-black text-neo-text/50 uppercase tracking-widest">
                            {metricColumn}
                          </span>
                        </span>
                        {v.permalinkUrl && (
                          <a
                            href={v.permalinkUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-black text-brand-purple hover:underline shrink-0"
                          >
                            Open on {v.platformLabel}
                            <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                  {(data?.topVideos ?? []).length === 0 && (
                    <p className="py-8 text-center text-sm font-bold text-neo-text/50">
                      {data?.topVideosReason || 'No videos in this period yet.'}
                      {accounts.length > 0 && data?.topVideosState === 'empty' && (
                        <>
                          {' '}
                          <button
                            onClick={refresh}
                            className="text-brand-purple hover:underline font-black"
                          >
                            Tap Refresh to fetch.
                          </button>
                        </>
                      )}
                    </p>
                  )}
                </div>
                </>
              )}
            </GlassCard>
          </div>

          {/* Daily channel views — YouTube only (Analytics API) */}
          {platform === 'youtube' && (
            <div className="space-y-6">
              <GlassCard className="p-6 md:p-8 flex flex-col" hoverable={false}>
                <h3 className="text-xl font-black text-neo-text">Daily channel views</h3>
                <p className="text-xs text-neo-text/50 font-bold mt-1">
                  Views per UTC day. Today is a partial day.
                </p>
                <p className="text-xs font-bold text-amber-700 mt-1">
                  YouTube analytics are estimates and can lag public counters by up to two days.
                </p>
                <div className="h-[300px] w-full mt-6">
                  {loading && !data ? (
                    <ChartSkeleton className="h-full" />
                  ) : data?.dailyViewsState === 'ok' && data.dailyViews ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={data.dailyViews}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="rgba(26,26,26,0.1)"
                        />
                        <XAxis
                          dataKey="label"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#1a1a1a', fontSize: 10, fontWeight: 700 }}
                          dy={10}
                        />
                        <YAxis
                          allowDecimals={false}
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#1a1a1a', fontSize: 10, fontWeight: 700 }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#ffffff',
                            border: '3px solid #1a1a1a',
                            borderRadius: '8px',
                            boxShadow: '4px 4px 0px 0px #1a1a1a',
                          }}
                          itemStyle={{ color: '#1a1a1a', fontWeight: 700 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="views"
                          name="Views"
                          stroke="#1a1a1a"
                          strokeWidth={3}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : data?.dailyViewsState === 'needs_enable' ? (
                    <div className="h-full flex flex-col items-center justify-center border-3 border-dashed border-neo-border rounded-lg gap-3 p-6 text-center">
                      <Activity size={32} className="text-neo-text/20" />
                      <p className="text-neo-text/60 text-sm font-bold max-w-md">
                        {data.dailyViewsReason}
                      </p>
                      {data.dailyViewsEnableUrl && (
                        <a
                          href={data.dailyViewsEnableUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sm font-black text-brand-purple hover:underline"
                        >
                          Enable YouTube Analytics API <ExternalLink size={14} />
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center border-3 border-dashed border-neo-border rounded-lg gap-3 p-6 text-center">
                      <Activity size={32} className="text-neo-text/20" />
                      <p className="text-neo-text/50 text-sm font-bold">
                        {data?.dailyViewsReason || 'No profile activity in this period.'}
                      </p>
                      {data?.dailyViewsState === 'needs_reconnect' && (
                        <Link
                          to="/app/accounts"
                          className="text-sm font-black text-brand-purple hover:underline"
                        >
                          Reconnect account →
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </GlassCard>
            </div>
          )}
        </>
      )}
    </div>
  );
}
