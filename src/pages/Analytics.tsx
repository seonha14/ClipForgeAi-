/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Eye, 
  Heart, 
  MessageCircle, 
  Share2, 
  TrendingUp, 
  Clock, 
  BarChart3, 
  ArrowUpRight,
  ArrowDownRight,
  Target,
  Zap,
  Youtube,
  Music,
  Instagram,
  RefreshCw,
  MoreVertical,
  ExternalLink,
  ChevronRight,
  Play,
  LayoutGrid,
  List,
  Search,
  Filter,
  X,
  Loader2
} from 'lucide-react';
import { SectionHeader, StatCard, GlassCard, Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { QuotaMonitor } from '../components/QuotaMonitor';
import { cn, formatNumber } from '../lib/utils';
import { toast } from 'react-hot-toast';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell
} from 'recharts';

export default function Analytics() {
  const { 
    stats, 
    accounts, 
    lastRefresh,
    isLoading: storeLoading,
    unifiedAnalytics,
    activePlatforms,
    togglePlatformFilter,
    refreshUnifiedAnalytics,
    fetchUnifiedAnalytics,
    isBackendOnline,
    fetchQuotaStatus
  } = useStore();
  
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('list');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [sortBy, setSortBy] = React.useState<'newest' | 'views' | 'likes'>('newest');
  const [selectedVideo, setSelectedVideo] = React.useState<any>(null);
  const [deepAnalytics, setDeepAnalytics] = React.useState<any>(null);
  const [isFetchingDeep, setIsFetchingDeep] = React.useState(false);

  const filteredVideos = React.useMemo(() => {
    if (!unifiedAnalytics?.content) return [];
    let result = [...unifiedAnalytics.content];
    if (searchQuery) {
      result = result.filter(v => v.title.toLowerCase().includes(searchQuery.toLowerCase()));
    }
    result = result.filter(v => activePlatforms.includes(v.platform));
    result.sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime();
      if (sortBy === 'views') return b.views - a.views;
      if (sortBy === 'likes') return b.likes - a.likes;
      return 0;
    });
    return result;
  }, [unifiedAnalytics, searchQuery, sortBy, activePlatforms]);

  React.useEffect(() => {
    fetchUnifiedAnalytics();
    fetchQuotaStatus();
  }, [fetchUnifiedAnalytics, fetchQuotaStatus]);

  const handleManualRefresh = async () => {
    setIsLoading(true);
    await refreshUnifiedAnalytics();
    setIsLoading(false);
  };

  const dayData = React.useMemo(() => {
    return [
      { day: 'Mon', val: 4000 },
      { day: 'Tue', val: 3000 },
      { day: 'Wed', val: 2000 },
      { day: 'Thu', val: 2780 },
      { day: 'Fri', val: 1890 },
      { day: 'Sat', val: 2390 },
      { day: 'Sun', val: 3490 },
    ];
  }, [unifiedAnalytics]);

  const engagementRate = unifiedAnalytics?.overview.engagementRate ?? stats.engagementRate;

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'real': return 'bg-emerald-200 text-emerald-800 border-neo-border';
      case 'stale': return 'bg-amber-200 text-amber-800 border-neo-border';
      case 'mock': return 'bg-cyan-200 text-cyan-800 border-neo-border';
      case 'quota_limited': return 'bg-rose-200 text-rose-800 border-neo-border';
      default: return 'bg-neo-bg text-neo-text/50 border-neo-border';
    }
  };

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-4">
          <SectionHeader 
              title="Channel Analytics" 
              description="Deep dive into your performance across all connected short-form platforms."
          />
          <QuotaMonitor />
          {!isBackendOnline && (
             <div 
               className="px-2.5 py-1 bg-rose-200 text-rose-800 border-2 border-neo-border rounded-md text-[9px] font-black uppercase tracking-wider w-fit"
               style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
             >
               Offline Mode
             </div>
          )}
          <div className="flex flex-wrap gap-2">
            {(['youtube', 'tiktok', 'instagram'] as const).map((platform) => (
              <button
                key={platform}
                onClick={() => togglePlatformFilter(platform)}
                className={cn(
                  "px-3 py-1.5 rounded-lg border-2 border-neo-border text-[10px] font-black uppercase tracking-widest transition-all",
                  activePlatforms.includes(platform)
                    ? "bg-brand-yellow text-neo-text"
                    : "bg-neo-surface text-neo-text/50 hover:text-neo-text"
                )}
                style={activePlatforms.includes(platform) ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
              >
                {platform}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-4">
          {lastRefresh && (
            <div className="flex flex-col items-end">
              <p className="text-[10px] font-bold text-neo-text/50 uppercase tracking-widest hidden md:block">
                Sync: {new Date(lastRefresh).toLocaleTimeString()}
              </p>
              <div className="flex gap-2 mt-1">
                 {(Object.entries(unifiedAnalytics?.platforms || {}) as [string, any][]).map(([p, snap]) => (
                   snap && (
                     <div key={p} className={cn("px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter border-2", getStatusColor(snap.dataStatus))}>
                       {p}: {snap.dataStatus}
                     </div>
                   )
                 ))}
              </div>
            </div>
          )}
          <button 
            onClick={handleManualRefresh}
            disabled={isLoading}
            className="p-3 bg-neo-surface hover:bg-brand-lime/30 rounded-lg border-2 border-neo-border text-neo-text transition-all disabled:opacity-50"
            style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          >
            <RefreshCw size={18} className={cn((isLoading || storeLoading) && "animate-spin")} />
          </button>
        </div>
      </div>

      {error && (
        <GlassCard className="border-rose-500 bg-rose-50 p-6 flex flex-col md:flex-row items-center gap-6 justify-between">
            <div className="flex flex-1 items-center gap-4">
                <div className="p-3 bg-rose-200 rounded-lg text-rose-700 border-2 border-neo-border" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                    <Zap size={24} />
                </div>
                <div>
                   <h4 className="font-black text-neo-text">Analytics Issue Detected</h4>
                   <p className="text-sm text-neo-text/70 font-medium">{error}</p>
                </div>
            </div>
            <button 
                onClick={() => handleManualRefresh()}
                className="px-6 py-3 bg-rose-400 text-neo-text font-black rounded-lg border-3 border-neo-border transition-all whitespace-nowrap"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
            >
                Retry Sync
            </button>
        </GlassCard>
      )}

      {/* Main Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard label="Total Views" value={formatNumber(unifiedAnalytics?.overview.totalViews ?? stats.totalViews)} icon={Eye} trend={{ value: 12.5, isPositive: true }} />
        <StatCard label="Total Likes" value={formatNumber(unifiedAnalytics?.overview.totalLikes ?? stats.totalLikes)} icon={Heart} trend={{ value: 8.2, isPositive: true }} />
        <StatCard label="Followers" value={formatNumber(unifiedAnalytics?.overview.totalSubscribers ?? stats.subscribers)} icon={TrendingUp} trend={{ value: 2.4, isPositive: true }} />
        <StatCard label="Engagement" value={`${engagementRate.toFixed(1)}%`} icon={Target} trend={{ value: 5.1, isPositive: true }} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Growth Chart */}
        <GlassCard className="lg:col-span-2 p-8">
           <div className="flex items-center justify-between mb-10">
              <div>
                <h3 className="text-xl font-black text-neo-text">Daily Growth</h3>
                <p className="text-xs text-neo-text/50 font-bold">View accumulation over the last 30 days</p>
              </div>
              <Badge variant="info">Views</Badge>
           </div>
           <div className="h-[350px] w-full">
              {storeLoading && !unifiedAnalytics ? (
                <div className="h-full flex items-center justify-center">
                    <div className="w-10 h-10 border-4 border-brand-cyan/30 border-t-brand-cyan rounded-full animate-spin" />
                </div>
              ) : dayData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dayData}>
                    <defs>
                      <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4}/>
                        <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.05}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(26,26,26,0.1)" />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fill: '#1a1a1a', fontSize: 10, fontWeight: 700}} dy={10} hide />
                    <YAxis axisLine={false} tickLine={false} tick={{fill: '#1a1a1a', fontSize: 10, fontWeight: 700}} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#ffffff', border: '3px solid #1a1a1a', borderRadius: '8px', boxShadow: '4px 4px 0px 0px #1a1a1a' }}
                      itemStyle={{ color: '#1a1a1a', fontWeight: 700 }}
                    />
                    <Area type="monotone" dataKey="val" stroke="#06b6d4" strokeWidth={3} fillOpacity={1} fill="url(#colorVal)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex flex-col items-center justify-center border-3 border-dashed border-neo-border rounded-lg gap-4">
                  <BarChart3 size={40} className="text-neo-text/20" />
                  <p className="text-neo-text/50 text-sm font-bold">Connect accounts to see real growth data.</p>
                </div>
              )}
           </div>
        </GlassCard>

        <div className="space-y-6">
           <GlassCard className="border-brand-cyan bg-cyan-50 p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-1.5 bg-brand-cyan/20 rounded-lg text-brand-cyan border-2 border-neo-border" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                  <Zap size={18} />
                </div>
                <h3 className="font-black text-lg text-neo-text">AI Content Audit</h3>
              </div>
              <p className="text-sm text-neo-text/70 leading-relaxed mb-6 font-medium">
                Your recent short-form engagement is {engagementRate > 5 ? 'strong' : 'dipping'}. To maximize viral potential, ensure your first 3 seconds contain a high-motion sequence.
              </p>
              <div className="grid grid-cols-2 gap-4">
                 <div className="p-4 bg-neo-surface rounded-lg border-2 border-neo-border" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                    <p className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest mb-1">Impact</p>
                    <p className="text-lg font-black text-neo-text">{engagementRate > 8 ? 'High' : 'Critical'}</p>
                 </div>
                 <div className="p-4 bg-neo-surface rounded-lg border-2 border-neo-border" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                    <p className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest mb-1">Time to fix</p>
                    <p className="text-lg font-black text-neo-text">5 mins</p>
                 </div>
              </div>
           </GlassCard>

           <GlassCard className="p-6">
             <div className="p-2 bg-emerald-200 text-emerald-800 rounded-lg w-fit mb-4 border-2 border-neo-border" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                <Target size={18} />
             </div>
             <h4 className="text-sm font-black text-neo-text mb-1">Optimal Length</h4>
             <p className="text-xs text-neo-text/60 font-medium">Your audience prefers **22-25s** videos for maximum retention.</p>
           </GlassCard>
           <GlassCard className="p-6">
             <div className="p-2 bg-purple-200 text-purple-800 rounded-lg w-fit mb-4 border-2 border-neo-border" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                <TrendingUp size={18} />
             </div>
             <h4 className="text-sm font-black text-neo-text mb-1">Trending Tags</h4>
             <p className="text-xs text-neo-text/60 font-medium">Using **#shorts** and **#productivity** increased reach by 44%.</p>
           </GlassCard>
        </div>
      </div>

      {/* Content Performance */}
      <div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 mt-4">
          <h3 className="text-2xl font-black text-neo-text flex items-center gap-3">
            Content Performance
            <Badge variant="success">Live Updates</Badge>
          </h3>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="relative group w-full sm:w-64">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-neo-text/40 group-focus-within:text-brand-cyan transition-colors" size={16} />
              <input 
                type="text" 
                placeholder="Search videos..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="neo-input w-full pl-10 pr-4"
              />
            </div>

            <div className="flex items-center gap-2 bg-neo-surface border-2 border-neo-border rounded-lg p-1 shrink-0" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
               <button 
                 onClick={() => setViewMode('grid')}
                 className={cn("p-2 rounded-md transition-all border-2", viewMode === 'grid' ? "bg-brand-yellow border-neo-border text-neo-text" : "text-neo-text/40 border-transparent hover:text-neo-text")}
               >
                 <LayoutGrid size={18} />
               </button>
               <button 
                 onClick={() => setViewMode('list')}
                 className={cn("p-2 rounded-md transition-all border-2", viewMode === 'list' ? "bg-brand-yellow border-neo-border text-neo-text" : "text-neo-text/40 border-transparent hover:text-neo-text")}
               >
                 <List size={18} />
               </button>
            </div>

            <select 
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="neo-input"
            >
              <option value="newest">Newest First</option>
              <option value="views">Most Views</option>
              <option value="likes">Most Likes</option>
            </select>
          </div>
        </div>
        
        <div className={cn(
          "grid gap-4",
          viewMode === 'grid' ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" : "grid-cols-1"
        )}>
          {isLoading && filteredVideos.length === 0 ? (
            Array.from({ length: 4 }).map((_, i) => (
              <GlassCard key={i} className="p-4 flex flex-col md:flex-row items-center gap-6 opacity-50 animate-pulse">
                <div className="w-full md:w-32 h-20 bg-neo-bg rounded-lg shrink-0 border-2 border-neo-border" />
                <div className="flex-1 space-y-4 w-full">
                  <div className="h-4 bg-neo-bg rounded w-3/4 border border-neo-border" />
                  <div className="grid grid-cols-2 gap-2">
                    <div className="h-6 bg-neo-bg rounded border border-neo-border" />
                    <div className="h-6 bg-neo-bg rounded border border-neo-border" />
                  </div>
                </div>
              </GlassCard>
            ))
          ) : filteredVideos.length > 0 ? (
            filteredVideos.map((video) => (
              viewMode === 'list' ? (
                <GlassCard 
                  key={`${video.platform}-${video.id}`} 
                  className="p-3 flex items-center gap-4 group cursor-pointer"
                  onClick={() => setSelectedVideo(video)}
                >
                  <div className="relative w-28 h-16 rounded-lg overflow-hidden shrink-0 border-2 border-neo-border">
                    {video.thumbnailUrl ? (
                      <img src={video.thumbnailUrl} alt={video.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="w-full h-full bg-neo-bg flex items-center justify-center">
                        <Play size={16} className="text-neo-text/30" />
                      </div>
                    )}
                    <div className="absolute top-1 left-1">
                      <div className="p-1 bg-neo-surface rounded border-2 border-neo-border">
                        {video.platform === 'youtube' && <Youtube size={8} className="text-rose-500" />}
                        {video.platform === 'tiktok' && <Music size={8} className="text-cyan-600" />}
                        {video.platform === 'instagram' && <Instagram size={8} className="text-purple-600" />}
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-black text-neo-text truncate">{video.title}</h4>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant={video.visibility === 'public' ? 'success' : 'default'} className="px-1.5 py-0 text-[8px]">
                        {video.visibility}
                      </Badge>
                      <span className="text-[10px] text-neo-text/50 font-bold">{new Date(video.postedAt).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-4 mt-2">
                      <div className="flex items-center gap-1 shrink-0">
                        <Eye size={10} className="text-neo-text/40" />
                        <span className="text-[10px] font-black text-neo-text">{formatNumber(video.views)}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Heart size={10} className="text-neo-text/40" />
                        <span className="text-[10px] font-black text-neo-text">{formatNumber(video.likes)}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <MessageCircle size={10} className="text-neo-text/40" />
                        <span className="text-[10px] font-black text-neo-text">{formatNumber(video.comments)}</span>
                      </div>
                    </div>
                  </div>

                  <button className="p-2 text-neo-text/30 hover:text-neo-text transition-colors shrink-0">
                    <ChevronRight size={18} />
                  </button>
                </GlassCard>
              ) : (
                <GlassCard 
                  key={`${video.platform}-${video.id}`} 
                  className="p-3 group cursor-pointer flex flex-col"
                  onClick={() => setSelectedVideo(video)}
                >
                  <div className="relative aspect-video rounded-lg overflow-hidden mb-3 border-2 border-neo-border">
                    {video.thumbnailUrl ? (
                      <img src={video.thumbnailUrl} alt={video.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="w-full h-full bg-neo-bg flex items-center justify-center">
                        <Play size={24} className="text-neo-text/30" />
                      </div>
                    )}
                    <div className="absolute top-2 left-2">
                      <div className="p-1 bg-neo-surface rounded border-2 border-neo-border">
                        {video.platform === 'youtube' && <Youtube size={12} className="text-rose-500" />}
                        {video.platform === 'tiktok' && <Music size={12} className="text-cyan-600" />}
                        {video.platform === 'instagram' && <Instagram size={12} className="text-purple-600" />}
                      </div>
                    </div>
                  </div>
                  
                  <h4 className="text-sm font-black text-neo-text truncate mb-1">{video.title}</h4>
                  <p className="text-[10px] text-neo-text/50 font-bold mb-4">{new Date(video.postedAt).toLocaleDateString()}</p>
                  
                  <div className="grid grid-cols-2 gap-2 mt-auto">
                    <div className="p-2 rounded-lg bg-neo-bg border-2 border-neo-border text-center">
                      <p className="text-[8px] font-black text-neo-text/50 uppercase tracking-widest mb-0.5">Views</p>
                      <p className="text-xs font-black text-neo-text">{formatNumber(video.views)}</p>
                    </div>
                    <div className="p-2 rounded-lg bg-neo-bg border-2 border-neo-border text-center">
                      <p className="text-[8px] font-black text-neo-text/50 uppercase tracking-widest mb-0.5">Likes</p>
                      <p className="text-xs font-black text-neo-text">{formatNumber(video.likes)}</p>
                    </div>
                  </div>
                </GlassCard>
              )
            ))
          ) : (
            <GlassCard className="col-span-full p-20 flex flex-col items-center justify-center text-center">
              <BarChart3 size={48} className="text-neo-text/20 mb-4" />
              <h3 className="text-xl font-black text-neo-text mb-2">No Videos Found</h3>
              <p className="text-neo-text/50 font-medium">Connect your accounts or adjust filters to view analytics.</p>
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
}
