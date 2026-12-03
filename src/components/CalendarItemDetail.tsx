/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ExternalLink,
  Lock,
  Clock,
  Youtube,
  Music,
  Instagram,
  ArrowRight,
  RefreshCw,
  Play,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { Badge } from './ui/Cards';
import { formatDate } from '../lib/utils';
import {
  parseScheduledAt,
  isValidScheduledAt,
  formatScheduledAt,
} from '../lib/dateUtils';
import { getPublicLiveUrl } from '../lib/publishUrl';
import type { Content, ScheduledUpload } from '../types';

interface CalendarItemDetailProps {
  isOpen: boolean;
  onClose: () => void;
  item: Content | null;
  queueMatch: ScheduledUpload | undefined;
  onOpenInQueue: () => void;
  /**
   * Optional content rendered in the modal body, just below the existing
   * thumbnail / title / timing / meta / published sections. Used by the
   * Content Library to surface caption + hashtags without making them
   * mandatory for the Calendar/Dashboard call sites.
   */
  extraBody?: React.ReactNode;
  /**
   * Optional content rendered inside the footer, between the Close
   * button and the "Open in Distribution Queue" CTA. Used by Content
   * Library for the Repurpose / Remove buttons.
   */
  extraActions?: React.ReactNode;
  /**
   * When false, the default "Open in Distribution Queue" CTA is hidden.
   * Defaults to true so existing call sites keep their current button.
   * Library uses this to hide the CTA when no queueMatch row exists.
   */
  showOpenInQueue?: boolean;
}

const getPlatformIcon = (platform: string, size = 18) => {
  switch (platform) {
    case 'youtube':
      return <Youtube size={size} className="text-rose-600" />;
    case 'tiktok':
      return <Music size={size} className="text-cyan-600" />;
    case 'instagram':
      return <Instagram size={size} className="text-purple-600" />;
    default:
      return null;
  }
};

const getPlatformLabel = (platform: string) => {
  switch (platform) {
    case 'youtube': return 'YouTube';
    case 'tiktok': return 'TikTok';
    case 'instagram': return 'Instagram';
    default: return platform;
  }
};

const getStatusVariant = (status: string): 'success' | 'info' | 'default' | 'error' | 'warning' => {
  switch (status) {
    case 'posted':
    case 'published':
      return 'success';
    case 'scheduled':
    case 'queued':
      return 'info';
    case 'draft':
      return 'default';
    case 'failed':
      return 'error';
    case 'uploading':
    case 'processing':
      return 'warning';
    default:
      return 'default';
  }
};

// Format an ms duration as "Xh Ym Zs" (skipping zero leading parts).
// Defensive: returns 'Due — waiting for slot' for non-positive values.
// Only used in the pending (queued/scheduled) branch, where the row is by
// definition NOT publishing yet — a passed scheduled time means the
// scheduler hasn't picked it up, not that it is publishing now.
function formatCountdown(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return 'Due — waiting for slot';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

// Resolve the timestamp we should anchor the timing card to. Prefer the
// queue row's scheduledAt (operational truth), then fall back to the
// calendar Content's scheduleDate + scheduleTime, then null.
function resolveTimingTarget(
  item: Content,
  queueMatch: ScheduledUpload | undefined
): string | null {
  if (queueMatch?.scheduledAt && isValidScheduledAt(queueMatch.scheduledAt)) {
    return queueMatch.scheduledAt;
  }
  const date = item.scheduleDate;
  const time = item.scheduleTime;
  if (!date) return null;
  // scheduleDate is yyyy-MM-dd; combine with HH:mm if present, otherwise
  // fall back to midday so the parsed Date doesn't drift across timezones.
  const combined = time ? `${date}T${time}` : `${date}T12:00`;
  return isValidScheduledAt(combined) ? combined : null;
}

interface TimingCardProps {
  item: Content;
  queueMatch: ScheduledUpload | undefined;
  isOpen: boolean;
}

/**
 * Status-aware timing/countdown card. Mirrors the affordance the Queue page
 * already shows on its rows, but compressed into a single card for the
 * dashboard-style detail modal.
 *
 * - scheduled / queued / scheduling / processing  → live "Publishing in …"
 * - uploading                                     → "Publishing now…"
 * - published / posted                            → "Published on …"
 * - failed                                        → "Failed to publish"
 * - everything else                               → simple time line
 *
 * The countdown only ticks while the modal is open and the item is in a
 * pre-publish state, so we don't run a timer for already-published rows.
 */
function TimingCard({ item, queueMatch, isOpen }: TimingCardProps) {
  // Effective status: prefer queue row when we have a hard match, otherwise
  // calendar content status. Calendar 'scheduled' and queue 'queued' map to
  // the same UX state.
  const effectiveStatus = (queueMatch?.status || item.status || '').toLowerCase();
  const isPublishing = effectiveStatus === 'uploading' || effectiveStatus === 'processing';
  const isPending =
    effectiveStatus === 'queued' ||
    effectiveStatus === 'scheduled' ||
    effectiveStatus === 'scheduling';
  const isPublished = effectiveStatus === 'published' || effectiveStatus === 'posted';
  const isFailed = effectiveStatus === 'failed';

  const target = resolveTimingTarget(item, queueMatch);

  // Live countdown (only ticks while we're in a pending state and modal is
  // open — keeps the work bounded).
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isOpen) return;
    if (!isPending) return;
    if (!target) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isOpen, isPending, target]);

  // PUBLISHING NOW
  if (isPublishing) {
    return (
      <div className="px-4 py-3 bg-brand-cyan/10 border-2 border-brand-cyan/40 rounded-lg flex items-center gap-3">
        <Loader2 size={16} className="text-brand-cyan animate-spin shrink-0" />
        <div className="min-w-0">
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neo-text/50">
            Status
          </p>
          <p className="text-sm font-black text-brand-cyan">Publishing now…</p>
        </div>
      </div>
    );
  }

  // PENDING (live countdown)
  if (isPending && target) {
    const targetMs = parseScheduledAt(target)?.getTime();
    const diff = targetMs != null ? targetMs - now : NaN;
    const overdue = Number.isFinite(diff) && diff <= 0;
    return (
      <div className="px-4 py-3 bg-neo-bg border-2 border-neo-border rounded-lg flex items-center gap-3">
        <Clock size={16} className="text-brand-cyan shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neo-text/50">
            {overdue ? 'Status' : 'Publishing In'}
          </p>
          <p className="text-sm font-black text-neo-text font-mono">
            {Number.isFinite(diff) ? formatCountdown(diff) : 'Not scheduled'}
          </p>
          <p className="text-[10px] text-neo-text/50 font-bold mt-0.5">
            {formatScheduledAt(target, 'MMM dd, yyyy • HH:mm')}
          </p>
        </div>
      </div>
    );
  }

  // PUBLISHED
  if (isPublished) {
    // Prefer the publish timestamp the backend stored if present, else fall
    // back to the scheduled time, else the calendar date.
    const publishedAt =
      (queueMatch?.publishResult as any)?.publishedAt ??
      (queueMatch?.publishResult as any)?.published_at ??
      queueMatch?.scheduledAt ??
      target;
    return (
      <div className="px-4 py-3 bg-emerald-50 border-2 border-emerald-300 rounded-lg flex items-center gap-3">
        <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
        <div className="min-w-0">
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-emerald-700/70">
            Published
          </p>
          <p className="text-sm font-black text-emerald-800">
            {publishedAt
              ? formatScheduledAt(publishedAt, 'MMM dd, yyyy • HH:mm', 'Recently')
              : 'Recently'}
          </p>
        </div>
      </div>
    );
  }

  // FAILED
  if (isFailed) {
    return (
      <div className="px-4 py-3 bg-rose-50 border-2 border-rose-300 rounded-lg flex items-center gap-3">
        <AlertTriangle size={16} className="text-rose-600 shrink-0" />
        <div className="min-w-0">
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-rose-700/70">
            Failed
          </p>
          <p className="text-sm font-black text-rose-800">
            {target ? formatScheduledAt(target, 'MMM dd, yyyy • HH:mm', 'Failed to publish') : 'Failed to publish'}
          </p>
        </div>
      </div>
    );
  }

  // DRAFT / unknown — plain meta row
  if (target) {
    return (
      <div className="px-4 py-3 bg-neo-bg border-2 border-neo-border rounded-lg flex items-center gap-3">
        <Clock size={16} className="text-neo-text/40 shrink-0" />
        <div className="min-w-0">
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neo-text/50">
            Scheduled For
          </p>
          <p className="text-sm font-black text-neo-text">
            {formatScheduledAt(target, 'MMM dd, yyyy • HH:mm')}
          </p>
        </div>
      </div>
    );
  }
  return null;
}

export default function CalendarItemDetailModal({
  isOpen,
  onClose,
  item,
  queueMatch,
  onOpenInQueue,
  extraBody,
  extraActions,
  showOpenInQueue = true,
}: CalendarItemDetailProps) {
  // ESC to close
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    },
    [onClose]
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, handleKeyDown]);

  if (!item) return null;

  const isPosted =
    item.status === 'posted' ||
    item.status === 'published' ||
    queueMatch?.status === 'published' ||
    queueMatch?.status === 'posted';

  const liveUrl = queueMatch ? getPublicLiveUrl(queueMatch) : null;
  const retryCount = queueMatch?.retryCount;
  const lastError = queueMatch?.lastError;
  const primaryPlatform = item.platforms[0] || 'youtube';

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-neo-text/50"
          />

          {/* Modal panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 24 }}
            transition={{ type: 'spring', damping: 26, stiffness: 350 }}
            className="relative w-full max-w-md bg-neo-surface border-3 border-neo-border rounded-lg overflow-hidden overflow-y-auto max-h-[85vh]"
            style={{ boxShadow: '8px 8px 0px 0px #1a1a1a' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b-3 border-neo-border bg-neo-bg/50">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 bg-neo-surface border-2 border-neo-border rounded-lg shrink-0">
                  {getPlatformIcon(primaryPlatform)}
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neo-text/50">
                    {getPlatformLabel(primaryPlatform)}
                  </p>
                  <Badge variant={getStatusVariant(item.status)}>{item.status}</Badge>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-rose-200 rounded-lg text-neo-text border-2 border-neo-border transition-colors shrink-0"
                style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                aria-label="Close detail panel"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-5">
              {/* Thumbnail */}
              {item.thumbnailUrl && (
                <div className="w-full h-40 rounded-lg overflow-hidden bg-neo-bg border-2 border-neo-border">
                  <img
                    src={item.thumbnailUrl}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Title */}
              <h3 className="text-lg font-black text-neo-text leading-snug">{item.title}</h3>

              {/* Status-aware timing card (countdown / published-on / failed) */}
              <TimingCard item={item} queueMatch={queueMatch} isOpen={isOpen} />

              {/* Meta row */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-neo-text/60">
                <div className="flex items-center gap-1.5">
                  <Clock size={14} />
                  <span className="font-bold">
                    {item.scheduleTime || '—'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Play size={14} />
                  <span className="font-bold">{formatDate(item.scheduleDate)}</span>
                </div>
                {item.platforms.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    {item.platforms.map((p) => (
                      <span key={p} className="p-0.5 bg-neo-bg border border-neo-border rounded">
                        {getPlatformIcon(p, 12)}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Retry / error info */}
              {(retryCount != null && retryCount > 0) && (
                <div className="flex items-center gap-2 px-3 py-2 bg-amber-100 border-2 border-amber-300 rounded-lg text-[11px] text-amber-800 font-bold">
                  <RefreshCw size={14} />
                  Retry count: {retryCount}
                </div>
              )}
              {lastError && (
                <div className="px-3 py-2 bg-rose-100 border-2 border-rose-300 rounded-lg text-[11px] text-rose-800 font-bold break-words">
                  {lastError}
                </div>
              )}

              {/* Published state */}
              {isPosted && (
                <div className="pt-1">
                  {liveUrl ? (
                    <a
                      href={liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-emerald-200 text-emerald-900 rounded-lg border-3 border-emerald-400 font-black text-sm hover:translate-y-[-1px] active:translate-y-[1px] transition-all"
                      style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
                    >
                      <ExternalLink size={16} />
                      View Live
                    </a>
                  ) : (
                    <div
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-neo-bg text-neo-text/60 rounded-lg border-3 border-neo-border border-dashed font-bold text-sm cursor-default select-none"
                    >
                      <Lock size={16} />
                      Published privately
                    </div>
                  )}
                </div>
              )}

              {/* Optional extra body content (e.g. caption + hashtags from Library) */}
              {extraBody}
            </div>

            {/* Footer actions */}
            <div className="p-5 border-t-3 border-neo-border bg-neo-bg/30 flex flex-col sm:flex-row gap-3 flex-wrap">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-w-[120px] py-3 bg-neo-bg hover:bg-neo-bg/80 text-neo-text font-bold rounded-lg border-2 border-neo-border transition-all text-sm"
              >
                Close
              </button>
              {extraActions}
              {showOpenInQueue && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenInQueue();
                  }}
                  className="flex-1 min-w-[180px] py-3 bg-brand-yellow text-neo-text font-black rounded-lg border-3 border-neo-border hover:translate-y-[-1px] active:translate-y-[1px] transition-all flex items-center justify-center gap-2 text-sm"
                  style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
                >
                  Open in Distribution Queue
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
