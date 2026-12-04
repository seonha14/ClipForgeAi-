/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Shared publishing-analytics UI (Wahdx dashboard model, ClipForge
// brutalism style). Used by BOTH the Overview Dashboard (default view:
// Last 30 days, all platforms) and the Analytics page (with Period +
// Platform controls). Every number comes from
// GET /api/analytics/publishing — never fabricated, mocked, or
// random-generated. Zero/empty states show 0 or an honest empty state.
//
// OMITTED ON PURPOSE — "Requests by source": scheduled_uploads has NO
// source/mode column (no way to tell a v1-API post from a web-UI post),
// so the card is left out rather than invented.

import React from 'react';
import { Link } from 'react-router-dom';
import {
  Youtube,
  Music,
  Instagram,
  Facebook,
  Activity,
  Send,
  Repeat,
  CheckCircle2,
  XCircle,
  Percent,
  Crown,
  Upload,
  Users,
  LayoutGrid,
} from 'lucide-react';
import { StatCard, GlassCard } from '../../components/ui/Cards';
import {
  StatCardGridSkeleton,
  PublishingStatSkeleton,
  ChartSkeleton,
  TableSkeleton,
  OfflineRetry,
} from '../Skeleton';
import { formatNumber, cn } from '../../lib/utils';
import type { Platform } from '../../types';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import type {
  PublishingAnalytics,
  PublishingWorkspace,
} from '../../lib/usePublishingAnalytics';

export function platformIcon(platform: Platform, size = 12) {
  if (platform === 'youtube') return <Youtube size={size} className="text-rose-500" />;
  if (platform === 'tiktok') return <Music size={size} className="text-cyan-600" />;
  if (platform === 'instagram') return <Instagram size={size} className="text-purple-600" />;
  return <Facebook size={size} className="text-blue-600" />;
}

export function platformLabel(platform: Platform): string {
  if (platform === 'facebook_reels') return 'Facebook';
  return platform.charAt(0).toUpperCase() + platform.slice(1);
}

// Workspace status — Wahdx "Workspace status" model, real counts.
// No Upgrade button: ClipForge has no billing, a dead Upgrade button
// would be fake UI. No quota denominator: uploads show as a plain
// count, never "N / 12".
export function WorkspaceStatusCards({
  workspace,
  loading = false,
}: {
  workspace: PublishingWorkspace | null;
  loading?: boolean;
}) {
  const inactiveAccounts =
    (workspace?.connectedAccounts ?? 0) - (workspace?.connectedActive ?? 0);
  // While the publishing endpoint is still loading, show skeleton cards
  // in the exact same grid so the layout does not jump when data lands.
  if (loading) {
    return (
      <div className="space-y-6">
        <h3 className="text-xs font-black text-neo-text uppercase tracking-widest">
          Workspace status
        </h3>
        <StatCardGridSkeleton count={4} />
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <h3 className="text-xs font-black text-neo-text uppercase tracking-widest">
        Workspace status
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <GlassCard className="p-5">
          <div className="flex justify-between items-start mb-4">
            <p className="text-neo-text/70 text-xs font-black uppercase tracking-wider">
              Current plan
            </p>
            <div
              className="p-2 bg-brand-cyan/20 rounded-lg text-brand-cyan border-2 border-neo-border"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              <Crown size={16} />
            </div>
          </div>
          <h3 className="text-2xl font-black text-neo-text tracking-tight">
            {workspace?.plan ?? 'Free'}
          </h3>
          <p className="text-xs text-neo-text/50 font-bold mt-1">No billing yet</p>
        </GlassCard>

        <GlassCard className="p-5">
          <div className="flex justify-between items-start mb-4">
            <p className="text-neo-text/70 text-xs font-black uppercase tracking-wider">
              Uploads this period
            </p>
            <div
              className="p-2 bg-brand-cyan/20 rounded-lg text-brand-cyan border-2 border-neo-border"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              <Upload size={16} />
            </div>
          </div>
          <h3 className="text-2xl font-black text-neo-text tracking-tight">
            {workspace ? formatNumber(workspace.uploadsThisPeriod) : '—'}
          </h3>
          <p className="text-xs text-neo-text/50 font-bold mt-1">published</p>
        </GlassCard>

        <GlassCard className="p-5">
          <div className="flex justify-between items-start mb-4">
            <p className="text-neo-text/70 text-xs font-black uppercase tracking-wider">
              Connected accounts
            </p>
            <div
              className="p-2 bg-brand-cyan/20 rounded-lg text-brand-cyan border-2 border-neo-border"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              <Users size={16} />
            </div>
          </div>
          <h3 className="text-2xl font-black text-neo-text tracking-tight">
            {workspace
              ? `${workspace.connectedActive} / ${workspace.connectedAccounts}`
              : '—'}
          </h3>
          <p className="text-xs text-neo-text/50 font-bold mt-1">
            {workspace
              ? inactiveAccounts === 0
                ? 'No inactive accounts'
                : `${inactiveAccounts} inactive`
              : '—'}{' '}
            ·{' '}
            <Link to="/app/accounts" className="text-brand-purple hover:underline">
              Manage
            </Link>
          </p>
        </GlassCard>

        <GlassCard className="p-5">
          <div className="flex justify-between items-start mb-4">
            <p className="text-neo-text/70 text-xs font-black uppercase tracking-wider">
              Platforms active
            </p>
            <div
              className="p-2 bg-brand-cyan/20 rounded-lg text-brand-cyan border-2 border-neo-border"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              <LayoutGrid size={16} />
            </div>
          </div>
          <h3 className="text-2xl font-black text-neo-text tracking-tight">
            {workspace ? `${workspace.platformsActive} / 4` : '—'}
          </h3>
          <p className="text-xs text-neo-text/50 font-bold mt-1">
            platforms with an active account
          </p>
        </GlassCard>
      </div>
    </div>
  );
}

// Publishing analytics — Wahdx "Publishing analytics" model: outcome
// stat cards, "Published vs failed" daily chart, "By platform" table.
// `controls` (e.g. the Analytics page's Period dropdown) and `tabs`
// (its platform filter) render in the section header / below it.
export function PublishingAnalyticsSection({
  data,
  loading,
  error,
  onRetry,
  rangeLabel,
  platformChip,
  controls,
  tabs,
}: {
  data: PublishingAnalytics | null;
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
  rangeLabel: string;
  platformChip?: string;
  controls?: React.ReactNode;
  tabs?: React.ReactNode;
}) {
  const totals = data?.totals;
  const hasAttempts = (data?.daily || []).some((d) => d.published + d.failed > 0);
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h3 className="text-xl font-black text-neo-text">Publishing analytics</h3>
          <p className="text-xs text-neo-text/50 font-bold">
            Publishing outcomes for {rangeLabel}.
          </p>
        </div>
        {controls}
      </div>

      {tabs}

      {/* Fetch failed (internet dropped mid-load): the skeleton stays on
          screen below instead of a blank page, with a retry. */}
      {error && !data && onRetry && <OfflineRetry onRetry={onRetry} />}

      {/* Outcome stat cards — every number from scheduled_uploads */}
      {loading && !data ? (
        <PublishingStatSkeleton />
      ) : (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
        <StatCard
          label="Requests"
          value={totals ? formatNumber(totals.requests) : '—'}
          icon={Send}
        />
        <StatCard
          label="Attempts"
          value={totals ? formatNumber(totals.attempts) : '—'}
          icon={Repeat}
        />
        <StatCard
          label="Published"
          value={totals ? formatNumber(totals.published) : '—'}
          icon={CheckCircle2}
        />
        <StatCard
          label="Failed"
          value={totals ? formatNumber(totals.failed) : '—'}
          icon={XCircle}
        />
        <StatCard
          label="Success rate"
          value={
            totals
              ? totals.successRate === null
                ? '--'
                : `${totals.successRate}%`
              : '—'
          }
          icon={Percent}
        />
      </div>
      )}

      {/* Published vs failed — daily attempts in UTC */}
      <GlassCard className="h-[400px] flex flex-col p-8">
        <div className="flex items-center justify-between mb-10">
          <div>
            <h3 className="text-xl font-black text-neo-text">Published vs failed</h3>
            <p className="text-xs text-neo-text/50 font-bold">
              Daily attempts in UTC. Today is a partial day.
            </p>
          </div>
          {platformChip && (
            <span className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest hidden sm:inline-block">
              {platformChip}
            </span>
          )}
        </div>
        <div className="flex-1 w-full">
          {loading && !data ? (
            <ChartSkeleton className="h-full" />
          ) : !hasAttempts ? (
            <div className="h-full flex flex-col items-center justify-center border-3 border-dashed border-neo-border rounded-lg gap-3">
              <Activity size={32} className="text-neo-text/20" />
              <p className="text-neo-text/50 text-sm font-bold">
                No publishing attempts in this period yet
              </p>
              <p className="text-neo-text/30 text-xs font-medium">
                Publish or schedule a video to see outcomes here.
              </p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.daily || []}>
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
                  dataKey="published"
                  name="Published"
                  stroke="#14b8a6"
                  strokeWidth={3}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="failed"
                  name="Failed"
                  stroke="#f43f5e"
                  strokeWidth={3}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="flex items-center justify-center gap-6 mt-4">
          <span className="flex items-center gap-2 text-xs font-bold text-neo-text/60">
            <span className="w-3 h-3 rounded-full bg-[#f43f5e] border-2 border-neo-border inline-block" />
            Failed
          </span>
          <span className="flex items-center gap-2 text-xs font-bold text-neo-text/60">
            <span className="w-3 h-3 rounded-full bg-[#14b8a6] border-2 border-neo-border inline-block" />
            Published
          </span>
        </div>
      </GlassCard>

      {/* By platform — real rows only, 4 ClipForge platforms */}
      <div className="space-y-6">
        <div>
          <h3 className="text-xl font-black text-neo-text">By platform</h3>
          <p className="text-xs text-neo-text/50 font-bold">
            Publishing outcomes per platform in this period.
          </p>
        </div>
        <GlassCard className="p-6 overflow-x-auto">
          {loading && !data ? (
            <TableSkeleton rows={4} />
          ) : (
          <table className="w-full text-left min-w-[520px]">
            <thead>
              <tr className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest border-b-2 border-neo-border">
                <th className="pb-3 pr-4">Platform</th>
                <th className="pb-3 pr-4 text-right">Attempts</th>
                <th className="pb-3 pr-4 text-right">Published</th>
                <th className="pb-3 pr-4 text-right">Failed</th>
                <th className="pb-3 text-right">Rate</th>
              </tr>
            </thead>
            <tbody>
              {(data?.byPlatform || []).map((row) => (
                <tr
                  key={row.platform}
                  className="border-b-2 border-neo-border/10 last:border-b-0 text-sm font-bold text-neo-text"
                >
                  <td className="py-3 pr-4">
                    <span className="flex items-center gap-2">
                      {platformIcon(row.platform, 14)}
                      {platformLabel(row.platform)}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-right">{formatNumber(row.attempts)}</td>
                  <td className="py-3 pr-4 text-right text-teal-600">
                    {formatNumber(row.published)}
                  </td>
                  <td className="py-3 pr-4 text-right text-rose-500">
                    {formatNumber(row.failed)}
                  </td>
                  <td className="py-3 text-right">
                    {row.rate === null ? '—' : `${row.rate}%`}
                  </td>
                </tr>
              ))}
              {(!data || data.byPlatform.length === 0) && !loading && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-sm font-bold text-neo-text/50">
                    No publishing data in this period yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
