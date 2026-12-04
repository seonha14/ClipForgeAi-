import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  History, 
  Clock, 
  AlertCircle, 
  CheckCircle2, 
  Play, 
  Trash2, 
  ExternalLink,
  Loader2,
  RefreshCw,
  Calendar,
  Lock
} from 'lucide-react';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { ScheduledUpload, Content } from '../types';
import { formatScheduledAt, isValidScheduledAt, parseScheduledAt } from '../lib/dateUtils';
import { getPublicLiveUrl } from '../lib/publishUrl';
import { ConfirmModal } from '../components/ui/Modal';
import CalendarItemDetailModal from '../components/CalendarItemDetail';
import RowThumb from '../components/RowThumb';
import { OfflineRetry } from '../components/Skeleton';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';

function CountdownTimer({ targetDate, status }: { targetDate: string; status?: string }) {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const target = parseScheduledAt(targetDate);
    if (!target) {
      setTimeLeft('Not scheduled');
      return;
    }

    const tick = () => {
      const now = new Date();
      const diff = target.getTime() - now.getTime();

      if (diff <= 0) {
        // The scheduled time has passed but the row is still queued: the
        // scheduler (or a manual tap) has not started it yet. Only a row
        // the server reports as 'uploading' may claim it is publishing —
        // a queued row whose time passed must say it is waiting, never
        // "Publishing now...". (There is no optimistic local publishing
        // flag in publishNow; this countdown was the only source of the
        // stuck text, and a rejected tap no longer leaves it behind
        // because the row stays 'queued' and the queue is re-fetched.)
        setTimeLeft(status === 'uploading' ? 'Publishing now...' : 'Due — waiting for slot');
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [targetDate, status]);

  // If the item is actively uploading, override with a clear message
  if (status === 'uploading') {
    return (
      <span className="font-mono text-brand-cyan flex items-center gap-1.5">
        <Loader2 size={12} className="animate-spin" />
        Publishing now...
      </span>
    );
  }

  return <span className="font-mono text-brand-cyan">{timeLeft}</span>;
}

// Lightweight skeleton placeholder while loading
function QueueCardSkeleton() {
  return (
    <div
      className="bg-neo-surface border-3 border-neo-border rounded-lg p-2 overflow-hidden"
      style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
      aria-hidden="true"
    >
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="w-16 h-16 rounded-lg skeleton-shimmer border-2 border-neo-border/30 flex-shrink-0" />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="h-4 w-2/3 rounded skeleton-shimmer" />
          <div className="h-3 w-1/2 rounded skeleton-shimmer" />
        </div>
        <div className="h-8 w-20 rounded skeleton-shimmer flex-shrink-0" />
      </div>
    </div>
  );
}

// Status is shown inline in the compact row's meta line (see the row below);
// the old separate MobileStatusBadge pill was removed with the card layout.

type QueueFilter = 'all' | 'queued' | 'processing' | 'published' | 'failed';
const VALID_FILTERS: ReadonlyArray<QueueFilter> = ['all', 'queued', 'processing', 'published', 'failed'];

// One row belongs to exactly one category. In-flight rows ('uploading' /
// 'processing') are PROCESSING — they used to show in no counter at all
// (not scheduled, not published), which made active publishes invisible.
const getQueueCategory = (status: string): Exclude<QueueFilter, 'all'> => {
  switch (status) {
    case 'uploading':
    case 'processing':
      return 'processing';
    case 'published':
    case 'posted':
      return 'published';
    case 'failed':
      return 'failed';
    default:
      return 'queued';
  }
};

// Compact page-number window: first, last, and the current page ±1, with
// "…" where pages are skipped, so the controls always fit on a phone.
function getPageNumbers(total: number, current: number): (number | '…')[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) out.push('…');
    out.push(sorted[i]);
  }
  return out;
}

// DEF-07: adapt a ScheduledUpload into the Content shape that
// CalendarItemDetailModal expects — copied verbatim from Dashboard.tsx,
// so the Queue reuses that modal instead of a parallel implementation.
function queueItemToContent(q: ScheduledUpload): Content {
  const d = parseScheduledAt(q.scheduledAt);
  const scheduleDate = d ? d.toISOString().split('T')[0] : '';
  const scheduleTime = d
    ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    : '';
  return {
    id: q.id,
    title: q.title || '',
    description: q.description || '',
    caption: q.description || '',
    hashtags: q.hashtags || [],
    thumbnailUrl: q.thumbnailUrl || '',
    videoUrl: q.videoUrl || '',
    platforms: [q.platform],
    scheduleDate,
    scheduleTime,
    visibility: 'public',
    status: q.status,
    createdAt: q.createdAt,
  };
}

export default function UploadQueue() {
  const { scheduledQueue, fetchQueue, publishNow, cancelUpload, deleteSelectedUploads, isQueueLoading, queueError, isBackendOnline, checkBackendHealth } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  // Initial filter is taken from ?filter=... if present and valid, so the
  // Calendar can deep-link into the right tab when a calendar item is opened.
  const initialFilter = (() => {
    const f = searchParams.get('filter');
    return (f && (VALID_FILTERS as readonly string[]).includes(f) ? (f as QueueFilter) : 'all');
  })();
  const [filter, setFilter] = useState<QueueFilter>(initialFilter);

  // Optional ?focus=<scheduled-upload-id> hint from the calendar. We try to
  // match by id first; if the id is unknown to us (e.g. legacy contents row
  // that has no scheduled_uploads counterpart) we fall back to a title hint
  // via ?focusTitle so the user still gets visual confirmation.
  const focusId = searchParams.get('focus');
  const focusTitle = searchParams.get('focusTitle');

  // Track which row we should briefly highlight after the queue loads.
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const focusedRowRef = useRef<HTMLDivElement | null>(null);

  // Confirmation state for the custom "Remove from Queue" modal. We keep a
  // copy of the row instead of just an id so the modal can render the title
  // even after the row is optimistically removed from the list.
  const [pendingRemoval, setPendingRemoval] = useState<ScheduledUpload | null>(null);

  // DEF-07: row detail — the same CalendarItemDetailModal the Dashboard
  // already uses for queue rows; UploadQueue never wired it up.
  const [selectedQueueItem, setSelectedQueueItem] = useState<ScheduledUpload | null>(null);

  // Mass delete: checkbox selection across the rows in the current view.
  // Select-all covers the filtered list (not the whole queue), matching
  // what the user actually sees. Deletion runs through the store and
  // reports per-row results.
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [pendingMassDelete, setPendingMassDelete] = useState(false);

  // Pagination: 8 rows per page so the list is never one endless scroll.
  const PAGE_SIZE = 8;
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

  // Stagger state for the "delay off" reminder in the header (Settings ->
  // General owns the switch). Fail-silent: if the setting can't be read,
  // assume ON and show no banner.
  const [staggerEnabled, setStaggerEnabled] = useState<boolean>(true);
  useEffect(() => {
    fetch('/api/settings/stagger')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => setStaggerEnabled(d.stagger_enabled !== false))
      .catch(() => {});
  }, []);

  // Resolve the focus hint once the queue is populated. This runs whenever
  // the queue list changes so a pending focus from a navigation that
  // landed before fetchQueue resolved still gets applied.
  useEffect(() => {
    if (!focusId && !focusTitle) return;
    if (scheduledQueue.length === 0) return;

    let match: ScheduledUpload | undefined;
    if (focusId) {
      match = scheduledQueue.find((q) => q.id === focusId);
    }
    if (!match && focusTitle) {
      const needle = focusTitle.toLowerCase();
      match = scheduledQueue.find((q) => (q.title || '').toLowerCase() === needle);
    }
    if (match) setHighlightedId(match.id);
  }, [focusId, focusTitle, scheduledQueue]);

  // Once the row is in the DOM, scroll it into view and clear the highlight
  // after a short delay so the visual cue is unobtrusive.
  useEffect(() => {
    if (!highlightedId) return;
    const node = focusedRowRef.current;
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const t = setTimeout(() => {
      setHighlightedId(null);
      // Strip the focus query params after the highlight fades so a
      // subsequent refresh doesn't keep re-highlighting the same row.
      const next = new URLSearchParams(searchParams);
      let changed = false;
      if (next.has('focus')) { next.delete('focus'); changed = true; }
      if (next.has('focusTitle')) { next.delete('focusTitle'); changed = true; }
      if (changed) setSearchParams(next, { replace: true });
    }, 2400);
    return () => clearTimeout(t);
  }, [highlightedId, searchParams, setSearchParams]);

  // Keep the URL filter param in sync with the user's tab choice so that
  // refreshing the queue page preserves what they were looking at.
  useEffect(() => {
    const current = searchParams.get('filter');
    if (filter === 'all') {
      if (current) {
        const next = new URLSearchParams(searchParams);
        next.delete('filter');
        setSearchParams(next, { replace: true });
      }
      return;
    }
    if (current !== filter) {
      const next = new URLSearchParams(searchParams);
      next.set('filter', filter);
      setSearchParams(next, { replace: true });
    }
  }, [filter, searchParams, setSearchParams]);

  // Changing tabs always starts back on page 1.
  useEffect(() => {
    setCurrentPage(1);
  }, [filter]);

  const filteredQueue = scheduledQueue.filter(item => {
    if (filter === 'all') return true;
    return getQueueCategory(item.status) === filter;
  });

  // Sort queue items by priority: actively processing first, then by recency.
  // Priority tiers:
  //   0 = uploading/processing (most actionable)
  //   1 = queued/scheduled (upcoming work)
  //   2 = published/posted (recently completed)
  //   3 = failed (needs attention but not time-critical)
  const getStatusPriority = (status: string): number => {
    switch (status) {
      case 'uploading':
      case 'processing':
        return 0;
      case 'queued':
      case 'scheduled':
        return 1;
      case 'published':
      case 'posted':
        return 2;
      case 'failed':
        return 3;
      default:
        return 4;
    }
  };

  const sortedQueue = [...filteredQueue].sort((a, b) => {
    const priorityA = getStatusPriority(a.status);
    const priorityB = getStatusPriority(b.status);

    // Different priority tiers — higher priority surfaces first
    if (priorityA !== priorityB) return priorityA - priorityB;

    // Within the same priority tier, sort by most recent activity.
    // Use createdAt as the primary timestamp (newest first).
    const timeA = new Date(a.createdAt || 0).getTime();
    const timeB = new Date(b.createdAt || 0).getTime();
    return timeB - timeA;
  });

  // Pagination slice. safePage clamps in render: after a delete the stored
  // page may exceed the new total, and the list must never render empty
  // while rows still exist.
  const totalPages = Math.max(1, Math.ceil(sortedQueue.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageItems = sortedQueue.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // A ?focus= deep-link may point at a row on a later page — jump to its
  // page so the highlight/scroll effect can actually find it in the DOM.
  useEffect(() => {
    if (!highlightedId) return;
    const idx = sortedQueue.findIndex((q) => q.id === highlightedId);
    if (idx === -1) return;
    const page = Math.floor(idx / PAGE_SIZE) + 1;
    if (page !== currentPage) setCurrentPage(page);
  }, [highlightedId, sortedQueue, currentPage, PAGE_SIZE]);

  const stats = {
    queued: scheduledQueue.filter(i => getQueueCategory(i.status) === 'queued').length,
    processing: scheduledQueue.filter(i => getQueueCategory(i.status) === 'processing').length,
    published: scheduledQueue.filter(i => i.status === 'published' || i.status === 'posted').length,
    failed: scheduledQueue.filter(i => i.status === 'failed').length,
  };

  // Mass delete: runs the store action for the selected rows, then reports
  // per-row results. Rows the server refused (still actively publishing)
  // stay selected so the user can retry them once they settle.
  const handleMassDelete = async () => {
    const ids = [...selectedIds];
    setPendingMassDelete(false);
    const { deleted, failed } = await deleteSelectedUploads(ids);
    if (failed.length === 0) {
      setSelectedIds(new Set());
      toast.success(`Deleted ${deleted.length} upload${deleted.length === 1 ? '' : 's'} from the queue`);
      return;
    }
    setSelectedIds(new Set(failed.map(f => f.id)));
    if (deleted.length > 0) {
      toast.error(`Deleted ${deleted.length}, failed ${failed.length}: ${failed.map(f => f.reason).join('; ')}`);
    } else {
      toast.error(`Could not delete: ${failed.map(f => f.reason).join('; ') || 'unknown error'}`);
    }
  };

  // Queue fetch failed (internet dropped mid-load): re-check the
  // backend first, then re-fetch — fetchQueue alone would no-op while
  // isBackendOnline is still false.
  const handleQueueRetry = async () => {
    const online = await checkBackendHealth();
    if (online) await fetchQueue();
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header stays a single row on mobile too. The old flex-col stacked
          the refresh button onto its own row, and together with
          SectionHeader's mb-10 that left ~130px of empty space between the
          subtitle and the banner below. The title takes the free width and
          the refresh button sits top-right; SectionHeader's bottom margin
          is cancelled here only (other pages keep mb-10). */}
      <div className="flex flex-row items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <SectionHeader
            title="Distribution Queue"
            description="Real-time status of your scheduled and historical uploads across all platforms."
            className="mb-0"
          />
        </div>
        <div className="flex items-center gap-2 shrink-0 pt-1">
          <button 
            onClick={() => fetchQueue()}
            disabled={isQueueLoading}
            className="p-2.5 bg-neo-bg hover:bg-brand-lime/20 border-2 border-neo-border rounded-lg text-neo-text/80 hover:text-neo-text transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            title="Refresh queue"
            style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
          >
            <RefreshCw size={18} className={isQueueLoading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {!staggerEnabled && (
        <div className="bg-brand-yellow/20 border-2 border-brand-yellow rounded-lg px-4 py-3 text-sm font-bold text-neo-text flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          Delay nonaktif — publish tanpa jeda. Aktifkan lagi di Settings kalau mesin trial ke-stop di tengah publish.
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-4 border-l-[6px] border-l-sky-400 hover-lift" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-neo-text/75 uppercase tracking-wider">Scheduled</span>
            <Clock size={18} className="text-sky-400" />
          </div>
          <div className="text-2xl font-black text-neo-text">{stats.queued}</div>
          <p className="text-xs text-neo-text/65 mt-1">Pending distribution</p>
        </div>

        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-4 border-l-[6px] border-l-cyan-400 hover-lift" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-neo-text/75 uppercase tracking-wider">Processing</span>
            <Loader2 size={18} className="text-cyan-400 animate-spin" />
          </div>
          <div className="text-2xl font-black text-neo-text">{stats.processing}</div>
          <p className="text-xs text-neo-text/65 mt-1">Publishing right now</p>
        </div>

        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-4 border-l-[6px] border-l-emerald-400 hover-lift" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-neo-text/75 uppercase tracking-wider">Published</span>
            <CheckCircle2 size={18} className="text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-neo-text">{stats.published}</div>
          <p className="text-xs text-neo-text/65 mt-1">Live on platforms</p>
        </div>

        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-4 border-l-[6px] border-l-rose-300 hover-lift" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-neo-text/75 uppercase tracking-wider">Issues</span>
            <AlertCircle size={16} className="text-rose-400" />
          </div>
          <div className="text-2xl font-black text-neo-text">{stats.failed}</div>
          <p className="text-xs text-neo-text/65 mt-1">Requiring action</p>
        </div>
      </div>

      {/* Tabs scroll horizontally on narrow screens so FAILED (and any other
          tab) is never cut off at the right edge; the scrollbar is hidden
          and the row snap-scrolls. On desktop all five fit as before. */}
      <div className="flex items-center gap-2 border-b-2 border-neo-border pb-1 overflow-x-auto scrollbar-hide snap-x">
        {(['all', 'queued', 'processing', 'published', 'failed'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-2 text-xs font-black uppercase tracking-[0.15em] transition-all relative touch-feedback whitespace-nowrap shrink-0 snap-start ${
              filter === f ? 'text-neo-text' : 'text-neo-text/60 hover:text-neo-text/85'
            }`}
          >
            {f}
            {filter === f && (
              <motion.div 
                layoutId="activeFilter"
                className="absolute bottom-0 left-0 right-0 h-[3px] bg-brand-yellow rounded-full"
              />
            )}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {sortedQueue.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Select-all covers the current page only (8 rows max) — with
                pagination the old "select the whole filtered list" no longer
                matches what the user sees. Selections persist across pages
                in selectedIds, and Delete selected removes all of them. */}
            <label className="flex items-center gap-2 text-sm font-bold text-neo-text/85 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={pageItems.length > 0 && pageItems.every(i => selectedIds.has(i.id))}
                onChange={() => {
                  setSelectedIds(prev => {
                    const next = new Set(prev);
                    const allSelected = pageItems.every(i => next.has(i.id));
                    if (allSelected) pageItems.forEach(i => next.delete(i.id));
                    else pageItems.forEach(i => next.add(i.id));
                    return next;
                  });
                }}
                className="w-4 h-4 accent-[#FFD600]"
              />
              Select all ({pageItems.length})
            </label>
            {selectedIds.size > 0 && (
              <button
                onClick={() => setPendingMassDelete(true)}
                className="px-4 py-2.5 bg-rose-200 text-rose-800 border-2 border-rose-400 rounded-lg font-black text-sm flex items-center gap-2 hover:bg-rose-300 transition-all"
                style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
              >
                <Trash2 size={16} />
                <span>Delete selected ({selectedIds.size})</span>
              </button>
            )}
          </div>
        )}
        {sortedQueue.length > 0 ? (
          <AnimatePresence mode="popLayout">
            {pageItems.map((item, index) => {
              const isFocused = highlightedId === item.id;
              return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.2, delay: index * 0.03 }}
                layout
                ref={isFocused ? focusedRowRef : undefined}
              >
                <div
                  data-queue-row-id={item.id}
                  className={`bg-neo-surface border-3 border-neo-border rounded-lg p-2 group overflow-hidden hover-lift transition-all ${
                    item.status === 'uploading' ? 'ring-2 ring-sky-300/40 ring-offset-2 ring-offset-neo-bg' : ''
                  } ${
                    isFocused ? 'ring-4 ring-brand-yellow ring-offset-2 ring-offset-neo-bg' : ''
                  }`}
                  style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                >
                  <div className="flex items-center gap-2 sm:gap-3">
                    {/* Thumbnail — compact 64px so many rows fit on one screen.
                        v1.4.3: RowThumb chains stored thumb -> video first
                        frame -> Play placeholder, so old rows whose file was
                        auto-deleted never render a blank box. */}
                    {/* DEF-07: thumbnail opens the row detail modal. */}
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label={`View details for ${item.title || 'queue item'}`}
                      onClick={() => setSelectedQueueItem(item)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedQueueItem(item); } }}
                      className="w-16 h-16 rounded-lg overflow-hidden bg-neo-bg flex-shrink-0 relative border-2 border-neo-border img-loading cursor-pointer"
                    >
                      <RowThumb
                        thumbnailUrl={item.thumbnailUrl}
                        videoUrl={item.videoUrl}
                        title={item.title}
                        className="w-full h-full object-cover img-loaded"
                      />
                      {/* Uploading overlay on thumbnail */}
                      {item.status === 'uploading' && (
                        <div className="absolute inset-0 bg-neo-text/30 backdrop-blur-[1px] flex items-center justify-center">
                          <Loader2 size={14} className="text-white animate-spin" />
                        </div>
                      )}
                    </div>

                    {/* Content — title + one compact meta line (no description, no separate status column) */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        {/* DEF-07: title opens the row detail modal. */}
                        <button type="button" onClick={() => setSelectedQueueItem(item)} className="text-sm font-black text-neo-text truncate text-left hover:underline cursor-pointer">{item.title}</button>
                        <span className="flex-shrink-0 px-1.5 py-px bg-cyan-100 text-cyan-700 text-[9px] font-black uppercase rounded border border-cyan-300/60">
                          {item.platform}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] leading-tight text-neo-text/75 mt-0.5">
                        <span className="flex items-center gap-1">
                          <Calendar size={11} />
                          {formatScheduledAt(item.scheduledAt, 'MMM dd • HH:mm')}
                        </span>
                        {item.retryCount && item.retryCount > 0 && (
                          <span className="flex items-center gap-1 text-amber-700">
                            <RefreshCw size={11} />
                            ×{item.retryCount}
                          </span>
                        )}
                        {item.status === 'queued' && isValidScheduledAt(item.scheduledAt) && (
                          <CountdownTimer targetDate={item.scheduledAt} status={item.status} />
                        )}
                        {item.status === 'uploading' && (
                          <span className="flex items-center gap-1 font-mono text-sky-500">
                            <Loader2 size={11} className="animate-spin" />
                            Publishing...
                          </span>
                        )}
                        {item.status === 'published' && (
                          <span className="flex items-center gap-1 text-emerald-600 font-bold">
                            <CheckCircle2 size={11} />
                            Published
                          </span>
                        )}
                        {item.status === 'failed' && (
                          <span className="flex items-center gap-1 text-rose-600 font-bold">
                            <AlertCircle size={11} />
                            Failed
                          </span>
                        )}
                        {item.lastError && (
                          <span className="flex items-center gap-1 text-rose-600 truncate max-w-[220px]" title={item.lastError}>
                            <AlertCircle size={11} className="flex-shrink-0" />
                            <span className="truncate">{item.lastError}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions — compact inline buttons (labels hide on phones, icons stay) */}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <label className="flex items-center cursor-pointer select-none p-1" title="Select for mass delete">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(item.id)}
                          onChange={() => {
                            setSelectedIds(prev => {
                              const next = new Set(prev);
                              if (next.has(item.id)) next.delete(item.id);
                              else next.add(item.id);
                              return next;
                            });
                          }}
                          className="w-4 h-4 accent-[#FFD600]"
                        />
                      </label>
                      {item.status === 'queued' && (
                        <button
                          onClick={() => publishNow(item.id)}
                          title="Publish Now"
                          className="px-2.5 py-1.5 bg-brand-yellow text-neo-text rounded-lg text-xs font-black flex items-center gap-1.5 border-2 border-neo-border hover:translate-y-[-1px] active:translate-y-[1px] transition-all"
                          style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                        >
                          <Play size={14} fill="currentColor" />
                          <span className="hidden sm:inline">Publish Now</span>
                        </button>
                      )}
                      {item.status === 'published' && (() => {
                        const liveUrl = getPublicLiveUrl(item);
                        if (liveUrl) {
                          return (
                            <a
                              href={liveUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="View Live"
                              className="px-2.5 py-1.5 bg-neo-bg hover:bg-brand-lime/20 text-neo-text rounded-lg border-2 border-neo-border flex items-center gap-1.5 text-xs font-bold transition-all"
                            >
                              <ExternalLink size={14} />
                              <span className="hidden sm:inline">View Live</span>
                            </a>
                          );
                        }
                        return (
                          <div
                            className="px-2.5 py-1.5 bg-neo-bg text-neo-text/60 rounded-lg border-2 border-neo-border border-dashed flex items-center gap-1.5 text-xs cursor-default select-none"
                            title="This post is not publicly viewable"
                            aria-label="Published privately"
                          >
                            <Lock size={14} />
                            <span className="hidden sm:inline">Private</span>
                          </div>
                        );
                      })()}
                      {item.status === 'failed' && (
                        <button
                          onClick={() => publishNow(item.id)}
                          title="Retry Manually"
                          className="px-2.5 py-1.5 bg-rose-200 text-rose-800 border-2 border-rose-400 rounded-lg text-xs font-black flex items-center gap-1.5 hover:bg-rose-300 transition-all"
                          style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                        >
                          <RefreshCw size={14} />
                          <span className="hidden sm:inline">Retry</span>
                        </button>
                      )}
                      {item.status !== 'uploading' && (
                        <button
                          onClick={() => setPendingRemoval(item)}
                          className="p-1.5 bg-neo-bg hover:bg-rose-200 text-neo-text/70 hover:text-rose-600 rounded-lg border-2 border-neo-border transition-all"
                          title="Remove from queue"
                          aria-label={`Remove ${item.title || 'item'} from queue`}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
              );
            })}
          </AnimatePresence>
        ) : isQueueLoading ? (
          <div className="space-y-3" aria-busy="true" aria-live="polite">
            <QueueCardSkeleton />
            <QueueCardSkeleton />
            <QueueCardSkeleton />
          </div>
        ) : queueError || isBackendOnline === false ? (
          // Fetch failed (or the backend is unreachable): the skeleton
          // stays on screen instead of the "No Items" empty state, with
          // a retry. A genuinely empty queue (backend OK, no error)
          // still shows the empty state below.
          <div className="space-y-3">
            <div className="space-y-3" aria-busy="true" aria-live="polite">
              <QueueCardSkeleton />
              <QueueCardSkeleton />
              <QueueCardSkeleton />
            </div>
            <OfflineRetry onRetry={handleQueueRetry} />
          </div>
        ) : (
          <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-16 md:p-20 flex flex-col items-center justify-center text-center relative overflow-hidden" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
            {/* Ambient background for empty state */}
            <div className="absolute inset-0 ambient-dot-grid opacity-40 pointer-events-none" />

            {/* Friendly empty state illustration */}
            <div className="relative mb-8 z-10">
              <div className="w-24 h-24 bg-brand-lime/20 border-3 border-neo-border rounded-xl flex items-center justify-center rotate-3"
                style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}>
                <History size={40} className="text-neo-text/25" />
              </div>
              <div className="absolute -top-3 -right-4 w-10 h-10 bg-brand-yellow/40 border-2 border-neo-border rounded-lg flex items-center justify-center -rotate-12"
                style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                <Play size={16} className="text-neo-text/40" />
              </div>
              <div className="absolute -bottom-2 -left-3 w-7 h-7 bg-brand-cyan/20 border-2 border-neo-border/40 rounded-md rotate-6" />
            </div>
            <h3 className="text-xl font-black text-neo-text mb-3 z-10">No Items in Queue</h3>
            <p className="text-[15px] text-neo-text/70 max-w-sm mb-8 leading-relaxed z-10">
              Schedule content from the Upload Center to see it appear here for automated distribution.
            </p>
            <button className="px-6 py-3 bg-neo-bg hover:bg-brand-lime/20 text-neo-text rounded-lg border-2 border-neo-border font-bold transition-all press-scale touch-feedback z-10" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
              Go to Upload Center
            </button>
          </div>
        )}
        {totalPages > 1 && (
          <div className="pt-3">
            <p className="text-center text-xs font-bold text-neo-text/60 mb-2">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, sortedQueue.length)} of {sortedQueue.length}
            </p>
            <div className="flex items-center justify-center gap-1.5">
              <button
                onClick={() => setCurrentPage(safePage - 1)}
                disabled={safePage === 1}
                className="px-3 py-2 bg-neo-bg border-2 border-neo-border rounded-lg text-xs font-black disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                aria-label="Previous page"
              >
                ‹ Prev
              </button>
              {getPageNumbers(totalPages, safePage).map((p, i) =>
                p === '…' ? (
                  <span key={`gap-${i}`} className="px-1 text-xs font-black text-neo-text/50">…</span>
                ) : (
                  <button
                    key={p}
                    onClick={() => setCurrentPage(p)}
                    aria-current={p === safePage ? 'page' : undefined}
                    className={`w-8 h-8 rounded-lg border-2 border-neo-border text-xs font-black ${
                      p === safePage ? 'bg-brand-yellow text-neo-text' : 'bg-neo-bg text-neo-text/70'
                    }`}
                    style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                  >
                    {p}
                  </button>
                )
              )}
              <button
                onClick={() => setCurrentPage(safePage + 1)}
                disabled={safePage === totalPages}
                className="px-3 py-2 bg-neo-bg border-2 border-neo-border rounded-lg text-xs font-black disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                aria-label="Next page"
              >
                Next ›
              </button>
            </div>
          </div>
        )}
      </div>

      {/*
        Custom delete-confirmation modal. We never call window.confirm here:
        the dialog must match the ClipForge neo-brutal style and the copy
        must be unambiguous about scope — removing a queue row only deletes
        the ClipForge-side scheduled_uploads record. The platform post (if
        any) remains live until the user removes it on YouTube/TikTok/etc.
        Backend behaviour is unchanged: we still call cancelUpload(id),
        which hits DELETE /api/scheduled-uploads/:id.
      */}
      {/* DEF-07: row detail modal (same component the Dashboard uses for
          queue rows). showOpenInQueue is false — we are already on the
          Queue page, so the "Open in Distribution Queue" CTA is hidden. */}
      <CalendarItemDetailModal
        isOpen={!!selectedQueueItem}
        onClose={() => setSelectedQueueItem(null)}
        item={selectedQueueItem ? queueItemToContent(selectedQueueItem) : null}
        queueMatch={selectedQueueItem ?? undefined}
        showOpenInQueue={false}
        onOpenInQueue={() => setSelectedQueueItem(null)}
      />
      <ConfirmModal
        isOpen={!!pendingRemoval}
        onClose={() => setPendingRemoval(null)}
        onConfirm={() => {
          if (pendingRemoval) cancelUpload(pendingRemoval.id);
          setPendingRemoval(null);
        }}
        title={pendingRemoval ? `Remove "${pendingRemoval.title || 'this item'}" from Queue?` : 'Remove from Queue?'}
        message="This only removes it from ClipForge. It will NOT unpublish anything from YouTube, TikTok, or other platforms."
        variant="danger"
        confirmText="Remove from Queue"
        cancelText="Cancel"
      />
      <ConfirmModal
        isOpen={pendingMassDelete}
        onClose={() => setPendingMassDelete(false)}
        onConfirm={handleMassDelete}
        title={`Delete ${selectedIds.size} selected upload${selectedIds.size === 1 ? '' : 's'} from Queue?`}
        message="This only removes them from ClipForge. It will NOT unpublish anything from YouTube, TikTok, or other platforms. Rows still actively publishing are skipped, not deleted."
        variant="danger"
        confirmText={`Delete ${selectedIds.size} selected`}
        cancelText="Cancel"
      />
    </div>
  );
}
