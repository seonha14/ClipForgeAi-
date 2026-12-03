/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Filter,
  Grid,
  List as ListIcon,
  MoreVertical,
  Play,
  Edit3,
  Trash2,
  RefreshCw,
  Archive,
  FilterX,
  Recycle,
  Hash,
} from 'lucide-react';
import { SectionHeader, Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { formatDate, cn, normalizeHashtags } from '../lib/utils';
import { ConfirmModal } from '../components/ui/Modal';
import SignedVideo from '../components/SignedVideo';
import CalendarItemDetailModal from '../components/CalendarItemDetail';
import type { Content, ScheduledUpload } from '../types';

// Map a Content row's status to the Distribution Queue's filter tabs.
// Mirrors the helper that already lives in Calendar/Dashboard so deep-links
// land on a consistent tab. Library only ever reaches Queue when a queue
// row exists, so the mapping is best-effort and falls back to 'all'.
function statusToQueueFilter(
  status: Content['status']
): 'all' | 'queued' | 'published' | 'failed' {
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

const platformDot = (p: string) => {
  switch (p) {
    case 'youtube':
      return <span className="w-1.5 h-1.5 bg-rose-500 rounded-full" />;
    case 'tiktok':
      return <span className="w-1.5 h-1.5 bg-cyan-500 rounded-full" />;
    case 'instagram':
      return <span className="w-1.5 h-1.5 bg-purple-500 rounded-full" />;
    default:
      return null;
  }
};

export default function ContentLibrary() {
  const { contents, scheduledQueue, deleteContent, archiveContent, retryUpload } =
    useStore();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [filterPlatform, setFilterPlatform] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Single source of truth for each interaction. Both the icon outside the
  // modal AND the corresponding button inside the modal write to the same
  // state slot — guarantees the trash icon and modal Remove button can
  // never produce two separate flows (per task requirement).
  const [selectedItem, setSelectedItem] = useState<Content | null>(null);
  const [repurposeCandidate, setRepurposeCandidate] = useState<Content | null>(null);
  const [itemToRemove, setItemToRemove] = useState<Content | null>(null);
  const [itemToArchive, setItemToArchive] = useState<Content | null>(null);

  const filteredContents = contents.filter(item => {
    if (item.status === 'archived') return false;
    const matchesSearch = item.title.toLowerCase().includes(search.toLowerCase());
    const matchesPlatform =
      filterPlatform === 'all' || item.platforms.includes(filterPlatform as any);
    return matchesSearch && matchesPlatform;
  });

  // Best-effort match between a Library Content row and a Distribution
  // Queue row. Same heuristic the Calendar uses (title + platform), so the
  // affordance never disagrees between the two pages.
  const findQueueMatch = (item: Content): ScheduledUpload | undefined => {
    if (!scheduledQueue || scheduledQueue.length === 0) return undefined;
    const titleNorm = (item.title || '').trim().toLowerCase();
    if (!titleNorm) return undefined;
    return scheduledQueue.find(q => {
      if (!q || !q.title) return false;
      if (q.title.trim().toLowerCase() !== titleNorm) return false;
      if (
        item.platforms?.length &&
        q.platform &&
        !item.platforms.includes(q.platform)
      ) {
        return false;
      }
      return true;
    });
  };

  const navigateToQueueFor = (item: Content) => {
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

  // Hand-off to the Upload Center with the existing media reference and
  // metadata. UploadCenter detects state.repurpose and short-circuits the
  // "must upload a new video" gate. We deliberately do NOT include analytics
  // numbers, retry counts, or anything platform-published — only the
  // reusable creative payload.
  const continueRepurpose = (item: Content) => {
    navigate('/app/upload', {
      state: {
        repurpose: {
          source: 'repurpose-library',
          contentId: item.id,
          title: item.title,
          description: item.description,
          caption: item.caption,
          // Existing library rows can store hashtags as either an array
          // or a single space/comma-separated string. Normalize before
          // sending into the navigate(...).state payload so UploadCenter
          // can safely treat r.hashtags as string[] and call .join().
          hashtags: normalizeHashtags(item.hashtags),
          thumbnailUrl: item.thumbnailUrl,
          // Keep both keys so server-side helpers that expect either name
          // pick the value up. videoUrl is the existing storage reference.
          existingVideoUrl: item.videoUrl,
          videoUrl: item.videoUrl,
          platforms: item.platforms,
          originalPublishedAt: item.scheduleDate,
          originalSourcePlatform: item.platforms?.[0],
        },
      },
    });
  };

  // Body block injected into the shared modal: caption + hashtags, surfaced
  // because Library is the metadata-editing entry point. Defensive against
  // missing arrays/strings — old rows persist hashtags as a plain string,
  // newer rows use string[]. normalizeHashtags handles both shapes plus
  // null/undefined/garbage without crashing the modal render.
  const renderModalBody = (item: Content) => {
    const hashtags = normalizeHashtags(item.hashtags);
    const description = item.description || item.caption || '';
    return (
      <div className="space-y-4 pt-1">
        {description && (
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neo-text/50 mb-1.5">
              Caption / Description
            </p>
            <p className="text-xs text-neo-text/80 leading-relaxed whitespace-pre-wrap break-words">
              {description}
            </p>
          </div>
        )}
        {hashtags.length > 0 && (
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neo-text/50 mb-1.5 flex items-center gap-1.5">
              <Hash size={10} /> Hashtags
            </p>
            <div className="flex flex-wrap gap-1.5">
              {hashtags.map(tag => (
                <span
                  key={tag}
                  className="px-2 py-0.5 bg-neo-bg border-2 border-neo-border rounded text-[10px] font-bold text-neo-text/80"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="text-[10px] text-neo-text/40 font-bold uppercase tracking-widest border-t-2 border-neo-border pt-3">
          Created {formatDate(item.createdAt)}
        </div>
      </div>
    );
  };

  // Footer extras for the shared modal. Repurpose is the primary CTA; the
  // queue button rendered by the modal itself stays as a secondary action,
  // hidden when no queue row exists.
  const renderModalActions = (item: Content) => (
    <>
      <button
        type="button"
        onClick={() => {
          // Don't close the detail modal yet — opening the confirmation
          // modal underneath would otherwise leave the parent open. We
          // close the detail modal as the confirmation modal opens.
          setSelectedItem(null);
          setRepurposeCandidate(item);
        }}
        className="flex-1 min-w-[180px] py-3 bg-brand-lime text-neo-text font-black rounded-lg border-3 border-neo-border hover:translate-y-[-1px] active:translate-y-[1px] transition-all flex items-center justify-center gap-2 text-sm"
        style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
      >
        <Recycle size={16} />
        Repurpose Content
      </button>
      <button
        type="button"
        onClick={() => {
          setSelectedItem(null);
          setItemToRemove(item);
        }}
        className="flex-1 min-w-[140px] py-3 bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold rounded-lg border-2 border-rose-400 transition-all text-sm flex items-center justify-center gap-2"
      >
        <Trash2 size={16} />
        Remove from Library
      </button>
    </>
  );

  const queueMatchForSelected = selectedItem ? findQueueMatch(selectedItem) : undefined;
  // Hide the modal's default "Open in Distribution Queue" CTA when there's
  // no actual queue row to focus — clicking it otherwise lands on /queue?all
  // with no selection, which is noisy.
  const canOpenInQueue = !!queueMatchForSelected;

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Content Library"
        description="Search, manage, and repurpose your entire history of created short-form content."
      />

      {/* Filters Bar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="relative w-full md:w-96 group">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 text-neo-text/40 group-focus-within:text-brand-cyan transition-colors"
            size={18}
          />
          <input
            type="text"
            placeholder="Search by title..."
            className="neo-input w-full bg-neo-bg border-2 border-neo-border rounded-lg pl-12 pr-4 py-4 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan transition-all font-medium"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-4 w-full md:w-auto">
          <div className="flex items-center gap-2 px-4 py-3 bg-neo-bg border-2 border-neo-border rounded-lg shrink-0">
            <Filter size={16} className="text-neo-text/50" />
            <select
              className="bg-transparent border-none text-sm font-bold text-neo-text outline-none cursor-pointer"
              value={filterPlatform}
              onChange={e => setFilterPlatform(e.target.value)}
            >
              <option value="all">All Channels</option>
              <option value="youtube">YouTube</option>
              <option value="tiktok">TikTok</option>
              <option value="instagram">Instagram</option>
            </select>
          </div>

          <div
            className="flex items-center gap-1.5 p-1.5 bg-neo-bg rounded-lg border-2 border-neo-border"
            style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
          >
            <button
              onClick={() => setViewMode('grid')}
              className={cn(
                'p-2 rounded-lg transition-all',
                viewMode === 'grid'
                  ? 'bg-brand-yellow text-neo-text border-2 border-neo-border'
                  : 'text-neo-text/50 hover:text-neo-text'
              )}
              style={viewMode === 'grid' ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
            >
              <Grid size={18} />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={cn(
                'p-2 rounded-lg transition-all',
                viewMode === 'list'
                  ? 'bg-brand-yellow text-neo-text border-2 border-neo-border'
                  : 'text-neo-text/50 hover:text-neo-text'
              )}
              style={viewMode === 'list' ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
            >
              <ListIcon size={18} />
            </button>
          </div>
        </div>
      </div>

      {filteredContents.length > 0 ? (
        viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredContents.map(item => (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedItem(item)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedItem(item);
                  }
                }}
                aria-label={`Open ${item.title} details`}
                className="bg-neo-surface border-3 border-neo-border rounded-lg p-0 flex flex-col group h-full text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              >
                <div className="relative aspect-[9/16] bg-neo-bg overflow-hidden rounded-t-[inherit]">
                  {item.thumbnailUrl ? (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : item.videoUrl ? (
                    // No stored thumbnail — show the video's first frame
                    // instead of a broken image (see UploadQueue).
                    // SignedVideo mints a fresh signed URL: the stored URL
                    // expires after 1h and stops working once the bucket
                    // is private.
                    <SignedVideo
                      src={item.videoUrl}
                      className="w-full h-full object-cover"
                      preload="metadata"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-neo-text/20">
                      <Play size={28} />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

                  <div className="absolute top-4 left-4 flex gap-2">
                    <Badge
                      variant={
                        item.status === 'posted'
                          ? 'success'
                          : item.status === 'failed'
                            ? 'error'
                            : 'info'
                      }
                    >
                      {item.status}
                    </Badge>
                    {item.status === 'failed' && (
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          retryUpload(item.id);
                        }}
                        className="p-1 px-1.5 bg-brand-yellow text-neo-text rounded border-2 border-neo-border font-bold text-[8px] hover:bg-brand-lime transition-colors"
                      >
                        RETRY
                      </button>
                    )}
                  </div>

                  <div className="absolute bottom-4 left-4 right-4 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                    <div className="flex gap-2">
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          setSelectedItem(item);
                        }}
                        className="flex-1 py-2.5 bg-neo-surface text-neo-text rounded-lg font-black flex items-center justify-center gap-2 border-2 border-neo-border hover:bg-brand-lime/20 text-xs"
                        style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                      >
                        <Play size={14} fill="currentColor" /> Preview
                      </button>
                    </div>
                  </div>
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <h3 className="font-black text-neo-text mb-2 line-clamp-1">{item.title}</h3>
                  <div className="flex items-center justify-between mt-auto">
                    <div className="flex gap-1.5">
                      {item.platforms.map(p => (
                        <span
                          key={p}
                          className="p-1 px-1.5 flex items-center gap-1 text-[9px] uppercase font-bold tracking-tight bg-neo-bg border border-neo-border rounded"
                        >
                          {platformDot(p)}
                          {p}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          // Same single repurpose flow used by the modal
                          setRepurposeCandidate(item);
                        }}
                        className="p-1.5 hover:bg-brand-lime/20 rounded-lg text-neo-text/40 hover:text-brand-cyan transition-colors"
                        title="Repurpose Content"
                        aria-label={`Repurpose ${item.title}`}
                      >
                        <Edit3 size={14} />
                      </button>
                      {item.status === 'posted' ? (
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            setItemToArchive(item);
                          }}
                          className="p-1.5 hover:bg-amber-200 rounded-lg text-neo-text/40 hover:text-amber-700 transition-colors"
                          title="Archive locally"
                        >
                          <Archive size={14} />
                        </button>
                      ) : (
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            setItemToRemove(item);
                          }}
                          className="p-1.5 hover:bg-rose-200 rounded-lg text-neo-text/40 hover:text-rose-600 transition-colors"
                          title="Remove from Library"
                          aria-label={`Remove ${item.title} from library`}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                      <button
                        onClick={e => e.stopPropagation()}
                        className="p-1.5 hover:bg-brand-lime/20 rounded-lg text-neo-text/40 hover:text-neo-text transition-colors"
                      >
                        <MoreVertical size={14} />
                      </button>
                    </div>
                  </div>
                  <p className="text-[10px] text-neo-text/50 uppercase tracking-widest mt-4 font-bold">
                    Created {formatDate(item.createdAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div
            className="bg-neo-surface border-3 border-neo-border rounded-lg overflow-hidden divide-y-2 divide-neo-border"
            style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          >
            {filteredContents.map(item => (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedItem(item)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedItem(item);
                  }
                }}
                aria-label={`Open ${item.title} details`}
                className="p-4 flex items-center gap-6 hover:bg-brand-lime/10 transition-colors group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan"
              >
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-neo-bg shrink-0 border-2 border-neo-border flex items-center justify-center">
                  {item.thumbnailUrl ? (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  ) : item.videoUrl ? (
                    <SignedVideo
                      src={item.videoUrl}
                      className="w-full h-full object-cover"
                      preload="metadata"
                    />
                  ) : (
                    <Play size={16} className="text-neo-text/20" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-black text-neo-text truncate mb-0.5">{item.title}</h4>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] text-neo-text/50 uppercase tracking-widest font-black leading-none">
                      {formatDate(item.createdAt)}
                    </span>
                    <div className="flex gap-1">
                      {item.platforms.map(p => (
                        <span key={p} className="text-[10px] text-neo-text/60">
                          #{p}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {item.status === 'failed' && (
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        retryUpload(item.id);
                      }}
                      className="p-2 hover:bg-cyan-200 rounded-lg text-cyan-600 transition-all"
                      title="Retry Upload"
                    >
                      <RefreshCw size={18} />
                    </button>
                  )}
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      // The pencil and the modal CTA both feed this single
                      // entry point — same flow, same modal, same payload.
                      setRepurposeCandidate(item);
                    }}
                    className="p-2 hover:bg-brand-lime/20 rounded-lg text-neo-text/50 hover:text-brand-cyan transition-all"
                    title="Repurpose Content"
                    aria-label={`Repurpose ${item.title}`}
                  >
                    <Edit3 size={18} />
                  </button>
                  {item.status === 'posted' ? (
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        setItemToArchive(item);
                      }}
                      className="p-2 hover:bg-amber-200 rounded-lg text-neo-text/40 hover:text-amber-700 transition-all"
                      title="Archive locally"
                    >
                      <Archive size={18} />
                    </button>
                  ) : (
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        setItemToRemove(item);
                      }}
                      className="p-2 hover:bg-rose-200 rounded-lg text-neo-text/40 hover:text-rose-600 transition-all"
                      title="Remove from Library"
                      aria-label={`Remove ${item.title} from library`}
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div
          className="h-[400px] flex flex-col items-center justify-center bg-neo-surface border-3 border-neo-border rounded-lg p-12 text-center"
          style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
        >
          <div className="p-6 bg-neo-bg border-3 border-neo-border rounded-lg mb-6">
            <FilterX size={48} className="text-neo-text/30" />
          </div>
          <h3 className="text-xl font-black text-neo-text mb-2">No matching content found</h3>
          <p className="text-neo-text/50 mb-8 max-w-sm">
            Try adjusting your filters or search terms to find what you're looking for.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setFilterPlatform('all');
            }}
            className="px-6 py-2.5 bg-neo-bg hover:bg-brand-lime/20 text-neo-text font-bold rounded-lg border-2 border-neo-border transition-all"
          >
            Clear Filters
          </button>
        </div>
      )}

      {/* Shared detail modal — the same component the Calendar and Dashboard
          Active Queue use. We pass extraBody (caption + hashtags) and
          extraActions (Repurpose / Remove) so we don't duplicate the
          modal's TimingCard, ESC handling, animation, or View Live logic. */}
      <CalendarItemDetailModal
        isOpen={!!selectedItem}
        onClose={() => setSelectedItem(null)}
        item={selectedItem}
        queueMatch={queueMatchForSelected}
        showOpenInQueue={canOpenInQueue}
        onOpenInQueue={() => {
          if (selectedItem) navigateToQueueFor(selectedItem);
        }}
        extraBody={selectedItem ? renderModalBody(selectedItem) : null}
        extraActions={selectedItem ? renderModalActions(selectedItem) : null}
      />

      {/* Repurpose confirmation. One slot, fed by both the pencil icon and
          the modal's Repurpose CTA — guarantees one flow. */}
      <ConfirmModal
        isOpen={!!repurposeCandidate}
        onClose={() => setRepurposeCandidate(null)}
        onConfirm={() => {
          if (repurposeCandidate) continueRepurpose(repurposeCandidate);
          setRepurposeCandidate(null);
        }}
        title={
          repurposeCandidate
            ? `Repurpose "${repurposeCandidate.title || 'this content'}"?`
            : 'Repurpose Content?'
        }
        message="Reuse this uploaded media and metadata to create a new scheduled or published post without uploading the video again."
        variant="brand"
        confirmText="Continue"
        cancelText="Cancel"
      />

      {/* Remove from Library. Same single slot used by the trash icon and
          the modal's Remove button. */}
      <ConfirmModal
        isOpen={!!itemToRemove}
        onClose={() => setItemToRemove(null)}
        onConfirm={async () => {
          if (itemToRemove) {
            await deleteContent(itemToRemove.id);
            setItemToRemove(null);
          }
        }}
        title={
          itemToRemove
            ? `Remove "${itemToRemove.title || 'this content'}" from Library?`
            : 'Remove from Library?'
        }
        message="This removes the content from ClipForge Library. It will NOT delete posts already published on YouTube, TikTok, or other platforms."
        variant="danger"
        confirmText="Remove from Library"
        cancelText="Cancel"
      />

      {/* Archive flow remains for posted items (orthogonal to remove). */}
      <ConfirmModal
        isOpen={!!itemToArchive}
        onClose={() => setItemToArchive(null)}
        onConfirm={async () => {
          if (itemToArchive) {
            await archiveContent(itemToArchive.id);
            setItemToArchive(null);
          }
        }}
        title="Archive Published Content?"
        message="This will hide the record from your main library. This action ONLY affects ClipForge's local database. Your content on platforms like YouTube will NOT be touched."
        variant="brand"
        confirmText="Yes, archive record"
      />
    </div>
  );
}
