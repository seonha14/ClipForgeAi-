/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Shared publishing-analytics data (Wahdx dashboard model).
//
// Both the Overview Dashboard and the Analytics page read the same
// GET /api/analytics/publishing endpoint — no duplicated fetch logic.
// The endpoint aggregates the owner's scheduled_uploads rows:
//   requests  = rows CREATED in the period (created_at, UTC).
//   attempts  = rows that left `queued` (published + failed + uploading).
//   successRate = published / attempts (null when attempts is 0).

import { useState, useEffect, useCallback } from 'react';
import type { Platform } from '../types';

export type PublishingPeriod = '7d' | '30d';
export type PublishingPlatformFilter = 'all' | Platform;

export interface PublishingTotals {
  requests: number;
  attempts: number;
  published: number;
  failed: number;
  successRate: number | null;
}

export interface PublishingDay {
  date: string;
  label: string;
  published: number;
  failed: number;
}

export interface PublishingPlatformRow {
  platform: Platform;
  attempts: number;
  published: number;
  failed: number;
  rate: number | null;
}

export interface PublishingWorkspace {
  plan: string;
  uploadsThisPeriod: number;
  connectedAccounts: number;
  connectedActive: number;
  platformsActive: number;
}

export interface PublishingAnalytics {
  period: PublishingPeriod;
  platform: string;
  totals: PublishingTotals;
  daily: PublishingDay[];
  byPlatform: PublishingPlatformRow[];
  workspace: PublishingWorkspace;
}

export function usePublishingAnalytics(
  period: PublishingPeriod,
  platform: PublishingPlatformFilter
) {
  const [data, setData] = useState<PublishingAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(
        `/api/analytics/publishing?period=${period}&platform=${platform}`
      );
      if (!res.ok) throw new Error(`Publishing analytics failed (HTTP ${res.status})`);
      setData((await res.json()) as PublishingAnalytics);
    } catch (e: any) {
      setError(e?.message || 'Failed to load publishing analytics');
    } finally {
      setLoading(false);
    }
  }, [period, platform]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  return { data, loading, error, refresh: load };
}

// "Nov 4, 2026 – Dec 3, 2026 UTC" (Wahdx wording, UTC dates).
export function publishingRangeLabel(period: PublishingPeriod): string {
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
