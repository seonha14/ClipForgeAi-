/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Youtube,
  Music,
  Instagram,
  Facebook,
  RefreshCw,
} from 'lucide-react';
import { SectionHeader } from '../components/ui/Cards';
import { cn } from '../lib/utils';
import type { Platform } from '../types';
import {
  usePublishingAnalytics,
  publishingRangeLabel,
  type PublishingPeriod,
  type PublishingPlatformFilter,
} from '../lib/usePublishingAnalytics';
import {
  WorkspaceStatusCards,
  PublishingAnalyticsSection,
  platformLabel,
} from '../components/analytics/PublishingAnalytics';

// Analytics page — PUBLISHING analytics (Wahdx dashboard model).
//
// Aggregates the owner's scheduled_uploads rows via the shared
// usePublishingAnalytics hook (GET /api/analytics/publishing) —
// publishing outcomes, NOT social metrics. Views / likes / followers
// live on the Overview Dashboard, not here (user correction
// 2026-12-03 16:42 WIB: "bagian dashboard jangan kasih analytics
// sosmed tapi analytics schedule post").
//
// The Overview Dashboard shows the same sections in their default
// view (Last 30 days, all platforms); this page adds the Period +
// Platform controls for detailed filtering.
//
// OMITTED ON PURPOSE — "Requests by source": scheduled_uploads has NO
// source/mode column (no way to tell a v1-API post from a web-UI post),
// so the card is left out rather than invented.

type PlatformFilter = PublishingPlatformFilter;

const FILTER_TABS: { id: PlatformFilter; label: string; icon?: React.ElementType }[] = [
  { id: 'all', label: 'All' },
  { id: 'youtube', label: 'YouTube', icon: Youtube },
  { id: 'tiktok', label: 'TikTok', icon: Music },
  { id: 'instagram', label: 'Instagram', icon: Instagram },
  { id: 'facebook_reels', label: 'Facebook', icon: Facebook },
];

export default function Analytics() {
  const [selected, setSelected] = useState<PlatformFilter>('all');
  const [period, setPeriod] = useState<PublishingPeriod>('30d');
  const { data, loading, error, refresh } = usePublishingAnalytics(period, selected);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await refresh();
    setIsRefreshing(false);
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <SectionHeader
          title="Analytics"
          description="Publishing outcomes across your connected accounts."
        />
        <button
          onClick={handleManualRefresh}
          disabled={isRefreshing || loading}
          className="p-3 bg-neo-surface hover:bg-brand-lime/30 rounded-lg border-2 border-neo-border text-neo-text transition-all disabled:opacity-50 self-start md:self-auto"
          style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          aria-label="Refresh analytics"
          title="Refresh analytics"
        >
          <RefreshCw size={18} className={cn((isRefreshing || loading) && 'animate-spin')} />
        </button>
      </div>

      {error && (
        <div className="p-4 border-3 border-rose-500 bg-rose-50 rounded-lg text-sm font-bold text-rose-800">
          {error}
        </div>
      )}

      <WorkspaceStatusCards workspace={data?.workspace ?? null} />

      <PublishingAnalyticsSection
        data={data}
        loading={loading}
        rangeLabel={publishingRangeLabel(period)}
        platformChip={selected === 'all' ? 'All platforms' : platformLabel(selected as Platform)}
        controls={
          <div className="flex items-end gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest">
                Period
              </span>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as PublishingPeriod)}
                className="px-3 py-2 bg-neo-surface border-2 border-neo-border rounded-lg text-xs font-black text-neo-text"
                style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
              >
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
              </select>
            </label>
          </div>
        }
        tabs={
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Filter analytics by platform"
          >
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
        }
      />
    </div>
  );
}
