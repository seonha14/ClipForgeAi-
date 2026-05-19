/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Eye,
  Heart,
  MessageCircle,
  TrendingUp,
  Clock,
  BarChart3,
  Youtube,
  Music,
  Instagram,
  RefreshCw,
  ChevronRight,
  Play,
  LayoutGrid,
  List,
  Search,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Activity,
  Loader2
} from 'lucide-react';
import { SectionHeader, StatCard, GlassCard, Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { QuotaMonitor } from '../components/QuotaMonitor';
import { cn, formatNumber } from '../lib/utils';
import { toast } from 'react-hot-toast';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar
} from 'recharts';
import {
  computeOperationalMetrics,
  computePlatformBreakdown,
  computeChartData,
  computeTrend
} from '../lib/analyticsAggregation';


export default function Analytics() {
  const {
    accounts,
    contents,
    scheduledQueue,
    lastRefresh,
    isLoading: storeLoading,
    unifiedAnalytics,
    activePlatforms,
    togglePlatformFilter,
    refreshUnifiedAnalytics,
    fetchUnifiedAnalytics,
    fetchQueue,
    isBackendOnline,
    fetchQuotaStatus
  } = useStore();

  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('list');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [sortBy, setSortBy] = React.useState<'newest' | 'views' | 'likes'>('newest');
  const [selectedVideo, setSelectedVideo] = React.useState<any>(null);


  // Compute real operational metrics
  const metrics = React.useMemo(
    () => computeOperationalMetrics(scheduledQueue, contents),
    [scheduledQueue, contents]
  );

  const platformBreakdown = React.useMemo(
    () => computePlatformBreakdown(scheduledQueue, accounts),
    [scheduledQueue, accounts]
  );

  const chartData = React.useMemo(
    () => computeChartData(scheduledQueue, 7),
    [scheduledQueue]
  );

  const hasChartActivity = React.useMemo(
    () => chartData.some(d => d.publishes > 0 || d.failures > 0),
    [chartData]
  );

  // Trends
  const uploadsTrend = React.useMemo(
    () => computeTrend(scheduledQueue, 7, items => items.length),
    [scheduledQueue]
  );

  const publishedTrend = React.useMemo(
    () => computeTrend(scheduledQueue, 7, items =>
      items.filter(u => ['published', 'posted'].includes(u.status)).length
    ),
    [scheduledQueue]
  );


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
    fetchQueue();
  }, [fetchUnifiedAnalytics, fetchQuotaStatus, fetchQueue]);

  const handleManualRefresh = async () => {
    setIsLoading(true);
    await refreshUnifiedAnalytics();
    await fetchQueue();
    setIsLoading(false);
  };


  const getStatusColor = (status: string) => {
    switch(status) {
      case 'real': return 'bg-emerald-200 text-emerald-800 border-neo-border';
      case 'stale': return 'bg-amber-200 text-amber-800 border-neo-border';
      case 'mock': return 'bg-cyan-200 text-cyan-800 border-neo-border';
      case 'quota_limited': return 'bg-rose-200 text-rose-800 border-neo-border';
      default: return 'bg-neo-bg text-neo-text/50 border-neo-border';
    }
  };

  const noActivity = scheduledQueue.length === 0 && !unifiedAnalytics;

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
              <AlertTriangle size={24} />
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
        {noActivity ? (
          <>
            <StatCard label="Total Uploads" value="--" icon={Upload} />
            <StatCard label="Published" value="--" icon={CheckCircle2} />
            <StatCard label="Success Rate" value="--" icon={Activity} />
            <StatCard label="Failed" value="--" icon={AlertTriangle} />
          </>
        ) : (
          <>
            <StatCard
              label="Total Uploads"
              value={formatNumber(metrics.totalUploads)}
              icon={Upload}
              trend={uploadsTrend}
            />
            <StatCard
              label="Published"
              value={formatNumber(metrics.totalPublished)}
              icon={CheckCircle2}
              trend={publishedTrend}
            />
            <StatCard
              label="Success Rate"
              value={`${metrics.successRate}%`}
              icon={Activity}
            />
            <StatCard
              label="Failed"
              value={formatNumber(metrics.totalFailed)}
              icon={AlertTriangle}
              className={metrics.totalFailed > 0 ? "border-rose-300 bg-rose-50/50" : undefined}
            />
          </>
        )}
      </div>


      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Publishing Activity Chart */}
        <GlassCard className="lg:col-span-2 p-8">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h3 className="text-xl font-black text-neo-text">Publishing Activity</h3>
              <p className="text-xs text-neo-text/50 font-bold">Last 7 days</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded bg-brand-cyan border-2 border-neo-border" />
                <span className="text-[10px] font-black text-neo-text/60">Publishes</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded bg-rose-400 border-2 border-neo-border" />
                <span className="text-[10px] font-black text-neo-text/60">Failures</span>
              </div>
            </div>
          </div>
          <div className="h-[350px] w-full">
            {storeLoading && scheduledQueue.length === 0 ? (
              <div className="h-full flex items-center justify-center">
                <div className="w-10 h-10 border-4 border-brand-cyan/30 border-t-brand-cyan rounded-full animate-spin" />
              </div>
            ) : hasChartActivity ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(26,26,26,0.1)" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#1a1a1a', fontSize: 10, fontWeight: 700 }}
                    dy={10}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#1a1a1a', fontSize: 10, fontWeight: 700 }}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '3px solid #1a1a1a',
                      borderRadius: '8px',
                      boxShadow: '4px 4px 0px 0px #1a1a1a'
                    }}
                    itemStyle={{ color: '#1a1a1a', fontWeight: 700 }}
                  />
                  <Bar dataKey="publishes" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="failures" fill="#fb7185" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center border-3 border-dashed border-neo-border rounded-lg gap-4">
                <BarChart3 size={40} className="text-neo-text/20" />
                <p className="text-neo-text/50 text-sm font-bold">No publishing activity this week</p>
                <p className="text-neo-text/30 text-xs font-medium">Schedule uploads to see activity here.</p>
              </div>
            )}
          </div>
        </GlassCard>


        {/* Operational Overview - Right Column */}
        <div className="space-y-6">
          {/* Queue Status */}
          <GlassCard className="border-brand-cyan bg-cyan-50 p-6">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-1.5 bg-brand-cyan/20 rounded-lg text-brand-cyan border-2 border-neo-border" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                <BarChart3 size={18} />
              </div>
              <h3 className="font-black text-lg text-neo-text">Queue Status</h3>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-neo-surface rounded-lg border-2 border-neo-border text-center" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                <p className="text-[9px] font-black text-neo-text/50 uppercase tracking-widest mb-1">Queued</p>
                <p className="text-lg font-black text-neo-text">{metrics.totalQueued}</p>
              </div>
              <div className="p-3 bg-neo-surface rounded-lg border-2 border-neo-border text-center" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                <p className="text-[9px] font-black text-neo-text/50 uppercase tracking-widest mb-1">Scheduled</p>
                <p className="text-lg font-black text-neo-text">{metrics.totalScheduled}</p>
              </div>
              <div className="p-3 bg-neo-surface rounded-lg border-2 border-neo-border text-center" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                <p className="text-[9px] font-black text-neo-text/50 uppercase tracking-widest mb-1">Retries</p>
                <p className="text-lg font-black text-neo-text">{metrics.totalRetries}</p>
              </div>
            </div>
          </GlassCard>


          {/* Today's Activity */}
          <GlassCard className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-1.5 bg-emerald-200 rounded-lg text-emerald-800 border-2 border-neo-border" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                <Clock size={18} />
              </div>
              <h3 className="font-black text-lg text-neo-text">Today's Activity</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-neo-surface rounded-lg border-2 border-neo-border text-center" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                <p className="text-[9px] font-black text-neo-text/50 uppercase tracking-widest mb-1">Uploads</p>
                <p className="text-lg font-black text-neo-text">{metrics.uploadsToday}</p>
              </div>
              <div className="p-3 bg-neo-surface rounded-lg border-2 border-neo-border text-center" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                <p className="text-[9px] font-black text-neo-text/50 uppercase tracking-widest mb-1">Publishes</p>
                <p className="text-lg font-black text-neo-text">{metrics.publishesToday}</p>
              </div>
            </div>
          </GlassCard>


          {/* Platform Health */}
          <GlassCard className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-1.5 bg-purple-200 rounded-lg text-purple-800 border-2 border-neo-border" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                <TrendingUp size={18} />
              </div>
              <h3 className="font-black text-lg text-neo-text">Platform Health</h3>
            </div>
            <div className="space-y-2">
              {platformBreakdown.map((pb) => (
                <div
                  key={pb.platform}
                  className="flex items-center justify-between p-2.5 bg-neo-surface rounded-lg border-2 border-neo-border"
                >
                  <div className="flex items-center gap-2">
                    <div className="p-1 bg-neo-bg rounded border border-neo-border">
                      {pb.platform === 'youtube' && <Youtube size={12} className="text-rose-500" />}
                      {pb.platform === 'tiktok' && <Music size={12} className="text-cyan-600" />}
                      {pb.platform === 'instagram' && <Instagram size={12} className="text-purple-600" />}
                      {pb.platform === 'facebook_reels' && <Play size={12} className="text-blue-600" />}
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-neo-text">
                      {pb.platform === 'facebook_reels' ? 'Facebook' : pb.platform}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-neo-text/60">
                      {pb.totalPublishes} pub
                    </span>
                    <div
                      className={cn(
                        "w-2 h-2 rounded-full border border-neo-border",
                        pb.connected ? "bg-emerald-400" : "bg-neo-text/20"
                      )}
                      title={pb.connected ? 'Connected' : 'Not connected'}
                    />
                  </div>
                </div>
              ))}
            </div>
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
