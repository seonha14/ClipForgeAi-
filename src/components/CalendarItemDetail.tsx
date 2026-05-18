/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useCallback } from 'react';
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
} from 'lucide-react';
import { Badge } from './ui/Cards';
import { cn, formatDate } from '../lib/utils';
import { getPublicLiveUrl } from '../lib/publishUrl';
import type { Content, ScheduledUpload } from '../types';

interface CalendarItemDetailProps {
  isOpen: boolean;
  onClose: () => void;
  item: Content | null;
  queueMatch: ScheduledUpload | undefined;
  onOpenInQueue: () => void;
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

export default function CalendarItemDetailModal({
  isOpen,
  onClose,
  item,
  queueMatch,
  onOpenInQueue,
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
            </div>

            {/* Footer actions */}
            <div className="p-5 border-t-3 border-neo-border bg-neo-bg/30 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 bg-neo-bg hover:bg-neo-bg/80 text-neo-text font-bold rounded-lg border-2 border-neo-border transition-all text-sm"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenInQueue();
                }}
                className="flex-1 py-3 bg-brand-yellow text-neo-text font-black rounded-lg border-3 border-neo-border hover:translate-y-[-1px] active:translate-y-[1px] transition-all flex items-center justify-center gap-2 text-sm"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              >
                Open in Distribution Queue
                <ArrowRight size={16} />
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
