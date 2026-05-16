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
  MoreVertical,
  Calendar
} from 'lucide-react';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { ScheduledUpload } from '../types';
import { format, formatDistanceToNow } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';

function CountdownTimer({ targetDate }: { targetDate: string }) {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const target = new Date(targetDate);
      const diff = target.getTime() - now.getTime();

      if (diff <= 0) {
        setTimeLeft('Due now');
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
    }, 1000);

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
            className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-slate-400 hover:text-white transition-all"
            title="Refresh queue"
          >
            <RefreshCw size={18} className={isLoading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <GlassCard className="p-6 border-l-4 border-l-brand-cyan">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-400 uppercase tracking-wider">Scheduled</span>
            <Clock size={20} className="text-brand-cyan" />
          </div>
          <div className="text-3xl font-black text-white">{stats.queued}</div>
          <p className="text-xs text-slate-500 mt-1">Pending distribution</p>
        </GlassCard>

        <GlassCard className="p-6 border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-400 uppercase tracking-wider">Published</span>
            <CheckCircle2 size={20} className="text-emerald-500" />
          </div>
          <div className="text-3xl font-black text-white">{stats.published}</div>
          <p className="text-xs text-slate-500 mt-1">Live on platforms</p>
        </GlassCard>

        <GlassCard className="p-6 border-l-4 border-l-rose-500">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-400 uppercase tracking-wider">Issues</span>
            <AlertCircle size={20} className="text-rose-500" />
          </div>
          <div className="text-3xl font-black text-white">{stats.failed}</div>
          <p className="text-xs text-slate-500 mt-1">Requiring action</p>
        </GlassCard>
      </div>

      <div className="flex items-center gap-2 border-b border-white/5 pb-1">
        {(['all', 'queued', 'published', 'failed'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 text-xs font-black uppercase tracking-[0.15em] transition-all relative ${
              filter === f ? 'text-white' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            {f}
            {filter === f && (
              <motion.div 
                layoutId="activeFilter"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-cyan"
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
                <GlassCard className="p-4 md:p-6 group overflow-hidden">
                  <div className="flex flex-col md:flex-row gap-6">
                    <div className="w-full md:w-48 h-32 rounded-xl overflow-hidden bg-slate-800 flex-shrink-0 relative">
                      {item.thumbnailUrl ? (
                        <img src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-600">
                          <Play size={32} />
                        </div>
                      )}
                      <div className="absolute top-2 left-2">
                        <Badge variant={item.platform === 'youtube' ? 'info' : 'default'} className="backdrop-blur-md">
                          {item.platform}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="text-lg font-bold text-white truncate mb-1">{item.title}</h3>
                          <p className="text-sm text-slate-400 line-clamp-2 mb-4">{item.description}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {item.status === 'queued' && (
                            <div className="hidden md:flex flex-col items-end mr-4">
                              <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Publishing In</span>
                              <CountdownTimer targetDate={item.scheduledAt} />
                            </div>
                          )}
                          <div className="p-2 bg-white/5 rounded-xl border border-white/5">
                            {item.status === 'published' ? (
                              <CheckCircle2 size={18} className="text-emerald-500" />
                            ) : item.status === 'failed' ? (
                              <AlertCircle size={18} className="text-rose-500" />
                            ) : item.status === 'uploading' ? (
                              <Loader2 size={18} className="text-brand-cyan animate-spin" />
                            ) : (
                              <Clock size={18} className="text-slate-400" />
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-y-3 gap-x-6 text-xs text-slate-500">
                        <div className="flex items-center gap-2">
                          <Calendar size={14} />
                          <span>{format(new Date(item.scheduledAt), 'MMM dd, yyyy • HH:mm')}</span>
                        </div>
                        {item.retryCount && item.retryCount > 0 && (
                          <div className="flex items-center gap-2 text-amber-500">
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

                    <div className="flex md:flex-col items-center justify-center gap-2 border-t md:border-t-0 md:border-l border-white/5 pt-4 md:pt-0 md:pl-6">
                      {item.status === 'queued' && (
                        <>
                          <button 
                            onClick={() => publishNow(item.id)}
                            className="flex-1 md:flex-none p-2.5 bg-brand-cyan text-slate-950 rounded-xl font-bold flex items-center justify-center gap-2 hover:scale-105 active:scale-95 transition-all w-full"
                          >
                            <Play size={16} fill="currentColor" />
                            <span>Publish Now</span>
                          </button>
                          <button 
                            onClick={() => cancelUpload(item.id)}
                            className="p-2.5 bg-white/5 hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 rounded-xl transition-all"
                            title="Cancel upload"
                          >
                            <Trash2 size={18} />
                          </button>
                        </>
                      )}
                      {item.status === 'published' && item.publishResult?.videoUrl && (
                        <a 
                          href={item.publishResult.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 md:flex-none p-2.5 bg-white/5 hover:bg-white/10 text-white rounded-xl border border-white/10 flex items-center justify-center gap-2 transition-all w-full"
                        >
                          <ExternalLink size={16} />
                          <span>View Live</span>
                        </a>
                      )}
                      {item.status === 'failed' && (
                        <button 
                          onClick={() => publishNow(item.id)}
                          className="flex-1 md:flex-none p-2.5 bg-rose-500/10 text-rose-500 border border-rose-500/20 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-rose-500/20 transition-all w-full"
                        >
                          <RefreshCw size={16} />
                          <span>Retry Manually</span>
                        </button>
                      )}
                      <button className="p-2.5 text-slate-600 hover:text-white transition-colors">
                        <MoreVertical size={18} />
                      </button>
                    </div>
                  </div>
                </GlassCard>
              </motion.div>
            ))}
          </AnimatePresence>
        ) : (
          <GlassCard className="p-20 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 bg-white/5 rounded-3xl flex items-center justify-center text-slate-600 mb-6">
              <History size={32} />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Queue is Empty</h3>
            <p className="text-slate-500 max-w-sm mb-8">
              Schedule content from the Upload Center or Trend Analyzer to see it appear here for automation.
            </p>
            <button className="px-6 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl border border-white/10 font-bold transition-all">
              Go to Upload Center
            </button>
          </GlassCard>
        )}
      </div>
    </div>
  );
}
