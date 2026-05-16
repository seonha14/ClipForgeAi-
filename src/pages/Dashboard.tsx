/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Video, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  TrendingUp, 
  Eye, 
  Heart, 
  Percent,
  Play,
  ArrowRight,
  Zap,
  Users,
  Music,
  Youtube,
  Instagram,
  RefreshCw,
  Loader2,
  Trash2,
  Activity
} from 'lucide-react';
import { StatCard, SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { QuotaMonitor } from '../components/QuotaMonitor';
import { formatNumber, cn } from '../lib/utils';
import { format } from 'date-fns';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer
} from 'recharts';

export default function Dashboard({ onChangeTab }: { onChangeTab?: (tab: string) => void }) {
  const { 
    stats, 
    contents, 
    trends, 
    analytics, 
    uploadLogs, 
    scheduledQueue,
    isLoading: storeLoading, 
    retryUpload, 
    deleteContent, 
    cancelUpload,
    publishNow,
    lastRefresh, 
    unifiedAnalytics,
    activePlatforms,
    togglePlatformFilter,
    refreshUnifiedAnalytics,
    fetchUnifiedAnalytics,
    accounts,
    isBackendOnline,
    fetchQuotaStatus
  } = useStore();
  const [nextPostTimer, setNextPostTimer] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'real': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
      case 'stale': return 'bg-amber-500/10 text-amber-500 border-amber-500/20';
      case 'mock': return 'bg-cyan-500/10 text-cyan-500 border-cyan-500/20';
      case 'quota_limited': return 'bg-rose-500/10 text-rose-500 border-rose-500/20';
      default: return 'bg-slate-500/10 text-slate-500 border-slate-500/20';
    }
  };

  // Trigger initial fetch
  useEffect(() => {
    fetchUnifiedAnalytics();
    fetchQuotaStatus();
  }, [fetchUnifiedAnalytics, fetchQuotaStatus]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await refreshUnifiedAnalytics();
    setIsRefreshing(false);
  };
  
  // Countdown timer for next post from QUEUE
  useEffect(() => {
    const calculateTime = () => {
      const upcoming = [...scheduledQueue]
        .filter(i => i.status === 'queued')
        .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())[0];

      if (!upcoming) {
        setNextPostTimer('No upcoming posts');
        return;
      }

      const target = new Date(upcoming.scheduledAt).getTime();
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

  // Process data for the chart from analytics
  const getChartData = () => {
    // If we have unified analytics content, we can derive recent performance
    if (unifiedAnalytics && unifiedAnalytics.content.length > 0) {
      // Group by day for the last 7 days
      const days = Array.from({ length: 7 }).map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        return d.toISOString().split('T')[0];
      });

      return days.map(day => {
        const entry = unifiedAnalytics.content.filter(v => v.postedAt.startsWith(day));
        const views = entry.reduce((acc, curr) => acc + curr.views, 0);
        return {
          name: new Date(day).toLocaleDateString([], { weekday: 'short' }),
          views
        };
      });
    }

    if (!analytics || analytics.length === 0) {
      return Array.from({ length: 7 }).map((_, i) => ({ name: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i], views: 0 }));
    }

    return analytics.slice(-7).map((an, i) => {
      let name = an.id; // Using ID as the day/date
      if (name.includes('-')) {
        // It's a date string like 2024-05-15
        const date = new Date(name);
        name = date.toLocaleDateString([], { weekday: 'short' });
      }
      return {
        name,
        views: an.views,
        engagement: an.engagementRate * 100
      };
    });
  };

  const currentChartData = getChartData();
  const topContent = [...(unifiedAnalytics?.content || [])].sort((a, b) => b.views - a.views).slice(0, 3);
  const latestTrend = trends[0];
  const processingCount = contents.filter(c => c.status === 'processing').length;

  const [debugOpen, setDebugOpen] = useState(false);
  const [clickCount, setClickCount] = useState(0);

  const handleDebugTrigger = () => {
    setClickCount(prev => prev + 1);
    if (clickCount >= 5) {
      setDebugOpen(true);
      setClickCount(0);
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <SectionHeader 
              title="Overview Dashboard" 
              description="Your content performance at a glance."
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
             <QuotaMonitor />
             {unifiedAnalytics && (
                <div className={cn(
                  "flex items-center gap-2 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider border transition-all",
                  isRefreshing ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/20 animate-pulse" : 
                  (Date.now() - new Date(unifiedAnalytics.lastRefresh).getTime() < 60000) ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : 
                  "bg-amber-500/10 text-amber-400 border-amber-500/20"
                )}>
                  {isRefreshing ? <RefreshCw size={10} className="animate-spin" /> : <Clock size={10} />}
                  {(Date.now() - new Date(unifiedAnalytics.lastRefresh).getTime() < 60000) ? "Live Sync Active" : "Cache Active (Stable)"}
                </div>
             )}
             {!isBackendOnline && (
               <div className="px-2.5 py-1 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded-lg text-[9px] font-black uppercase tracking-wider">
                 Offline Mode
               </div>
             )}
          </div>
          {Object.values(unifiedAnalytics?.platforms || {}).some((s: any) => s?.dataStatus === 'quota_limited') && (
            <div className="flex items-center gap-2 px-3 py-2 bg-rose-500/10 border border-rose-500/20 rounded-lg text-rose-500 text-[10px] animate-in slide-in-from-top-1 w-fit">
              <Zap size={12} className="fill-current" />
              <span className="font-bold uppercase tracking-wider">YouTube quota limit reached</span>
              <span className="opacity-50">|</span>
              <span className="opacity-80 font-medium whitespace-nowrap">Displaying cached analytics from snapshots</span>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {(['youtube', 'tiktok', 'instagram'] as const).map((platform) => (
              <button
                key={platform}
                onClick={() => togglePlatformFilter(platform)}
                className={cn(
                  "px-3 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-widest transition-all transition-duration-300",
                  activePlatforms.includes(platform)
                    ? "bg-white/10 border-white/20 text-white shadow-lg"
                    : "bg-white/0 border-white/5 text-slate-500 hover:text-slate-300"
                )}
              >
                {platform}
              </button>
            ))}
          </div>
        </div>
        
        {/* Scheduler Status Pill */}
        <div className="flex items-center gap-4">
          {lastRefresh && (
            <div className="flex flex-col items-end">
              <p 
                className="text-[10px] font-bold text-slate-500 uppercase tracking-widest hidden md:block cursor-pointer select-none"
                onClick={handleDebugTrigger}
              >
                 Sync: {new Date(lastRefresh).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
              <div className="flex gap-2 mt-1">
                 {(Object.entries(unifiedAnalytics?.platforms || {}) as [string, any][]).map(([p, snap]) => (
                   snap && (
                     <div key={p} className={cn("px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter border", getStatusColor(snap.dataStatus))}>
                       {p}: {snap.dataStatus}
                     </div>
                   )
                 ))}
              </div>
            </div>
          )}
          <button 
            onClick={handleManualRefresh} 
            disabled={isRefreshing}
            className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 text-slate-400 hover:text-white transition-all active:scale-95 disabled:opacity-50"
          >
            <RefreshCw size={18} className={cn((isRefreshing || storeLoading) && "animate-spin")} />
          </button>
          <div className="px-5 py-3 bg-slate-900/80 border border-slate-800 rounded-2xl flex items-center gap-4 group">
            <div className="p-2 bg-purple-500/10 rounded-lg text-purple-400">
               <Clock size={18} className={cn(processingCount > 0 && "animate-spin")} />
            </div>
            <div>
               <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Next Post In</p>
               <p className="text-sm font-black text-white font-mono">{nextPostTimer}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Loading Overlay */}
      {storeLoading && !unifiedAnalytics && (
        <div className="fixed inset-0 bg-[#020408]/50 backdrop-blur-sm z-[100] flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
             <div className="w-12 h-12 border-4 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin" />
             <p className="text-cyan-400 font-bold text-sm animate-pulse tracking-widest uppercase">Syncing Dashboard...</p>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard label="Total Views" value={formatNumber(unifiedAnalytics?.overview.totalViews ?? stats.totalViews)} icon={Eye} trend={{ value: 12.5, isPositive: true }} />
        <StatCard label="Total Likes" value={formatNumber(unifiedAnalytics?.overview.totalLikes ?? stats.totalLikes)} icon={Heart} trend={{ value: 8.2, isPositive: true }} />
        <StatCard label="Followers" value={formatNumber(unifiedAnalytics?.overview.totalSubscribers ?? stats.subscribers)} icon={Users} trend={{ value: 5.4, isPositive: true }} />
        <StatCard label="Avg Engagement" value={`${(unifiedAnalytics?.overview.engagementRate ?? stats.engagementRate).toFixed(1)}%`} icon={Percent} trend={{ value: 1.2, isPositive: true }} />
      </div>

      {/* Top Performing Content Highlights */}
      {topContent.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {topContent.map((item, idx) => (
            <GlassCard key={item.id} className="p-4 border-slate-800 hover:border-cyan-500/30 transition-all group overflow-hidden relative">
              <div className="absolute top-0 right-0 p-3">
                <div className="flex items-center gap-1.5 px-2 py-1 bg-black/40 backdrop-blur-md rounded-lg border border-white/5">
                  <span className="text-[8px] font-black text-cyan-400 uppercase tracking-widest">Rank #{idx + 1}</span>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-white/10">
                   {item.thumbnailUrl ? (
                     <img src={item.thumbnailUrl} alt="" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                   ) : (
                     <div className="w-full h-full bg-slate-800 flex items-center justify-center">
                       <Play size={16} className="text-slate-600" />
                     </div>
                   )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {item.platform === 'youtube' && <Youtube size={12} className="text-rose-500" />}
                    {item.platform === 'tiktok' && <Music size={12} className="text-cyan-400" />}
                    {item.platform === 'instagram' && <Instagram size={12} className="text-purple-400" />}
                    <h4 className="text-sm font-bold text-white truncate">{item.title}</h4>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      <Eye size={10} className="text-slate-500" />
                      <span className="text-xs font-bold text-slate-300">{formatNumber(item.views)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Heart size={10} className="text-slate-500" />
                      <span className="text-xs font-bold text-slate-300">{formatNumber(item.likes)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Content & Charts */}
        <div className="lg:col-span-8 space-y-10">
          <GlassCard className="h-[400px] flex flex-col p-8">
            <div className="flex items-center justify-between mb-10">
              <div>
                <h3 className="text-xl font-bold text-white font-display">Performance Statistics</h3>
                <p className="text-xs text-slate-500">Video accumulation over time</p>
              </div>
              <div className="flex gap-2">
                 <Badge variant="info">Views</Badge>
                 <Badge className="opacity-50">Engagement</Badge>
              </div>
            </div>
            <div className="flex-1 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={currentChartData}>
                  <defs>
                    <linearGradient id="colorViews" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10}} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10}} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                    itemStyle={{ color: '#fff' }}
                  />
                  <Area type="monotone" dataKey="views" stroke="#06b6d4" strokeWidth={3} fillOpacity={1} fill="url(#colorViews)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-white uppercase tracking-widest">Active Queue</h3>
              <button 
                onClick={() => onChangeTab?.('queue')}
                className="text-xs text-cyan-400 font-bold hover:underline transition-all"
              >
                Queue Manager
              </button>
            </div>
            <div className="space-y-4">
              {scheduledQueue.filter(c => ['queued', 'uploading', 'failed'].includes(c.status)).length === 0 ? (
                <div className="p-10 border border-dashed border-slate-800 rounded-3xl text-center scale-95 opacity-80">
                  <Video className="mx-auto text-slate-700 mb-4" size={32} />
                  <p className="text-slate-500 text-sm">No active items in queue.</p>
                </div>
              ) : (
                scheduledQueue.filter(c => ['queued', 'uploading', 'failed'].includes(c.status)).slice(0, 5).map((item) => (
                  <div 
                    key={item.id} 
                    className={cn(
                      "flex items-center gap-4 p-4 rounded-2xl bg-slate-900/40 border border-slate-800/60 transition-all group",
                      item.status === 'uploading' && "border-purple-500/30 bg-purple-500/5 shadow-[0_0_20px_rgba(168,85,247,0.1)]",
                      item.status === 'failed' && "border-rose-500/30"
                    )}
                  >
                    <div className="w-14 h-14 rounded-lg bg-slate-800 border border-slate-700 flex-shrink-0 flex items-center justify-center overflow-hidden relative">
                      {item.thumbnailUrl ? (
                         <img src={item.thumbnailUrl} alt="" className={cn("w-full h-full object-cover group-hover:scale-110 transition-transform duration-500", item.status === 'uploading' && "blur-[2px] opacity-50")} />
                      ) : (
                         <Play size={16} className="text-slate-600" />
                      )}
                      {item.status === 'uploading' && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Loader2 className="w-6 h-6 text-white animate-spin" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-semibold text-white truncate">{item.title}</h4>
                        {item.status === 'failed' && <Badge variant="error" className="text-[8px] px-1.5 ">FAILED</Badge>}
                        {item.status === 'uploading' && <Badge variant="info" className="text-[8px] px-1.5 animate-pulse">UPLOADING</Badge>}
                      </div>
                      <div className="flex items-center gap-3 mt-1">
                        <div className="flex gap-1">
                          <div className="p-1 bg-white/5 rounded">
                            {item.platform === 'youtube' && <Youtube size={10} className="text-rose-500" />}
                            {item.platform === 'tiktok' && <Music size={10} className="text-cyan-400" />}
                            {item.platform === 'instagram' && <Instagram size={10} className="text-purple-400" />}
                          </div>
                        </div>
                        <span className="text-[10px] text-slate-500 font-bold">Planned: {format(new Date(item.scheduledAt), 'MMM dd @ HH:mm')}</span>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      {item.status === 'failed' && (
                        <button 
                          onClick={() => publishNow(item.id)}
                          className="p-2 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 rounded-lg transition-all"
                        >
                          <RefreshCw size={14} />
                        </button>
                      )}
                      {item.status === 'queued' && (
                        <button 
                          onClick={() => cancelUpload(item.id)}
                          className="p-2 bg-white/5 hover:bg-rose-500/10 hover:text-rose-400 text-slate-500 rounded-lg transition-all"
                          title="Cancel upload"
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
          {/* Upload History / Logs */}
          <GlassCard className="p-6">
            <h3 className="text-xs font-black text-white uppercase tracking-widest mb-6 flex items-center justify-between">
              Activity Feed
              <span className="text-[10px] text-slate-500 lowercase font-normal">Last 24h</span>
            </h3>
            <div className="space-y-4">
              {uploadLogs.length === 0 ? (
                <p className="text-center py-6 text-slate-500 text-xs italic">No activity yet</p>
              ) : (
                uploadLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="flex gap-3">
                    <div className={cn(
                      "w-1 h-8 rounded-full mt-1",
                      log.status === 'posted' ? "bg-emerald-500" : "bg-rose-500"
                    )} />
                    <div className="flex-1">
                      <p className="text-xs text-white font-medium leading-tight line-clamp-1">
                        {log.status === 'posted' ? 'Success:' : 'Error:'} {contents.find(c => c.id === log.contentId)?.title || 'Video'}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {log.message} • {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <button className="w-full mt-6 py-2 border border-slate-800 rounded-xl text-[10px] font-bold text-slate-400 hover:text-white hover:border-slate-700 transition-all">
              Full Logs
            </button>
          </GlassCard>

          <div className="space-y-6">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyan-400 animate-pulse" fill="currentColor" />
              <h3 className="text-xs font-black text-white uppercase tracking-widest">AI Trend</h3>
            </div>
            
            {latestTrend ? (
               <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 relative overflow-hidden group shadow-xl">
                 <div className="absolute top-0 right-0 p-2">
                   <div className="bg-cyan-500/20 text-cyan-400 text-[8px] font-black px-2 py-1 rounded border border-cyan-500/20">{latestTrend.trendScore}/10</div>
                 </div>
                 <h5 className="text-cyan-400 text-[10px] font-bold mb-2 uppercase tracking-widest">Niche: {latestTrend.keyword}</h5>
                 <p className="text-sm font-medium text-slate-200 mb-4 leading-relaxed line-clamp-2">
                   {latestTrend.title}
                 </p>
                 <div className="flex items-center justify-between text-[10px] text-slate-500 border-t border-slate-800 pt-3 mt-4">
                   <span className="font-bold">Viral Chance: {parseInt(latestTrend.trendScore as any) * 10}%</span>
                   <button className="text-purple-400 font-black uppercase hover:text-white transition-colors">View Idea</button>
                 </div>
               </div>
            ) : null}

            <div 
              className="p-6 rounded-3xl bg-slate-900/40 border border-slate-800 backdrop-blur-sm group cursor-pointer hover:border-cyan-500/30 transition-all"
              onClick={() => onChangeTab?.('health')}
            >
              <h5 className="text-purple-400 text-[10px] font-bold mb-2 uppercase tracking-widest">System Health</h5>
              <div className="flex items-center justify-between mt-4">
                <span className="text-xs text-slate-400 font-medium">Scheduler</span>
                <span className="text-[10px] text-emerald-400 font-black">ACTIVE</span>
              </div>
              <div className="flex items-center justify-between mt-2">
                <span className="text-xs text-slate-400 font-medium">Auto-Retry</span>
                <span className="text-[10px] text-emerald-400 font-black">ON</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
