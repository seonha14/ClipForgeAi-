import React, { useState, useEffect } from 'react';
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
  Calendar
} from 'lucide-react';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { ScheduledUpload } from '../types';
import { formatScheduledAt, isValidScheduledAt, parseScheduledAt } from '../lib/dateUtils';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';

function CountdownTimer({ targetDate }: { targetDate: string }) {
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
        setTimeLeft('Due now');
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

  return <span className="font-mono text-brand-cyan">{timeLeft}</span>;
}

export default function UploadQueue() {
  const { scheduledQueue, fetchQueue, publishNow, cancelUpload, isLoading } = useStore();
  const [filter, setFilter] = useState<'all' | 'queued' | 'published' | 'failed'>('all');

  const filteredQueue = scheduledQueue.filter(item => {
    if (filter === 'all') return true;
    return item.status === filter;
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
            className="p-2.5 bg-neo-bg hover:bg-brand-lime/20 border-2 border-neo-border rounded-lg text-neo-text/60 hover:text-neo-text transition-all"
            title="Refresh queue"
            style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
          >
            <RefreshCw size={18} className={isLoading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-6 border-l-[6px] border-l-brand-cyan" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-neo-text/60 uppercase tracking-wider">Scheduled</span>
            <Clock size={20} className="text-brand-cyan" />
          </div>
          <div className="text-3xl font-black text-neo-text">{stats.queued}</div>
          <p className="text-xs text-neo-text/50 mt-1">Pending distribution</p>
        </div>

        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-6 border-l-[6px] border-l-emerald-500" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-neo-text/60 uppercase tracking-wider">Published</span>
            <CheckCircle2 size={20} className="text-emerald-600" />
          </div>
          <div className="text-3xl font-black text-neo-text">{stats.published}</div>
          <p className="text-xs text-neo-text/50 mt-1">Live on platforms</p>
        </div>

        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-6 border-l-[6px] border-l-rose-500" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-neo-text/60 uppercase tracking-wider">Issues</span>
            <AlertCircle size={20} className="text-rose-600" />
          </div>
          <div className="text-3xl font-black text-neo-text">{stats.failed}</div>
          <p className="text-xs text-neo-text/50 mt-1">Requiring action</p>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b-2 border-neo-border pb-1">
        {(['all', 'queued', 'published', 'failed'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 text-xs font-black uppercase tracking-[0.15em] transition-all relative ${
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
        {filteredQueue.length > 0 ? (
          <AnimatePresence mode="popLayout">
            {filteredQueue.map((item) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                layout
              >
                <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-4 md:p-6 group overflow-hidden" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
                  <div className="flex flex-col md:flex-row gap-6">
                    <div className="w-full md:w-48 h-32 rounded-lg overflow-hidden bg-neo-bg flex-shrink-0 relative border-2 border-neo-border">
                      {item.thumbnailUrl ? (
                        <img src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-neo-text/30">
                          <Play size={32} />
                        </div>
                      )}
                      <div className="absolute top-2 left-2">
                        <span className="px-2 py-0.5 bg-cyan-200 text-cyan-800 text-[10px] font-black uppercase rounded border border-cyan-400">
                          {item.platform}
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="text-lg font-black text-neo-text truncate mb-1">{item.title}</h3>
                          <p className="text-sm text-neo-text/60 line-clamp-2 mb-4">{item.description}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {item.status === 'queued' && isValidScheduledAt(item.scheduledAt) && (
                            <div className="hidden md:flex flex-col items-end mr-4">
                              <span className="text-[10px] font-black uppercase text-neo-text/50 tracking-wider">Publishing In</span>
                              <CountdownTimer targetDate={item.scheduledAt} />
                            </div>
                          )}
                          <div className="p-2 bg-neo-bg rounded-lg border-2 border-neo-border">
                            {item.status === 'published' ? (
                              <CheckCircle2 size={18} className="text-emerald-600" />
                            ) : item.status === 'failed' ? (
                              <AlertCircle size={18} className="text-rose-600" />
                            ) : item.status === 'uploading' ? (
                              <Loader2 size={18} className="text-brand-cyan animate-spin" />
                            ) : (
                              <Clock size={18} className="text-neo-text/50" />
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-y-3 gap-x-6 text-xs text-neo-text/50">
                        <div className="flex items-center gap-2">
                          <Calendar size={14} />
                          <span>{formatScheduledAt(item.scheduledAt, 'MMM dd, yyyy • HH:mm')}</span>
                        </div>
                        {item.retryCount && item.retryCount > 0 && (
                          <div className="flex items-center gap-2 text-amber-700">
                            <RefreshCw size={14} />
                            <span>Retry Count: {item.retryCount}</span>
                          </div>
                        )}
                        {item.lastError && (
                          <div className="flex items-center gap-2 text-rose-600 max-w-md truncate">
                            <AlertCircle size={14} />
                            <span>{item.lastError}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex md:flex-col items-center justify-center gap-2 border-t-2 md:border-t-0 md:border-l-2 border-neo-border pt-4 md:pt-0 md:pl-6">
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
                      {item.status === 'published' && item.publishResult?.videoUrl && (
                        <a 
                          href={item.publishResult.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 md:flex-none p-2.5 bg-neo-bg hover:bg-brand-lime/20 text-neo-text rounded-lg border-2 border-neo-border flex items-center justify-center gap-2 transition-all w-full"
                        >
                          <ExternalLink size={16} />
                          <span>View Live</span>
                        </a>
                      )}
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
                          onClick={() => {
                            const confirmed = window.confirm(
                              `Remove "${item.title || 'this item'}" from queue?\n\nThis only removes it from ClipForge — it will NOT unpublish anything from YouTube, TikTok, or other platforms.`
                            );
                            if (confirmed) cancelUpload(item.id);
                          }}
                          className="p-2.5 bg-neo-bg hover:bg-rose-200 text-neo-text/50 hover:text-rose-600 rounded-lg border-2 border-neo-border transition-all"
                          title="Remove from queue"
                        >
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        ) : (
          <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-20 flex flex-col items-center justify-center text-center" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
            <div className="w-16 h-16 bg-neo-bg border-3 border-neo-border rounded-lg flex items-center justify-center text-neo-text/30 mb-6">
              <History size={32} />
            </div>
            <h3 className="text-xl font-black text-neo-text mb-2">Queue is Empty</h3>
            <p className="text-neo-text/50 max-w-sm mb-8">
              Schedule content from the Upload Center or Trend Analyzer to see it appear here for automation.
            </p>
            <button className="px-6 py-3 bg-neo-bg hover:bg-brand-lime/20 text-neo-text rounded-lg border-2 border-neo-border font-bold transition-all" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
              Go to Upload Center
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
