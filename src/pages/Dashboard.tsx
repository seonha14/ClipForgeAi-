/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Video,
  Clock,
  Play,
  RefreshCw,
  Loader2,
  Trash2,
  Music,
  Youtube,
  Instagram,
} from 'lucide-react';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { ConfirmModal } from '../components/ui/Modal';
import CalendarItemDetailModal from '../components/CalendarItemDetail';
import { useStore } from '../store/useStore';
import { RowSkeleton, OfflineRetry } from '../components/Skeleton';
import { cn } from '../lib/utils';
import { formatScheduledAt, isValidScheduledAt, parseScheduledAt } from '../lib/dateUtils';
import type { Content, ScheduledUpload, ContentStatus } from '../types';
import {
  usePublishingAnalytics,
  publishingRangeLabel,
} from '../lib/usePublishingAnalytics';
import {
  WorkspaceStatusCards,
  PublishingAnalyticsSection,
} from '../components/analytics/PublishingAnalytics';

// Overview Dashboard — Wahdx dashboard STRUCTURE, ClipForge brutalism
// STYLE (yellow #FFD600 / black borders / hard shadows; NOT Wahdx's
// dark theme).
//
// Workspace overview + publishing analytics (same shared sections as
// the Analytics page, default view: Last 30 days, all platforms) +
// YouTube Quota + Next Post + Active Queue + Activity Feed.
//
// Social analytics (Total Views / Likes / Followers / Engagement,
// Performance Statistics chart, Top Performing Content) were REMOVED
// 2026-12-03 per the user ("bagian dashboard jangan kasih analytics
// sosmed tapi analytics schedule post") — those live on the Analytics
// page's social endpoints / the old snapshots, not here. Every number
// on this page comes from GET /api/analytics/publishing or the queue
// store — never fabricated, mocked, or random-generated.

// Map queue status to the Distribution Queue filter tabs. Mirrors the
// helper in ContentCalendar so deep-links land on a consistent tab.
function statusToQueueFilter(status: ContentStatus): 'all' | 'queued' | 'published' | 'failed' {
  switch (status) {
    case 'queued':
    case 'scheduled':
    case 'scheduling':
    case 'processing':
    case 'uploading':
      return 'queued';
    case 'published':
    case 'posted':
      return 'published';
    case 'failed':
      return 'failed';
    default:
      return 'all';
  }
}

// Adapt a ScheduledUpload (queue row) into the Content shape that
// CalendarItemDetailModal expects, so we can reuse that modal verbatim
// without a parallel implementation. The modal's TimingCard prefers the
// queueMatch.scheduledAt anyway, so the date/time fields on this synthetic
// Content are best-effort fallbacks.
function queueItemToContent(q: ScheduledUpload): Content {
  // Split the ISO scheduledAt into yyyy-MM-dd / HH:mm so the modal's meta
  // row and compact date label both render. parseScheduledAt is defensive,
  // returning null on bad input — we then fall back to empty strings.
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

export default function Dashboard() {
  const navigate = useNavigate();
  const {
    contents,
    uploadLogs,
    scheduledQueue,
    cancelUpload,
    publishNow,
    isBackendOnline,
    isLoading,
    fetchInitialData,
  } = useStore();
  const [nextPostTimer, setNextPostTimer] = useState<string>('');

  // Publishing analytics — shared with the Analytics page (same
  // endpoint, default view: Last 30 days, all platforms).
  const {
    data: pubData,
    loading: pubLoading,
    error: pubError,
    refresh: pubRefresh,
  } = usePublishingAnalytics('30d', 'all');

  // Initial data load failed (internet dropped mid-load): keep skeletons
  // on screen for the queue + activity lists instead of the "no items"
  // empty states, with a retry. A genuinely empty workspace (backend OK)
  // still shows the empty states.
  const bootFailed =
    !isLoading &&
    isBackendOnline === false &&
    contents.length === 0 &&
    scheduledQueue.length === 0;

  // Active Queue interaction state. Two distinct slots so the detail modal
  // and the delete confirmation modal can never be open at the same time
  // and don't fight for the same backdrop.
  const [selectedQueueItem, setSelectedQueueItem] = useState<ScheduledUpload | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<ScheduledUpload | null>(null);

  // Navigate to the Distribution Queue with filter + focus params so the
  // queue page's existing scroll/highlight flow (PR #21) takes over.
  const navigateToQueueFor = (item: ScheduledUpload) => {
    const params = new URLSearchParams();
    params.set('filter', statusToQueueFilter(item.status));
    if (item.id) params.set('focus', item.id);
    navigate(`/app/queue?${params.toString()}`);
  };

  useEffect(() => {
    const calculateTime = () => {
      const upcoming = [...scheduledQueue]
        .filter(i => i.status === 'queued' && isValidScheduledAt(i.scheduledAt))
        .sort((a, b) => {
          const aTime = parseScheduledAt(a.scheduledAt)?.getTime() ?? Infinity;
          const bTime = parseScheduledAt(b.scheduledAt)?.getTime() ?? Infinity;
          return aTime - bTime;
        })[0];

      if (!upcoming) {
        setNextPostTimer('No upcoming posts');
        return;
      }

      const upcomingDate = parseScheduledAt(upcoming.scheduledAt);
      if (!upcomingDate) {
        setNextPostTimer('No upcoming posts');
        return;
      }

      const target = upcomingDate.getTime();
      const now = new Date().getTime();
      const diff = target - now;

      if (diff <= 0) {
        setNextPostTimer('Processing...');
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setNextPostTimer(`${hours}h ${minutes}m ${seconds}s`);
    };

    const interval = setInterval(calculateTime, 1000);
    calculateTime();
    return () => clearInterval(interval);
  }, [scheduledQueue]);

  const processingCount = contents.filter(c => c.status === 'processing').length;

  return (
    <div className="space-y-10">
      {/* Workspace overview — Wahdx dashboard heading + actions */}
      <div className="space-y-6">
        <SectionHeader
          title="Workspace overview."
          description="Track your publishing activity and account health from one place. Manage connections in Connected Accounts."
        />
        <div className="flex flex-col sm:flex-row gap-4">
          <button
            onClick={() => navigate('/app/upload')}
            className="btn-primary cta-glow press-scale px-6 py-4 text-base font-black w-full sm:w-auto"
          >
            Create New Post
          </button>
          <button
            onClick={() => navigate('/app/accounts')}
            className="px-6 py-4 bg-neo-surface border-3 border-neo-border rounded-lg text-base font-black text-neo-text press-scale w-full sm:w-auto hover:bg-brand-lime/20 transition-all"
            style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
          >
            Manage Social Accounts
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div
            className="px-5 py-3 bg-neo-surface border-3 border-neo-border rounded-lg flex items-center gap-4"
            style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
          >
            <div
              className="p-2 bg-brand-purple/20 rounded-lg border-2 border-neo-border text-brand-purple"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              <Clock size={18} className={cn(processingCount > 0 && 'animate-spin')} />
            </div>
            <div>
              <p className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest">Next Post In</p>
              <p className="text-sm font-black text-neo-text font-mono">{nextPostTimer}</p>
            </div>
          </div>
          {!isBackendOnline && (
            <div
              className="px-2.5 py-1 bg-rose-200 text-rose-800 border-2 border-neo-border rounded-md text-[9px] font-black uppercase tracking-wider"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              Offline Mode
            </div>
          )}
        </div>
      </div>

      {pubError && (
        <div className="p-4 border-3 border-rose-500 bg-rose-50 rounded-lg text-sm font-bold text-rose-800">
          {pubError}
        </div>
      )}

      <WorkspaceStatusCards workspace={pubData?.workspace ?? null} loading={pubLoading && !pubData} />

      <PublishingAnalyticsSection
        data={pubData}
        loading={pubLoading}
        error={pubError}
        onRetry={pubRefresh}
        rangeLabel={publishingRangeLabel('30d')}
        platformChip="All platforms"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Content — Active Queue */}
        <div className="lg:col-span-8 space-y-10">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-neo-text uppercase tracking-widest">Active Queue</h3>
              <button
                onClick={() => navigate('/app/queue')}
                className="text-xs text-brand-purple font-black hover:underline transition-all"
              >
                Queue Manager
              </button>
            </div>
            <div className="space-y-4">
              {isLoading || bootFailed ? (
                <div aria-busy="true" aria-live="polite" className="space-y-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="rounded-lg bg-neo-surface border-3 border-neo-border"
                      style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
                    >
                      <RowSkeleton />
                    </div>
                  ))}
                  {bootFailed && <OfflineRetry onRetry={() => fetchInitialData()} />}
                </div>
              ) : scheduledQueue.filter(c => ['queued', 'uploading', 'failed'].includes(c.status)).length === 0 ? (
                <div
                  className="p-10 border-3 border-dashed border-neo-border rounded-lg text-center"
                >
                  <Video className="mx-auto text-neo-text/30 mb-4" size={32} />
                  <p className="text-neo-text/50 text-sm font-bold">No active items in queue.</p>
                </div>
              ) : (
                scheduledQueue.filter(c => ['queued', 'uploading', 'failed'].includes(c.status)).slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedQueueItem(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedQueueItem(item);
                      }
                    }}
                    aria-label={`View details for ${item.title || 'queue item'}`}
                    className={cn(
                      "flex items-center gap-4 p-4 rounded-lg bg-neo-surface border-3 border-neo-border transition-all group cursor-pointer hover:bg-brand-lime/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan",
                      item.status === 'uploading' && "border-brand-purple bg-brand-purple/5",
                      item.status === 'failed' && "border-rose-500 bg-rose-50"
                    )}
                    style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
                  >
                    <div className="w-14 h-14 rounded-lg bg-neo-bg border-2 border-neo-border flex-shrink-0 flex items-center justify-center overflow-hidden relative">
                      {item.thumbnailUrl ? (
                         <img src={item.thumbnailUrl} alt="" className={cn("w-full h-full object-cover", item.status === 'uploading' && "opacity-50")} />
                      ) : (
                         <Play size={16} className="text-neo-text/30" />
                      )}
                      {item.status === 'uploading' && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Loader2 className="w-6 h-6 text-brand-purple animate-spin" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-black text-neo-text truncate">{item.title}</h4>
                        {item.status === 'failed' && <Badge variant="error">FAILED</Badge>}
                        {item.status === 'uploading' && <Badge variant="info">UPLOADING</Badge>}
                      </div>
                      <div className="flex items-center gap-3 mt-1">
                        <div className="flex gap-1">
                          <div className="p-1 bg-neo-bg rounded border border-neo-border">
                            {item.platform === 'youtube' && <Youtube size={10} className="text-rose-500" />}
                            {item.platform === 'tiktok' && <Music size={10} className="text-cyan-600" />}
                            {item.platform === 'instagram' && <Instagram size={10} className="text-purple-600" />}
                          </div>
                        </div>
                        <span className="text-[10px] text-neo-text/50 font-bold">Planned: {formatScheduledAt(item.scheduledAt, 'MMM dd @ HH:mm')}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {item.status === 'failed' && (
                        <button
                          onClick={(e) => { e.stopPropagation(); publishNow(item.id); }}
                          className="p-2 bg-cyan-200 hover:bg-cyan-300 text-cyan-800 rounded-lg border-2 border-neo-border transition-all"
                          style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                        >
                          <RefreshCw size={14} />
                        </button>
                      )}
                      {item.status === 'queued' && (
                        <button
                          onClick={(e) => { e.stopPropagation(); setPendingRemoval(item); }}
                          className="p-2 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded-lg border-2 border-neo-border transition-all"
                          title="Remove from queue"
                          aria-label={`Remove ${item.title || 'item'} from queue`}
                          style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="lg:col-span-4 space-y-8">
          <GlassCard className="p-6">
            <h3 className="text-xs font-black text-neo-text uppercase tracking-widest mb-6 flex items-center justify-between">
              Activity Feed
              {/* v1.8.4: was "Last 24h" — /api/app-data returns the latest
                  50 logs with NO time filter, so the feed is "latest",
                  not "last 24 hours". */}
              <span className="text-[10px] text-neo-text/40 lowercase font-normal">Latest</span>
            </h3>
            <div className="space-y-4">
              {isLoading || bootFailed ? (
                <div aria-busy="true" aria-live="polite" className="space-y-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex gap-3">
                      <div className="w-1.5 h-8 rounded-full skeleton-shimmer mt-1" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-3/4 rounded skeleton-shimmer" />
                        <div className="h-3 w-1/2 rounded skeleton-shimmer opacity-60" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : uploadLogs.length === 0 ? (
                <p className="text-center py-6 text-neo-text/40 text-xs italic font-bold">No activity yet</p>
              ) : (
                uploadLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="flex gap-3">
                    <div className={cn(
                      "w-1.5 h-8 rounded-full mt-1 border border-neo-border",
                      log.status === 'posted' ? "bg-emerald-400" : "bg-rose-400"
                    )} />
                    <div className="flex-1">
                      <p className="text-xs text-neo-text font-bold leading-tight line-clamp-1">
                        {log.status === 'posted' ? 'Success:' : 'Error:'} {contents.find(c => c.id === log.contentId)?.title || 'Video'}
                      </p>
                      <p className="text-[10px] text-neo-text/50 mt-0.5 font-medium">
                        {log.message} • {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <button
              onClick={() => navigate('/app/queue')}
              className="w-full mt-6 py-2 border-2 border-neo-border rounded-lg text-[10px] font-black text-neo-text/60 hover:text-neo-text hover:bg-brand-lime/20 transition-all"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              Full Logs
            </button>
          </GlassCard>

        </div>
      </div>

      {/*
        Active Queue interaction modals.

        - Detail modal: reuses CalendarItemDetailModal verbatim. We adapt
          the ScheduledUpload row into the Content shape it expects, and
          pass the original queue row as queueMatch so the modal's
          TimingCard can use queueMatch.scheduledAt + retryCount + lastError
          + publishResult exactly as it does for calendar items.
        - Confirmation modal: identical copy and behaviour as the
          Distribution Queue's row removal modal. cancelUpload() still hits
          the same DELETE /api/scheduled-uploads/:id endpoint — backend
          unchanged.
      */}
      <CalendarItemDetailModal
        isOpen={!!selectedQueueItem}
        onClose={() => setSelectedQueueItem(null)}
        item={selectedQueueItem ? queueItemToContent(selectedQueueItem) : null}
        queueMatch={selectedQueueItem ?? undefined}
        onOpenInQueue={() => {
          if (selectedQueueItem) navigateToQueueFor(selectedQueueItem);
        }}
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
    </div>
  );
}
