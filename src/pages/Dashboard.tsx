/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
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
import { ConfirmModal } from '../components/ui/Modal';
import CalendarItemDetailModal from '../components/CalendarItemDetail';
import { useStore } from '../store/useStore';
import { QuotaMonitor } from '../components/QuotaMonitor';
import { formatNumber, cn } from '../lib/utils';
import { formatScheduledAt, isValidScheduledAt, parseScheduledAt } from '../lib/dateUtils';
import type { Content, ScheduledUpload, ContentStatus, Platform, UnifiedAnalytics, ConnectedAccount } from '../types';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer
} from 'recharts';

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

// Analytics display state type - represents what to show for each metric
type AnalyticsDisplayState = 
  | 'real'            // Show real number
  | 'loading'         // Still loading
  | 'not-connected'   // No accounts connected for active platforms
  | 'needs-permission' // Account connected but API needs additional permissions
  | 'not-supported-yet' // Platform API doesn't support analytics (e.g., TikTok unaudited apps)
  | 'expired'         // Token expired, needs reconnection
  | 'quota_limited'   // API quota reached (e.g., YouTube)
  | 'empty'           // Connected but no content/data yet
  | 'partial';        // Some data available but incomplete

// Helper function to determine what display state to show for a platform
function getAnalyticsDisplayState(
  platform: Platform,
  unifiedAnalytics: UnifiedAnalytics | null,
  accounts: ConnectedAccount[]
): AnalyticsDisplayState {
  // Check if any accounts exist for this platform
  const platformAccounts = accounts.filter(a => a.platform === platform && a.status === 'connected');
  if (platformAccounts.length === 0) {
    return 'not-connected';
  }

  // Check if we have analytics data
  if (!unifiedAnalytics) {
    return 'loading';
  }

  const platformSnapshot = unifiedAnalytics.platforms[platform];
  if (!platformSnapshot) {
    return 'empty';
  }

  // Check data status from the snapshot
  const dataStatus = platformSnapshot.dataStatus;
  if (dataStatus === 'needs-permission') return 'needs-permission';
  if (dataStatus === 'not-supported-yet') return 'not-supported-yet';
  if (dataStatus === 'expired') return 'expired';
  if (dataStatus === 'quota_limited') return 'quota_limited';
  if (dataStatus === 'partial') return 'partial';
  if (dataStatus === 'real' || dataStatus === 'cached') return 'real';

  return 'empty';
}

// Helper to get combined display state across active platforms
function getCombinedDisplayState(
  activePlatforms: Platform[],
  unifiedAnalytics: UnifiedAnalytics | null,
  accounts: ConnectedAccount[]
): { state: AnalyticsDisplayState; issues: { platform: Platform; state: AnalyticsDisplayState }[] } {
  const platformsToCheck = activePlatforms.length > 0 ? activePlatforms : (['youtube', 'tiktok', 'instagram', 'facebook_reels'] as Platform[]);
  
  const platformStates = platformsToCheck.map(p => ({
    platform: p,
    state: getAnalyticsDisplayState(p, unifiedAnalytics, accounts)
  }));

  // Collect platforms with issues
  const issues = platformStates.filter(ps => 
    ps.state === 'needs-permission' || 
    ps.state === 'not-supported-yet' || 
    ps.state === 'expired' ||
    ps.state === 'quota_limited'
  );

  // Determine overall state
  const allNotConnected = platformStates.every(ps => ps.state === 'not-connected');
  if (allNotConnected) return { state: 'not-connected', issues };

  const hasRealData = platformStates.some(ps => ps.state === 'real');
  if (hasRealData) return { state: 'real', issues };

  const hasLoading = platformStates.some(ps => ps.state === 'loading');
  if (hasLoading) return { state: 'loading', issues };

  // Return the most relevant non-connected state
  if (issues.length > 0) return { state: issues[0].state, issues };

  return { state: 'empty', issues };
}

// Get user-friendly display value for stats
function getStatDisplayValue(
  state: AnalyticsDisplayState,
  realValue: string
): { value: string; subtext?: string } {
  switch (state) {
    case 'real':
      return { value: realValue };
    case 'loading':
      return { value: '...' };
    case 'not-connected':
      return { value: 'Not connected', subtext: 'Connect accounts to see data' };
    case 'needs-permission':
      return { value: 'Needs permission', subtext: 'Reconnect to grant access' };
    case 'not-supported-yet':
      return { value: 'Not available', subtext: 'API access limited' };
    case 'expired':
      return { value: 'Expired', subtext: 'Reconnect account' };
    case 'quota_limited':
      return { value: 'Quota limited', subtext: 'Using cached data' };
    case 'empty':
      return { value: '0', subtext: 'Publish content to see stats' };
    case 'partial':
      return { value: realValue, subtext: 'Some data unavailable' };
    default:
      return { value: '--' };
  }
}

// Get message explaining a platform's status issue
function getPlatformStatusMessage(platform: Platform, state: AnalyticsDisplayState): string {
  const platformName = platform === 'facebook_reels' ? 'Facebook Reels' : 
                       platform.charAt(0).toUpperCase() + platform.slice(1);
  
  switch (state) {
    case 'needs-permission':
      return `${platformName} needs additional permissions. Reconnect your account.`;
    case 'not-supported-yet':
      return `${platformName} analytics not yet available for unaudited apps.`;
    case 'expired':
      return `${platformName} connection expired. Please reconnect.`;
    case 'quota_limited':
      return `${platformName} API quota reached. Using cached data.`;
    default:
      return '';
  }
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { 
    stats, 
    contents, 
    trends, 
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

  // Active Queue interaction state. Two distinct slots so the detail modal
  // and the delete confirmation modal can never be open at the same time
  // and don't fight for the same backdrop.
  const [selectedQueueItem, setSelectedQueueItem] = useState<ScheduledUpload | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<ScheduledUpload | null>(null);

  // ─── Real metrics: platform-filtered overview + trends ──────────────
  const filteredOverview = React.useMemo(() => {
    if (!unifiedAnalytics) return null;
    const overview = unifiedAnalytics.overview;
    const platforms = unifiedAnalytics.platforms;
    // If all active, return the aggregate overview
    const allPlatforms: Platform[] = ['youtube', 'tiktok', 'instagram', 'facebook_reels'];
    const isAll = allPlatforms.every(p => activePlatforms.includes(p)) || activePlatforms.length === 0;
    if (isAll) return overview;

    // Otherwise sum only the selected platform snapshots
    let totalViews = 0, totalLikes = 0, totalSubscribers = 0, totalComments = 0;
    let contentCount = 0;
    for (const p of activePlatforms) {
      const snap = platforms[p];
      if (snap) {
        totalViews += snap.totalViews ?? 0;
        totalLikes += snap.totalLikes ?? 0;
        totalSubscribers += snap.totalSubscribers ?? 0;
        totalComments += snap.totalComments ?? 0;
      }
    }
    // Also count content from the filtered platforms
    const filteredContent = unifiedAnalytics.content.filter(c => activePlatforms.includes(c.platform));
    contentCount = filteredContent.length;
    const engagementRate = totalViews > 0 ? ((totalLikes + totalComments) / totalViews) * 100 : 0;

    return { ...overview, totalViews, totalLikes, totalSubscribers, engagementRate, contentCount };
  }, [unifiedAnalytics, activePlatforms]);

  const hasRealData = !!unifiedAnalytics && (
    (unifiedAnalytics.overview.totalViews > 0) ||
    (unifiedAnalytics.content.length > 0)
  );

  // Compute real trends from content postedAt dates (current 7d vs previous 7d)
  const viewsTrend = React.useMemo(() => {
    if (!unifiedAnalytics?.content || unifiedAnalytics.content.length === 0) return null;
    const content = unifiedAnalytics.content.filter(c => activePlatforms.includes(c.platform));
    const now = Date.now();
    const sevenDays = 7 * 24 * 60 * 60 * 1000;
    const current = content.filter(c => (now - new Date(c.postedAt).getTime()) < sevenDays);
    const prev = content.filter(c => {
      const age = now - new Date(c.postedAt).getTime();
      return age >= sevenDays && age < sevenDays * 2;
    });
    const currentViews = current.reduce((s, c) => s + c.views, 0);
    const prevViews = prev.reduce((s, c) => s + c.views, 0);
    if (prevViews === 0 && currentViews === 0) return null;
    if (prevViews === 0) return { value: 100, isPositive: true };
    const change = ((currentViews - prevViews) / prevViews) * 100;
    return { value: Math.round(Math.abs(change) * 10) / 10, isPositive: change >= 0 };
  }, [unifiedAnalytics, activePlatforms]);

  const likesTrend = React.useMemo(() => {
    if (!unifiedAnalytics?.content || unifiedAnalytics.content.length === 0) return null;
    const content = unifiedAnalytics.content.filter(c => activePlatforms.includes(c.platform));
    const now = Date.now();
    const sevenDays = 7 * 24 * 60 * 60 * 1000;
    const current = content.filter(c => (now - new Date(c.postedAt).getTime()) < sevenDays);
    const prev = content.filter(c => {
      const age = now - new Date(c.postedAt).getTime();
      return age >= sevenDays && age < sevenDays * 2;
    });
    const currentLikes = current.reduce((s, c) => s + c.likes, 0);
    const prevLikes = prev.reduce((s, c) => s + c.likes, 0);
    if (prevLikes === 0 && currentLikes === 0) return null;
    if (prevLikes === 0) return { value: 100, isPositive: true };
    const change = ((currentLikes - prevLikes) / prevLikes) * 100;
    return { value: Math.round(Math.abs(change) * 10) / 10, isPositive: change >= 0 };
  }, [unifiedAnalytics, activePlatforms]);

  // Navigate to the Distribution Queue with filter + focus params so the
  // queue page's existing scroll/highlight flow (PR #21) takes over.
  const navigateToQueueFor = (item: ScheduledUpload) => {
    const params = new URLSearchParams();
    params.set('filter', statusToQueueFilter(item.status));
    if (item.id) params.set('focus', item.id);
    navigate(`/app/queue?${params.toString()}`);
  };

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'real': return 'bg-emerald-200 text-emerald-800 border-neo-border';
      case 'stale': return 'bg-amber-200 text-amber-800 border-neo-border';
      case 'mock': return 'bg-cyan-200 text-cyan-800 border-neo-border';
      case 'quota_limited': return 'bg-rose-200 text-rose-800 border-neo-border';
      case 'needs-permission': return 'bg-amber-200 text-amber-800 border-neo-border';
      case 'not-supported-yet': return 'bg-slate-200 text-slate-800 border-neo-border';
      case 'expired': return 'bg-rose-200 text-rose-800 border-neo-border';
      case 'partial': return 'bg-cyan-200 text-cyan-800 border-neo-border';
      default: return 'bg-neo-bg text-neo-text/50 border-neo-border';
    }
  };

  // Get combined analytics display state for the active platforms
  const combinedDisplayState = React.useMemo(() => 
    getCombinedDisplayState(activePlatforms, unifiedAnalytics, accounts),
    [activePlatforms, unifiedAnalytics, accounts]
  );

  useEffect(() => {
    fetchUnifiedAnalytics();
    fetchQuotaStatus();
  }, [fetchUnifiedAnalytics, fetchQuotaStatus]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await refreshUnifiedAnalytics();
    setIsRefreshing(false);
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

  const getChartData = () => {
    if (unifiedAnalytics && unifiedAnalytics.content.length > 0) {
      const filteredContent = unifiedAnalytics.content.filter(c => activePlatforms.includes(c.platform));
      const days = Array.from({ length: 7 }).map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        return d.toISOString().split('T')[0];
      });

      return days.map(day => {
        const entry = filteredContent.filter(v => v.postedAt.startsWith(day));
        const views = entry.reduce((acc, curr) => acc + curr.views, 0);
        return {
          name: new Date(day).toLocaleDateString([], { weekday: 'short' }),
          views
        };
      });
    }

    return Array.from({ length: 7 }).map((_, i) => ({ name: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i], views: 0 }));
  };

  const currentChartData = getChartData();
  const topContent = [...(unifiedAnalytics?.content || [])]
    .filter(c => activePlatforms.includes(c.platform))
    .sort((a, b) => b.views - a.views).slice(0, 3);
  const latestTrend = trends[0];
  const processingCount = contents.filter(c => c.status === 'processing').length;

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-4">
          <SectionHeader 
            title="Overview Dashboard" 
            description="Your content performance at a glance."
          />
          <div className="flex flex-wrap items-center gap-3">
             <QuotaMonitor />
             {unifiedAnalytics && (
                <div className={cn(
                  "flex items-center gap-2 px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-wider border-2 border-neo-border",
                  isRefreshing ? "bg-cyan-200 text-cyan-800" : 
                  (Date.now() - new Date(unifiedAnalytics.lastRefresh).getTime() < 60000) ? "bg-emerald-200 text-emerald-800" : 
                  "bg-amber-200 text-amber-800"
                )}
                style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                >
                  {isRefreshing ? <RefreshCw size={10} className="animate-spin" /> : <Clock size={10} />}
                  {(Date.now() - new Date(unifiedAnalytics.lastRefresh).getTime() < 60000) ? "Live Sync Active" : "Cache Active"}
                </div>
             )}
             {!isBackendOnline && (
               <div 
                 className="px-2.5 py-1 bg-rose-200 text-rose-800 border-2 border-neo-border rounded-md text-[9px] font-black uppercase tracking-wider"
                 style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
               >
                 Offline Mode
               </div>
             )}
          </div>
          {Object.values(unifiedAnalytics?.platforms || {}).some((s: any) => s?.dataStatus === 'quota_limited') && (
            <div 
              className="flex items-center gap-2 px-3 py-2 bg-rose-200 border-2 border-neo-border rounded-lg text-rose-800 text-[10px] w-fit"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              <Zap size={12} className="fill-current" />
              <span className="font-black uppercase tracking-wider">YouTube quota limit reached</span>
              <span className="opacity-50">|</span>
              <span className="font-bold">Displaying cached analytics</span>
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
                 Sync: {new Date(lastRefresh).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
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
            disabled={isRefreshing}
            className="p-3 bg-neo-surface hover:bg-brand-lime/30 rounded-lg border-2 border-neo-border text-neo-text transition-all disabled:opacity-50"
            style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          >
            <RefreshCw size={18} className={cn((isRefreshing || storeLoading) && "animate-spin")} />
          </button>
          <div 
            className="px-5 py-3 bg-neo-surface border-3 border-neo-border rounded-lg flex items-center gap-4"
            style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
          >
            <div 
              className="p-2 bg-brand-purple/20 rounded-lg border-2 border-neo-border text-brand-purple"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
               <Clock size={18} className={cn(processingCount > 0 && "animate-spin")} />
            </div>
            <div>
               <p className="text-[10px] font-black text-neo-text/50 uppercase tracking-widest">Next Post In</p>
               <p className="text-sm font-black text-neo-text font-mono">{nextPostTimer}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Loading Overlay */}
      {storeLoading && !unifiedAnalytics && (
        <div className="fixed inset-0 bg-neo-bg/80 z-[100] flex items-center justify-center">
          <div 
            className="flex flex-col items-center gap-4 bg-neo-surface p-8 rounded-lg border-3 border-neo-border"
            style={{ boxShadow: '6px 6px 0px 0px #1a1a1a' }}
          >
             <div className="w-12 h-12 border-4 border-brand-cyan/30 border-t-brand-cyan rounded-full animate-spin" />
             <p className="text-neo-text font-black text-sm tracking-widest uppercase">Syncing Dashboard...</p>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          label="Total Views"
          value={
            combinedDisplayState.state === 'real' || combinedDisplayState.state === 'partial'
              ? formatNumber(filteredOverview?.totalViews ?? 0)
              : getStatDisplayValue(combinedDisplayState.state, formatNumber(filteredOverview?.totalViews ?? 0)).value
          }
          icon={Eye}
          trend={combinedDisplayState.state === 'real' ? viewsTrend ?? undefined : undefined}
        />
        <StatCard
          label="Total Likes"
          value={
            combinedDisplayState.state === 'real' || combinedDisplayState.state === 'partial'
              ? formatNumber(filteredOverview?.totalLikes ?? 0)
              : getStatDisplayValue(combinedDisplayState.state, formatNumber(filteredOverview?.totalLikes ?? 0)).value
          }
          icon={Heart}
          trend={combinedDisplayState.state === 'real' ? likesTrend ?? undefined : undefined}
        />
        <StatCard
          label="Followers"
          value={
            combinedDisplayState.state === 'real' || combinedDisplayState.state === 'partial'
              ? formatNumber(filteredOverview?.totalSubscribers ?? 0)
              : getStatDisplayValue(combinedDisplayState.state, formatNumber(filteredOverview?.totalSubscribers ?? 0)).value
          }
          icon={Users}
        />
        <StatCard
          label="Avg Engagement"
          value={
            combinedDisplayState.state === 'real' || combinedDisplayState.state === 'partial'
              ? `${(filteredOverview?.engagementRate ?? 0).toFixed(1)}%`
              : getStatDisplayValue(combinedDisplayState.state, `${(filteredOverview?.engagementRate ?? 0).toFixed(1)}%`).value
          }
          icon={Percent}
        />
      </div>

      {/* Per-platform status indicators when there are issues */}
      {combinedDisplayState.issues.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {combinedDisplayState.issues.map(({ platform, state }) => (
            <div 
              key={platform}
              className={cn(
                "flex items-center gap-2 px-3 py-2 border-2 border-neo-border rounded-lg text-[10px] w-fit",
                state === 'quota_limited' && "bg-rose-200 text-rose-800",
                state === 'needs-permission' && "bg-amber-200 text-amber-800",
                state === 'not-supported-yet' && "bg-slate-200 text-slate-700",
                state === 'expired' && "bg-rose-200 text-rose-800"
              )}
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              {platform === 'youtube' && <Youtube size={12} />}
              {platform === 'tiktok' && <Music size={12} />}
              {platform === 'instagram' && <Instagram size={12} />}
              <span className="font-bold">{getPlatformStatusMessage(platform, state)}</span>
              {(state === 'needs-permission' || state === 'expired') && (
                <Link 
                  to="/app/settings" 
                  className="font-black underline hover:no-underline"
                >
                  Reconnect
                </Link>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Empty state with actionable guidance */}
      {combinedDisplayState.state === 'not-connected' && !storeLoading && (
        <div className="text-center py-4">
          <p className="text-[10px] font-bold text-neo-text/40 uppercase tracking-widest mb-2">
            No platforms connected
          </p>
          <Link 
            to="/app/settings" 
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-cyan/20 text-neo-text text-xs font-black uppercase tracking-wider rounded-lg border-2 border-neo-border hover:bg-brand-cyan/30 transition-all"
            style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
          >
            Connect Accounts
            <ArrowRight size={12} />
          </Link>
        </div>
      )}
      {combinedDisplayState.state === 'empty' && !storeLoading && (
        <div className="text-center py-2">
          <p className="text-[10px] font-bold text-neo-text/40 uppercase tracking-widest">
            Accounts connected - publish content and sync to see performance data
          </p>
        </div>
      )}

      {/* Top Performing Content */}
      {topContent.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {topContent.map((item, idx) => (
            <GlassCard key={item.id} className="p-4 group overflow-hidden relative">
              <div className="absolute top-3 right-3">
                <span 
                  className="text-[8px] font-black text-neo-text uppercase tracking-widest bg-brand-yellow px-2 py-1 rounded border-2 border-neo-border"
                  style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                >
                  Rank #{idx + 1}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 border-2 border-neo-border">
                   {item.thumbnailUrl ? (
                     <img src={item.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                   ) : (
                     <div className="w-full h-full bg-neo-bg flex items-center justify-center">
                       <Play size={16} className="text-neo-text/30" />
                     </div>
                   )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {item.platform === 'youtube' && <Youtube size={12} className="text-rose-500" />}
                    {item.platform === 'tiktok' && <Music size={12} className="text-cyan-600" />}
                    {item.platform === 'instagram' && <Instagram size={12} className="text-purple-600" />}
                    <h4 className="text-sm font-black text-neo-text truncate">{item.title}</h4>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      <Eye size={10} className="text-neo-text/50" />
                      <span className="text-xs font-bold text-neo-text">{formatNumber(item.views)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Heart size={10} className="text-neo-text/50" />
                      <span className="text-xs font-bold text-neo-text">{formatNumber(item.likes)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      ) : unifiedAnalytics && combinedDisplayState.state !== 'not-connected' && !storeLoading && (
        <GlassCard className="p-8 text-center">
          <Video className="mx-auto text-neo-text/20 mb-4" size={32} />
          <h4 className="text-sm font-black text-neo-text mb-2">No content data yet</h4>
          <p className="text-xs text-neo-text/50 font-medium">
            {combinedDisplayState.state === 'needs-permission' || combinedDisplayState.state === 'not-supported-yet'
              ? 'Some platforms have limited API access. Connect supported platforms to see content performance.'
              : `Publish content to ${activePlatforms.length > 0 ? activePlatforms.join(', ') : 'your connected platforms'} and sync to see your top performers.`
            }
          </p>
        </GlassCard>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Content & Charts */}
        <div className="lg:col-span-8 space-y-10">
          <GlassCard className="h-[400px] flex flex-col p-8">
            <div className="flex items-center justify-between mb-10">
              <div>
                <h3 className="text-xl font-black text-neo-text">Performance Statistics</h3>
                <p className="text-xs text-neo-text/50 font-bold">Views over the last 7 days</p>
              </div>
              <div className="flex gap-2">
                 <Badge variant="info">Views</Badge>
              </div>
            </div>
            <div className="flex-1 w-full">
              {currentChartData.every(d => d.views === 0) ? (
                <div className="h-full flex flex-col items-center justify-center border-3 border-dashed border-neo-border rounded-lg gap-3">
                  <Activity size={32} className="text-neo-text/20" />
                  <p className="text-neo-text/50 text-sm font-bold">No view data yet</p>
                  <p className="text-neo-text/30 text-xs font-medium text-center max-w-xs">
                    {combinedDisplayState.state === 'not-connected' 
                      ? 'Connect accounts and sync to see views'
                      : combinedDisplayState.state === 'needs-permission' || combinedDisplayState.state === 'not-supported-yet'
                      ? 'Some platforms have limited API access. Connect supported platforms to see performance.'
                      : 'Publish content to see performance here.'
                    }
                  </p>
                  {combinedDisplayState.state === 'not-connected' && (
                    <Link 
                      to="/app/settings" 
                      className="mt-2 px-3 py-1.5 bg-brand-cyan/20 text-neo-text text-xs font-black uppercase tracking-wider rounded-lg border-2 border-neo-border hover:bg-brand-cyan/30 transition-all"
                      style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                    >
                      Connect Accounts
                    </Link>
                  )}
                </div>
              ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={currentChartData}>
                  <defs>
                    <linearGradient id="colorViews" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.05}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(26,26,26,0.1)" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#1a1a1a', fontSize: 10, fontWeight: 700}} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{fill: '#1a1a1a', fontSize: 10, fontWeight: 700}} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#ffffff', border: '3px solid #1a1a1a', borderRadius: '8px', boxShadow: '4px 4px 0px 0px #1a1a1a' }}
                    itemStyle={{ color: '#1a1a1a', fontWeight: 700 }}
                  />
                  <Area type="monotone" dataKey="views" stroke="#06b6d4" strokeWidth={3} fillOpacity={1} fill="url(#colorViews)" />
                </AreaChart>
              </ResponsiveContainer>
              )}
            </div>
          </GlassCard>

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
              {scheduledQueue.filter(c => ['queued', 'uploading', 'failed'].includes(c.status)).length === 0 ? (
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
              <span className="text-[10px] text-neo-text/40 lowercase font-normal">Last 24h</span>
            </h3>
            <div className="space-y-4">
              {uploadLogs.length === 0 ? (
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
              className="w-full mt-6 py-2 border-2 border-neo-border rounded-lg text-[10px] font-black text-neo-text/60 hover:text-neo-text hover:bg-brand-lime/20 transition-all"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              Full Logs
            </button>
          </GlassCard>

          <div className="space-y-6">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-brand-orange" fill="currentColor" />
              <h3 className="text-xs font-black text-neo-text uppercase tracking-widest">AI Trend</h3>
            </div>
            
            {latestTrend ? (
               <div 
                 className="p-6 rounded-lg bg-neo-surface border-3 border-neo-border relative overflow-hidden group"
                 style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
               >
                 <div className="absolute top-3 right-3">
                   <span 
                     className="bg-brand-orange text-neo-text text-[8px] font-black px-2 py-1 rounded border-2 border-neo-border"
                     style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                   >
                     {latestTrend.trendScore}/10
                   </span>
                 </div>
                 <h5 className="text-brand-purple text-[10px] font-black mb-2 uppercase tracking-widest">Niche: {latestTrend.keyword}</h5>
                 <p className="text-sm font-bold text-neo-text mb-4 leading-relaxed line-clamp-2">
                   {latestTrend.title}
                 </p>
                 <div className="flex items-center justify-between text-[10px] text-neo-text/50 border-t-2 border-neo-border pt-3 mt-4">
                   <span className="font-black">Viral Chance: {parseInt(latestTrend.trendScore as any) * 10}%</span>
                   <button className="text-brand-purple font-black uppercase hover:text-neo-text transition-colors">View Idea</button>
                 </div>
               </div>
            ) : null}

            <div 
              className="p-6 rounded-lg bg-neo-surface border-3 border-neo-border group cursor-pointer hover:bg-brand-lime/10 transition-all"
              onClick={() => navigate('/app/health')}
              style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
            >
              <h5 className="text-brand-purple text-[10px] font-black mb-2 uppercase tracking-widest">System Health</h5>
              <div className="flex items-center justify-between mt-4">
                <span className="text-xs text-neo-text/70 font-bold">Scheduler</span>
                <span className="text-[10px] text-emerald-700 font-black">ACTIVE</span>
              </div>
              <div className="flex items-center justify-between mt-2">
                <span className="text-xs text-neo-text/70 font-bold">Auto-Retry</span>
                <span className="text-[10px] text-emerald-700 font-black">ON</span>
              </div>
            </div>
          </div>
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
