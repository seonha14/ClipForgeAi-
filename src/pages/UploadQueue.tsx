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
import { ScheduledUpload } from '../types';
import { formatScheduledAt, isValidScheduledAt, parseScheduledAt } from '../lib/dateUtils';
import { getPublicLiveUrl } from '../lib/publishUrl';
import { ConfirmModal } from '../components/ui/Modal';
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
        setTimeLeft('Publishing now...');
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
  }, [targetDate]);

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
      className="bg-neo-surface border-3 border-neo-border rounded-lg p-5 md:p-7 overflow-hidden"
      style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
      aria-hidden="true"
    >
      <div className="flex flex-col md:flex-row gap-5">
        <div className="w-full md:w-56 h-36 rounded-lg skeleton-shimmer border-2 border-neo-border/30 flex-shrink-0" />
        <div className="flex-1 min-w-0 space-y-3">
          <div className="h-5 w-2/3 rounded skeleton-shimmer" />
          <div className="h-4 w-full rounded skeleton-shimmer" />
          <div className="h-4 w-1/2 rounded skeleton-shimmer" />
          <div className="h-3 w-1/3 rounded skeleton-shimmer mt-4" />
        </div>
        <div className="hidden md:flex flex-col gap-3 border-l-2 border-neo-border/30 pl-6 w-36">
          <div className="h-10 w-full rounded skeleton-shimmer" />
          <div className="h-10 w-full rounded skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
}

// Inline status badge shown on mobile below the title
function MobileStatusBadge({ item }: { item: ScheduledUpload }) {
  if (item.status === 'uploading') {
    return (
      <div className="flex md:hidden items-center gap-2 px-3 py-1.5 bg-brand-cyan/10 border border-brand-cyan/30 rounded-md w-fit">
        <Loader2 size={12} className="text-brand-cyan animate-spin" />
        <span className="text-[11px] font-bold text-brand-cyan">Publishing now...</span>
      </div>
    );
  }
  if (item.status === 'queued' && isValidScheduledAt(item.scheduledAt)) {
    return (
      <div className="flex md:hidden items-center gap-2 px-3 py-1.5 bg-neo-bg border border-neo-border rounded-md w-fit">
        <Clock size={12} className="text-neo-text/50" />
        <CountdownTimer targetDate={item.scheduledAt} status={item.status} />
      </div>
    );
  }
  if (item.status === 'published') {
    return (
      <div className="flex md:hidden items-center gap-2 px-3 py-1.5 bg-emerald-50/80 border border-emerald-200/60 rounded-md w-fit">
        <CheckCircle2 size={12} className="text-emerald-500" />
        <span className="text-[11px] font-bold text-emerald-600">Published</span>
      </div>
    );
  }
  if (item.status === 'failed') {
    return (
      <div className="flex md:hidden items-center gap-2 px-3 py-1.5 bg-rose-50/80 border border-rose-200/60 rounded-md w-fit">
        <AlertCircle size={12} className="text-rose-400" />
        <span className="text-[11px] font-bold text-rose-500">Failed</span>
      </div>
    );
  }
  return null;
}

type QueueFilter = 'all' | 'queued' | 'published' | 'failed';
const VALID_FILTERS: ReadonlyArray<QueueFilter> = ['all', 'queued', 'published', 'failed'];

export default function UploadQueue() {
  const { scheduledQueue, fetchQueue, publishNow, cancelUpload, isQueueLoading } = useStore();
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

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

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

  const filteredQueue = scheduledQueue.filter(item => {
    if (filter === 'all') return true;
    return item.status === filter;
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

  const stats = {
    queued: scheduledQueue.filter(i => i.status === 'queued').length,
    published: scheduledQueue.filter(i => i.status === 'published' || i.status === 'posted').length,
    failed: scheduledQueue.filter(i => i.status === 'failed').length,
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <SectionHeader 
          title="Distribution Queue" 
          description="Real-time status of your scheduled and historical uploads across all platforms."
        />
        <div className="flex items-center gap-2">
          <button 
            onClick={() => fetchQueue()}
            disabled={isQueueLoading}
            className="p-2.5 bg-neo-bg hover:bg-brand-lime/20 border-2 border-neo-border rounded-lg text-neo-text/60 hover:text-neo-text transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            title="Refresh queue"
            style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
          >
            <RefreshCw size={18} className={isQueueLoading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-6 border-l-[6px] border-l-sky-400 hover-lift" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-neo-text/50 uppercase tracking-wider">Scheduled</span>
            <Clock size={20} className="text-sky-400" />
          </div>
          <div className="text-3xl font-black text-neo-text">{stats.queued}</div>
          <p className="text-[13px] text-neo-text/40 mt-1">Pending distribution</p>
        </div>

        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-6 border-l-[6px] border-l-emerald-400 hover-lift" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-neo-text/50 uppercase tracking-wider">Published</span>
            <CheckCircle2 size={20} className="text-emerald-400" />
          </div>
          <div className="text-3xl font-black text-neo-text">{stats.published}</div>
          <p className="text-[13px] text-neo-text/40 mt-1">Live on platforms</p>
        </div>

        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-6 border-l-[6px] border-l-rose-300 hover-lift" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-neo-text/50 uppercase tracking-wider">Issues</span>
            <AlertCircle size={20} className="text-rose-400" />
          </div>
          <div className="text-3xl font-black text-neo-text">{stats.failed}</div>
          <p className="text-[13px] text-neo-text/40 mt-1">Requiring action</p>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b-2 border-neo-border pb-1">
        {(['all', 'queued', 'published', 'failed'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2.5 text-xs font-black uppercase tracking-[0.15em] transition-all relative touch-feedback ${
              filter === f ? 'text-neo-text' : 'text-neo-text/40 hover:text-neo-text/70'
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

      <div className="space-y-4">
        {sortedQueue.length > 0 ? (
          <AnimatePresence mode="popLayout">
            {sortedQueue.map((item, index) => {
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
                  className={`bg-neo-surface border-3 border-neo-border rounded-lg p-5 md:p-7 group overflow-hidden hover-lift transition-all ${
                    item.status === 'uploading' ? 'ring-2 ring-sky-300/40 ring-offset-2 ring-offset-neo-bg' : ''
                  } ${
                    isFocused ? 'ring-4 ring-brand-yellow ring-offset-2 ring-offset-neo-bg' : ''
                  }`}
                  style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
                >
                  <div className="flex flex-col md:flex-row gap-5 md:gap-7">
                    {/* Thumbnail — larger with progressive loading */}
                    <div className="w-full md:w-56 h-36 rounded-lg overflow-hidden bg-neo-bg flex-shrink-0 relative border-2 border-neo-border img-loading">
                      {item.thumbnailUrl ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          className="w-full h-full object-cover img-loaded"
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-neo-text/20">
                          <Play size={36} />
                        </div>
                      )}
                      <div className="absolute top-2.5 left-2.5">
                        <span className="px-2 py-0.5 bg-cyan-100 text-cyan-700 text-[10px] font-black uppercase rounded border border-cyan-300/60">
                          {item.platform}
                        </span>
                      </div>
                      {/* Uploading overlay on thumbnail */}
                      {item.status === 'uploading' && (
                        <div className="absolute inset-0 bg-neo-text/30 backdrop-blur-[1px] flex items-center justify-center">
                          <Loader2 size={28} className="text-white animate-spin" />
                        </div>
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <h3 className="text-base md:text-lg font-black text-neo-text truncate mb-1.5">{item.title}</h3>
                          <p className="text-sm text-neo-text/55 line-clamp-2 mb-3 leading-relaxed">{item.description}</p>
                          {/* Mobile status badge */}
                          <MobileStatusBadge item={item} />
                        </div>
                        <div className="flex items-center gap-2">
                          {/* Desktop countdown + status */}
                          {item.status === 'uploading' && (
                            <div className="hidden md:flex flex-col items-end mr-4">
                              <span className="text-[10px] font-black uppercase text-neo-text/40 tracking-wider">Status</span>
                              <span className="font-mono text-sky-500 flex items-center gap-1.5">
                                <Loader2 size={12} className="animate-spin" />
                                Publishing now...
                              </span>
                            </div>
                          )}
                          {item.status === 'queued' && isValidScheduledAt(item.scheduledAt) && (
                            <div className="hidden md:flex flex-col items-end mr-4">
                              <span className="text-[10px] font-black uppercase text-neo-text/40 tracking-wider">Publishing In</span>
                              <CountdownTimer targetDate={item.scheduledAt} status={item.status} />
                            </div>
                          )}
                          <div className="p-2.5 bg-neo-bg rounded-lg border-2 border-neo-border/60">
                            {item.status === 'published' ? (
                              <CheckCircle2 size={18} className="text-emerald-500" />
                            ) : item.status === 'failed' ? (
                              <AlertCircle size={18} className="text-rose-400" />
                            ) : item.status === 'uploading' ? (
                              <Loader2 size={18} className="text-sky-500 animate-spin" />
                            ) : (
                              <Clock size={18} className="text-amber-500/70" />
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-y-3 gap-x-6 text-[13px] text-neo-text/45 mt-4">
                        <div className="flex items-center gap-2">
                          <Calendar size={14} />
                          <span>{formatScheduledAt(item.scheduledAt, 'MMM dd, yyyy • HH:mm')}</span>
                        </div>
                        {item.retryCount && item.retryCount > 0 && (
                          <div className="flex items-center gap-2 text-amber-600/80">
                            <RefreshCw size={14} />
                            <span>Retry Count: {item.retryCount}</span>
                          </div>
                        )}
                        {item.lastError && (
                          <div className="flex items-center gap-2 text-rose-400 max-w-md truncate">
                            <AlertCircle size={14} />
                            <span>{item.lastError}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions — cleaner alignment */}
                    <div className="flex md:flex-col items-center justify-center gap-3 border-t-2 md:border-t-0 md:border-l-2 border-neo-border/40 pt-4 md:pt-0 md:pl-7 md:min-w-[140px]">
                      {item.status === 'queued' && (
                        <button 
                          onClick={() => publishNow(item.id)}
                          className="flex-1 md:flex-none p-2.5 bg-brand-yellow text-neo-text rounded-lg font-black flex items-center justify-center gap-2 border-2 border-neo-border hover:translate-y-[-1px] active:translate-y-[1px] transition-all w-full"
                          style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                        >
                          <Play size={16} fill="currentColor" />
                          <span>Publish Now</span>
                        </button>
                      )}
                      {item.status === 'uploading' && (
                        <div className="flex-1 md:flex-none p-2.5 bg-brand-cyan/10 text-brand-cyan rounded-lg border-2 border-brand-cyan/30 flex items-center justify-center gap-2 w-full cursor-default">
                          <Loader2 size={16} className="animate-spin" />
                          <span className="font-bold text-sm">Processing...</span>
                        </div>
                      )}
                      {item.status === 'published' && (() => {
                        const liveUrl = getPublicLiveUrl(item);
                        if (liveUrl) {
                          return (
                            <a
                              href={liveUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="flex-1 md:flex-none p-2.5 bg-neo-bg hover:bg-brand-lime/20 text-neo-text rounded-lg border-2 border-neo-border flex items-center justify-center gap-2 transition-all w-full"
                            >
                              <ExternalLink size={16} />
                              <span>View Live</span>
                            </a>
                          );
                        }
                        return (
                          <div
                            className="flex-1 md:flex-none p-2.5 bg-neo-bg text-neo-text/60 rounded-lg border-2 border-neo-border border-dashed flex items-center justify-center gap-2 w-full cursor-default select-none"
                            title="This post is not publicly viewable"
                            aria-label="Published privately"
                          >
                            <Lock size={16} />
                            <span>Published privately</span>
                          </div>
                        );
                      })()}
                      {item.status === 'failed' && (
                        <button 
                          onClick={() => publishNow(item.id)}
                          className="flex-1 md:flex-none p-2.5 bg-rose-200 text-rose-800 border-2 border-rose-400 rounded-lg font-black flex items-center justify-center gap-2 hover:bg-rose-300 transition-all w-full"
                          style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                        >
                          <RefreshCw size={16} />
                          <span>Retry Manually</span>
                        </button>
                      )}
                      {item.status !== 'uploading' && (
                        <button 
                          onClick={() => setPendingRemoval(item)}
                          className="p-2.5 bg-neo-bg hover:bg-rose-200 text-neo-text/50 hover:text-rose-600 rounded-lg border-2 border-neo-border transition-all"
                          title="Remove from queue"
                          aria-label={`Remove ${item.title || 'item'} from queue`}
                        >
                          <Trash2 size={18} />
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
          <div className="space-y-4" aria-busy="true" aria-live="polite">
            <QueueCardSkeleton />
            <QueueCardSkeleton />
            <QueueCardSkeleton />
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
            <p className="text-[15px] text-neo-text/45 max-w-sm mb-8 leading-relaxed z-10">
              Schedule content from the Upload Center or Trend Analyzer to see it appear here for automated distribution.
            </p>
            <button className="px-6 py-3 bg-neo-bg hover:bg-brand-lime/20 text-neo-text rounded-lg border-2 border-neo-border font-bold transition-all press-scale touch-feedback z-10" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
              Go to Upload Center
            </button>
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
    </div>
  );
}
