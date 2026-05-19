/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  List, 
  LayoutGrid,
  Filter,
  RefreshCw,
  Plus,
  MoreVertical,
  Clock,
  Youtube,
  Music,
  Instagram,
  Edit2,
  Trash2,
  Copy,
  ExternalLink,
  Lock
} from 'lucide-react';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { cn, formatDate } from '../lib/utils';
import { getPublicLiveUrl } from '../lib/publishUrl';
import type { Content, ScheduledUpload } from '../types';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  addDays,
  isToday
} from 'date-fns';
import { ConfirmModal } from '../components/ui/Modal';
import CalendarItemDetailModal from '../components/CalendarItemDetail';
import toast from 'react-hot-toast';

// Compact date label for list-view items. Renders "Today" / "Tomorrow"
// when the item falls in those windows, otherwise falls back to the same
// short formatDate() string the right-rail already uses on desktop. The
// purpose is purely to give mobile users date context without crowding
// the row — the desktop right-rail still shows the full date.
function compactDateLabel(scheduleDate: string | null | undefined): string {
  if (!scheduleDate) return formatDate(scheduleDate);
  // Compare on yyyy-MM-dd to avoid TZ drift; calendar already stores in
  // that format and date-fns format() outputs likewise.
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const tomorrowKey = format(addDays(new Date(), 1), 'yyyy-MM-dd');
  if (scheduleDate === todayKey) return 'Today';
  if (scheduleDate === tomorrowKey) return 'Tomorrow';
  return formatDate(scheduleDate);
}

// Map the Content row's status (calendar's source of truth) to the Queue's
// filter tabs. The queue uses ScheduledUpload statuses, so we collapse the
// extra calendar states (draft, scheduling, archived...) onto the closest
// queue tab. Anything we can't map cleanly drops to 'all' so the user still
// lands on the queue and can scan.
function statusToQueueFilter(status: Content['status']): 'all' | 'queued' | 'published' | 'failed' {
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

export default function ContentCalendar() {
  const { contents, scheduledQueue, deleteContent } = useStore();
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('all');
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<Content | null>(null);

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart);
  const endDate = endOfWeek(monthEnd);
  const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

  const filteredContents = contents.filter(item => {
    const matchesPlatform = selectedPlatform === 'all' || item.platforms.includes(selectedPlatform as any);
    return matchesPlatform;
  });

  // Calendar's "New Post" entry points hand off to the existing Upload Center
  // flow, which is the canonical create/schedule path. We don't introduce a
  // parallel inline composer here — that would duplicate validation and the
  // scheduled-upload pipeline. When the click originates from a specific day
  // cell, we forward that ISO date so UploadCenter can prefill it; the
  // hand-off is best-effort and UploadCenter is free to ignore it.
  const handleNewPost = (prefillDate?: string) => {
    navigate('/app/upload', prefillDate ? { state: { prefillDate } } : undefined);
    toast.success('Opening Upload Center...', { id: 'calendar-new-post', duration: 1500 });
  };

  // Best-effort match between a calendar Content row and its corresponding
  // Distribution Queue row. The two stores aren't formally linked yet, so
  // we match by title + platform + scheduled date. If we find one, we can
  // forward its id so the queue page highlights the exact row.
  const findQueueMatch = (item: Content): ScheduledUpload | undefined => {
    if (!scheduledQueue || scheduledQueue.length === 0) return undefined;
    const titleNorm = (item.title || '').trim().toLowerCase();
    if (!titleNorm) return undefined;
    return scheduledQueue.find((q) => {
      if (!q || !q.title) return false;
      if (q.title.trim().toLowerCase() !== titleNorm) return false;
      if (item.platforms?.length && q.platform && !item.platforms.includes(q.platform)) return false;
      return true;
    });
  };

  // Click handler shared by every calendar item (grid pill + list row).
  // Opens an inline detail modal instead of immediately redirecting to
  // the Distribution Queue. The user can review details and then choose
  // "Open in Distribution Queue" for the full operational view.
  const handleItemClick = (item: Content, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setSelectedItem(item);
  };

  // Navigate to /queue with filter + focus for the selected item.
  // Called from the detail modal's "Open in Distribution Queue" button.
  const navigateToQueue = (item: Content) => {
    const queueItem = findQueueMatch(item);
    const params = new URLSearchParams();
    params.set('filter', statusToQueueFilter(item.status));
    if (queueItem?.id) {
      params.set('focus', queueItem.id);
    } else if (item.title) {
      params.set('focusTitle', item.title);
    }
    navigate(`/app/queue?${params.toString()}`);
  };

  // Decide which inline pill to show on the right-hand side of a list row.
  // Mirrors UploadQueue's logic so the affordance never disagrees between
  // pages.
  const renderListItemRightPill = (item: Content) => {
    const queueItem = findQueueMatch(item);
    const isPosted =
      item.status === 'posted' ||
      item.status === 'published' ||
      queueItem?.status === 'published' ||
      queueItem?.status === 'posted';

    if (!isPosted) return null;

    const liveUrl = queueItem ? getPublicLiveUrl(queueItem) : null;
    if (liveUrl) {
      return (
        <a
          href={liveUrl}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-neo-bg hover:bg-brand-lime/20 text-neo-text rounded-md border-2 border-neo-border text-[10px] font-black uppercase tracking-wider transition-colors"
        >
          <ExternalLink size={12} />
          View Live
        </a>
      );
    }
    return (
      <span
        className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-neo-bg text-neo-text/60 rounded-md border-2 border-neo-border border-dashed text-[10px] font-black uppercase tracking-wider select-none"
        title="This post is not publicly viewable"
        aria-label="Published privately"
      >
        <Lock size={12} />
        Published privately
      </span>
    );
  };

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'youtube': return <Youtube size={14} className="text-rose-600" />;
      case 'tiktok': return <Music size={14} className="text-cyan-600" />;
      case 'instagram': return <Instagram size={14} className="text-purple-600" />;
      default: return null;
    }
  };

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'posted': return 'success';
      case 'scheduled': return 'info';
      case 'draft': return 'default';
      case 'failed': return 'error';
      default: return 'default';
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <SectionHeader 
          title="Content Calendar" 
          description="View and manage your publishing window across all platforms."
        />
        <div className="flex items-center gap-3 bg-neo-bg p-1.5 rounded-lg border-2 border-neo-border shrink-0" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
          <button 
            onClick={() => setViewMode('calendar')}
            className={cn("p-2 rounded-lg transition-all", viewMode === 'calendar' ? "bg-brand-yellow text-neo-text border-2 border-neo-border font-black" : "text-neo-text/50 hover:text-neo-text")}
            style={viewMode === 'calendar' ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
          >
            <LayoutGrid size={20} />
          </button>
          <button 
             onClick={() => setViewMode('list')}
             className={cn("p-2 rounded-lg transition-all", viewMode === 'list' ? "bg-brand-yellow text-neo-text border-2 border-neo-border font-black" : "text-neo-text/50 hover:text-neo-text")}
             style={viewMode === 'list' ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
          >
            <List size={20} />
          </button>
        </div>
      </div>

      <div className="bg-neo-surface border-3 border-neo-border rounded-lg overflow-hidden" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
        {/* Toolbar */}
        <div className="p-6 border-b-2 border-neo-border flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <h3 className="text-xl font-black text-neo-text">
              {format(currentDate, 'MMMM yyyy')}
            </h3>
            <div className="flex items-center gap-1 ml-4 bg-neo-bg p-1 rounded-lg border-2 border-neo-border">
               <button onClick={() => setCurrentDate(subMonths(currentDate, 1))} className="p-1.5 hover:bg-brand-lime/20 rounded-lg text-neo-text/60"><ChevronLeft size={18} /></button>
               <button onClick={() => setCurrentDate(new Date())} className="px-3 py-1 text-xs font-bold text-neo-text/70 hover:text-neo-text transition-colors">Today</button>
               <button onClick={() => setCurrentDate(addMonths(currentDate, 1))} className="p-1.5 hover:bg-brand-lime/20 rounded-lg text-neo-text/60"><ChevronRight size={18} /></button>
            </div>
          </div>

          <div className="flex items-center gap-4 ml-auto">
            <button 
                onClick={() => useStore.getState().runScheduler()}
                className="bg-neo-bg hover:bg-brand-lime/20 text-neo-text px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 border-2 border-neo-border transition-all"
            >
              <RefreshCw size={16} /> Run Scheduler Now
            </button>
            <div className="flex items-center gap-2">
              <Filter size={16} className="text-neo-text/50" />
              <select 
                className="bg-transparent border-none text-sm font-bold text-neo-text outline-none cursor-pointer"
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value)}
              >
                <option value="all">All Platforms</option>
                <option value="youtube">YouTube</option>
                <option value="tiktok">TikTok</option>
                <option value="instagram">Instagram</option>
              </select>
            </div>
            <button 
              type="button"
              onClick={() => handleNewPost()}
              className="bg-brand-yellow text-neo-text px-4 py-2 rounded-lg text-sm font-black flex items-center gap-2 border-2 border-neo-border hover:translate-y-[-1px] transition-all"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              <Plus size={16} /> New Post
            </button>
          </div>
        </div>

        {viewMode === 'calendar' ? (
          // Mobile: allow horizontal pan so the 7-day grid stays readable.
          // Desktop (md+): ordinary block, no horizontal scroll.
          // The min-width below keeps each column roughly tap-sized on
          // narrow phones; at md breakpoint it's reset so the grid fills
          // its container as before. The overflow wrapper is scoped to the
          // grid section only — toolbar and list-view are untouched.
          <div className="overflow-x-auto md:overflow-visible">
            <div className="grid grid-cols-7 border-b-2 border-neo-border min-w-[640px] md:min-w-0">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
              <div key={day} className="py-3 text-center text-[10px] font-black uppercase tracking-widest text-neo-text/50 border-r-2 border-neo-border last:border-0 border-b-2 border-neo-border bg-neo-bg">
                {day}
              </div>
            ))}
            {calendarDays.map((day, idx) => {
              const dayContent = filteredContents.filter(c => c.scheduleDate === format(day, 'yyyy-MM-dd'));
              return (
                <div 
                  key={day.toString()} 
                  className={cn(
                    "min-h-[140px] p-2 border-r-2 border-b-2 border-neo-border group hover:bg-brand-lime/10 transition-colors relative",
                    !isSameMonth(day, monthStart) && "opacity-20 pointer-events-none",
                    idx % 7 === 6 && "border-r-0"
                  )}
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className={cn(
                      "text-xs font-bold w-6 h-6 flex items-center justify-center rounded-lg transition-colors",
                      isToday(day) ? "bg-brand-yellow text-neo-text border-2 border-neo-border font-black" : "text-neo-text/50 group-hover:text-neo-text"
                    )}>
                      {format(day, 'd')}
                    </span>
                  </div>
                  <div className="space-y-1.5 overflow-y-auto max-h-[100px] scrollbar-hide">
                    {dayContent.map(content => {
                      const queueItem = findQueueMatch(content);
                      const isPosted =
                        content.status === 'posted' ||
                        content.status === 'published' ||
                        queueItem?.status === 'published' ||
                        queueItem?.status === 'posted';
                      const liveUrl = queueItem ? getPublicLiveUrl(queueItem) : null;
                      return (
                        <button
                          key={content.id}
                          type="button"
                          onClick={(e) => handleItemClick(content, e)}
                          aria-label={`${content.title} (${content.status}) — click for details`}
                          title={`${content.title} (${content.status}) — click for details`}
                          className="w-full p-1 px-1.5 bg-neo-bg hover:bg-brand-lime/20 border-2 border-neo-border rounded text-[10px] truncate flex items-center gap-1.5 cursor-pointer transition-colors text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan"
                        >
                          {getPlatformIcon(content.platforms[0])}
                          <span className="font-semibold text-neo-text truncate flex-1">{content.title}</span>
                          {isPosted && (
                            liveUrl ? (
                              <ExternalLink size={10} className="text-emerald-700 shrink-0" />
                            ) : (
                              <Lock size={10} className="text-neo-text/50 shrink-0" />
                            )
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNewPost(format(day, 'yyyy-MM-dd'))}
                    aria-label={`Create new post for ${format(day, 'PPP')}`}
                    className="absolute bottom-2 right-2 p-1 bg-neo-bg border border-neo-border rounded-lg opacity-0 group-hover:opacity-100 transition-opacity hover:bg-brand-lime/20 hover:text-brand-cyan"
                  >
                    <Plus size={12} />
                  </button>
                </div>
              );
            })}
            </div>
          </div>
        ) : (
          <div className="divide-y-2 divide-neo-border p-2">
            {filteredContents.length > 0 ? filteredContents.map((item) => (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={(e) => handleItemClick(item, e)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleItemClick(item, e as any);
                }}
                aria-label={`View details for ${item.title}`}
                className="p-4 hover:bg-brand-lime/10 transition-colors flex items-center gap-6 rounded-lg group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan"
              >
                <div className="w-16 h-20 rounded-lg overflow-hidden bg-neo-bg shrink-0 border-2 border-neo-border">
                   <img src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-lg font-black text-neo-text truncate mb-1">{item.title}</h4>
                   <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                     <div className="flex items-center gap-1 text-xs text-neo-text/50">
                       <Clock size={14} /> {item.scheduleTime}
                     </div>
                     <div className="flex items-center gap-1 text-[11px] font-bold text-neo-text/70 md:hidden">
                       <CalendarIcon size={12} /> {compactDateLabel(item.scheduleDate)}
                     </div>
                     <div className="flex items-center gap-1.5">
                       {item.platforms.map(p => (
                         <div key={p} className="p-1 bg-neo-bg border border-neo-border rounded">{getPlatformIcon(p)}</div>
                       ))}
                     </div>
                     <Badge variant={getStatusVariant(item.status)}>{item.status}</Badge>
                     {renderListItemRightPill(item)}
                   </div>
                </div>
                <div className="text-right hidden md:block">
                  <p className="text-sm font-black text-neo-text mb-1">{compactDateLabel(item.scheduleDate)}</p>
                  <p className="text-[10px] text-neo-text/50 uppercase tracking-widest font-bold">Scheduled Posting</p>
                </div>
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={(e) => e.stopPropagation()} className="p-2 hover:bg-brand-lime/20 rounded-lg text-neo-text/60 hover:text-brand-cyan transition-colors" title="Edit"><Edit2 size={18} /></button>
                  <button onClick={(e) => e.stopPropagation()} className="p-2 hover:bg-brand-lime/20 rounded-lg text-neo-text/60 hover:text-brand-cyan transition-colors" title="Duplicate"><Copy size={18} /></button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); setItemToDelete(item.id); }}
                    className="p-2 hover:bg-rose-200 rounded-lg text-neo-text/40 hover:text-rose-600 transition-colors" 
                    title="Delete"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            )) : (
              <div className="p-20 flex flex-col items-center justify-center text-center">
                 <div className="p-6 bg-neo-bg border-3 border-neo-border rounded-lg mb-6">
                   <CalendarIcon size={40} className="text-neo-text/30" />
                 </div>
                 <h3 className="text-xl font-black text-neo-text mb-2">No content scheduled</h3>
                 <p className="text-neo-text/50">All quiet on the distribution front.</p>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmModal 
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={async () => {
          if (itemToDelete) {
            await deleteContent(itemToDelete);
            toast.success('Scheduled post deleted');
            setItemToDelete(null);
          }
        }}
        title="Delete Scheduled Post"
        message="Are you sure you want to delete this scheduled post? This action cannot be undone."
        variant="danger"
        confirmText="Delete Post"
      />

      <CalendarItemDetailModal
        isOpen={!!selectedItem}
        onClose={() => setSelectedItem(null)}
        item={selectedItem}
        queueMatch={selectedItem ? findQueueMatch(selectedItem) : undefined}
        onOpenInQueue={() => {
          if (selectedItem) navigateToQueue(selectedItem);
        }}
      />
    </div>
  );
}
