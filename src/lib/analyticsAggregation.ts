/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Analytics aggregation utilities.
 * Computes real operational metrics from store data (scheduledQueue, accounts, uploadLogs, contents).
 * No external dependencies — pure functions only.
 */

import type { ScheduledUpload, ConnectedAccount, UploadLog, Content, Platform, ContentStatus } from '../types';

// ─── Types ────────────────────────────────────────────────────────────

export interface OperationalMetrics {
  totalUploads: number;
  totalPublished: number;
  totalFailed: number;
  totalQueued: number;
  totalScheduled: number;
  successRate: number; // 0–100
  totalRetries: number;
  uploadsToday: number;
  publishesToday: number;
  latestPublish: string | null; // ISO timestamp
}

export interface PlatformBreakdown {
  platform: Platform;
  connected: boolean;
  totalPublishes: number;
  failedPublishes: number;
  queueCount: number;
  successRate: number; // 0–100
  latestPublish: string | null;
  totalRetries: number;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  uploads: number;
  publishes: number;
  failures: number;
}

export interface ChartDataPoint {
  label: string;
  publishes: number;
  failures: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────

function isToday(dateStr: string): boolean {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() &&
         d.getMonth() === now.getMonth() &&
         d.getDate() === now.getDate();
}

function toDateKey(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDayLabel(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

const PUBLISHED_STATUSES: ContentStatus[] = ['published', 'posted'];
const FAILED_STATUSES: ContentStatus[] = ['failed'];
const QUEUED_STATUSES: ContentStatus[] = ['queued', 'uploading', 'processing'];
const SCHEDULED_STATUSES: ContentStatus[] = ['scheduled', 'scheduling'];

// ─── Core Aggregation ─────────────────────────────────────────────────

export function computeOperationalMetrics(
  queue: ScheduledUpload[],
  contents: Content[],
): OperationalMetrics {
  const published = queue.filter(u => PUBLISHED_STATUSES.includes(u.status));
  const failed = queue.filter(u => FAILED_STATUSES.includes(u.status));
  const queued = queue.filter(u => QUEUED_STATUSES.includes(u.status));
  const scheduled = queue.filter(u => SCHEDULED_STATUSES.includes(u.status));

  const totalAttempted = published.length + failed.length;
  const successRate = totalAttempted > 0 ? (published.length / totalAttempted) * 100 : 0;
  const totalRetries = queue.reduce((sum, u) => sum + (u.retryCount ?? 0), 0);

  const uploadsToday = queue.filter(u => isToday(u.createdAt)).length;
  const publishesToday = published.filter(u => isToday(u.scheduledAt || u.createdAt)).length;

  // Find latest publish
  const publishDates = published
    .map(u => u.scheduledAt || u.createdAt)
    .filter(Boolean)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

  return {
    totalUploads: queue.length,
    totalPublished: published.length,
    totalFailed: failed.length,
    totalQueued: queued.length,
    totalScheduled: scheduled.length,
    successRate: Math.round(successRate * 10) / 10,
    totalRetries,
    uploadsToday,
    publishesToday,
    latestPublish: publishDates[0] ?? null,
  };
}

export function computePlatformBreakdown(
  queue: ScheduledUpload[],
  accounts: ConnectedAccount[],
): PlatformBreakdown[] {
  const platforms: Platform[] = ['youtube', 'tiktok', 'instagram', 'facebook_reels'];

  return platforms.map(platform => {
    const platformQueue = queue.filter(u => u.platform === platform);
    const published = platformQueue.filter(u => PUBLISHED_STATUSES.includes(u.status));
    const failed = platformQueue.filter(u => FAILED_STATUSES.includes(u.status));
    const queued = platformQueue.filter(u => QUEUED_STATUSES.includes(u.status) || SCHEDULED_STATUSES.includes(u.status));
    const totalAttempted = published.length + failed.length;

    const isConnected = accounts.some(
      a => a.platform === platform && (a.status === 'connected' || a.status === 'active')
    );

    const publishDates = published
      .map(u => u.scheduledAt || u.createdAt)
      .filter(Boolean)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    const totalRetries = platformQueue.reduce((sum, u) => sum + (u.retryCount ?? 0), 0);

    return {
      platform,
      connected: isConnected,
      totalPublishes: published.length,
      failedPublishes: failed.length,
      queueCount: queued.length,
      successRate: totalAttempted > 0 ? Math.round((published.length / totalAttempted) * 1000) / 10 : 0,
      latestPublish: publishDates[0] ?? null,
      totalRetries,
    };
  });
}

export function computeDailyActivity(
  queue: ScheduledUpload[],
  days: number = 7,
): DailyActivity[] {
  const now = new Date();
  const result: DailyActivity[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = toDateKey(d.toISOString());

    const dayUploads = queue.filter(u => toDateKey(u.createdAt) === key);
    const dayPublishes = dayUploads.filter(u => PUBLISHED_STATUSES.includes(u.status));
    const dayFailures = dayUploads.filter(u => FAILED_STATUSES.includes(u.status));

    result.push({
      date: key,
      uploads: dayUploads.length,
      publishes: dayPublishes.length,
      failures: dayFailures.length,
    });
  }

  return result;
}

export function computeChartData(
  queue: ScheduledUpload[],
  days: number = 7,
): ChartDataPoint[] {
  const daily = computeDailyActivity(queue, days);
  return daily.map(d => ({
    label: getDayLabel(d.date + 'T00:00:00'),
    publishes: d.publishes,
    failures: d.failures,
  }));
}

/**
 * Compute a simple "trend" percentage by comparing
 * current period activity vs previous period of same length.
 */
export function computeTrend(
  queue: ScheduledUpload[],
  days: number = 7,
  metricFn: (items: ScheduledUpload[]) => number,
): { value: number; isPositive: boolean } {
  const now = new Date();

  const currentStart = new Date(now);
  currentStart.setDate(currentStart.getDate() - days);

  const prevStart = new Date(currentStart);
  prevStart.setDate(prevStart.getDate() - days);

  const currentItems = queue.filter(u => {
    const t = new Date(u.createdAt).getTime();
    return t >= currentStart.getTime() && t <= now.getTime();
  });

  const prevItems = queue.filter(u => {
    const t = new Date(u.createdAt).getTime();
    return t >= prevStart.getTime() && t < currentStart.getTime();
  });

  const current = metricFn(currentItems);
  const prev = metricFn(prevItems);

  if (prev === 0 && current === 0) return { value: 0, isPositive: true };
  if (prev === 0) return { value: 100, isPositive: true };

  const change = ((current - prev) / prev) * 100;
  return {
    value: Math.round(Math.abs(change) * 10) / 10,
    isPositive: change >= 0,
  };
}
