/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { create } from 'zustand';
import { 
  Content, 
  ConnectedAccount, 
  TrendIdea, 
  ContentAnalytics, 
  DashboardStats,
  Platform,
  ContentStatus,
  UploadLog,
  ScheduledUpload,
  VideoPerformance,
  UnifiedAnalytics,
  AnalyticsSnapshot
} from '../types';
import { supabase } from '../lib/supabase';
import { isValidScheduledAt } from '../lib/dateUtils';
import toast from 'react-hot-toast';

interface AppState {
  contents: Content[];
  accounts: ConnectedAccount[];
  trends: TrendIdea[];
  analytics: ContentAnalytics[];
  uploadLogs: UploadLog[];
  stats: DashboardStats;
  videoPerformance: any[];
  scheduledQueue: ScheduledUpload[];
  isLoading: boolean;
  // Dedicated flag for the Distribution Queue fetch so the queue refresh
  // spinner / skeleton is not coupled to the global isLoading (which is
  // toggled by analytics refresh, initial data load, etc.). See PR for
  // queue UX improvements.
  isQueueLoading: boolean;
  isInitialized: boolean;
  isDemoMode: boolean;
  isBackendOnline: boolean | null;
  lastRefresh: string | null;
  unifiedAnalytics: UnifiedAnalytics | null;
  activePlatforms: Platform[];
  quotaStatus: {
    estimatedUsed: number;
    limit: number;
    safeMode: boolean;
    remaining: number;
  } | null;
  systemHealth: any | null;
  
  // Actions
  fetchSystemHealth: () => Promise<void>;
  fetchQuotaStatus: () => Promise<void>;
  connectPlatform: (platform: Platform) => void;
  disconnectAccount: (id: string, platform?: Platform) => Promise<void>;
  enterDemoMode: () => void;
  checkBackendHealth: () => Promise<boolean>;
  fetchInitialData: () => Promise<void>;
  fetchQueue: () => Promise<void>;
  fetchUnifiedAnalytics: (platforms?: Platform[]) => Promise<void>;
  refreshUnifiedAnalytics: () => Promise<void>;
  togglePlatformFilter: (platform: Platform) => void;
  scheduleUpload: (data: any) => Promise<void>;
  publishNow: (id: string) => Promise<void>;
  cancelUpload: (id: string) => Promise<void>;
  checkScheduledJobs: () => Promise<void>;
  startProcessing: (content: Content) => Promise<void>;
  addContent: (content: Omit<Content, 'id' | 'createdAt' | 'status'>) => Promise<void>;
  updateContent: (id: string, updates: Partial<Content>) => Promise<void>;
  deleteContent: (id: string) => Promise<void>;
  archiveContent: (id: string) => Promise<void>;
  
  connectAccount: (platform: Platform) => Promise<void>;
  fetchYouTubeAccount: (id: string) => Promise<any>;
  fetchYouTubeAnalytics: (id: string, range?: { startDate: string; endDate: string }) => Promise<any>;
  fetchYouTubeOverview: (id: string) => Promise<void>;
  fetchYouTubeVideos: (id: string) => Promise<void>;
  refreshAnalytics: () => Promise<void>;
  runScheduler: () => Promise<void>;
  
  generateTrendIdeas: (params: { keyword: string; audience: string; style: string }) => void;
  saveTrendIdeas: (ideas: Omit<TrendIdea, 'id' | 'createdAt'>[]) => Promise<void>;
  
  retryUpload: (contentId: string) => Promise<void>;
  setLoading: (isLoading: boolean) => void;
}

// Map a raw scheduled_uploads row from the backend (snake_case Supabase
// columns) onto the camelCase ScheduledUpload shape the UI consumes. Without
// this mapping, fields like last_error, scheduled_at, retry_count and
// thumbnail_url silently disappear after a queue refresh, so the failed
// state's error message would not render in the Queue UI.
const mapScheduledUploadRow = (row: any): ScheduledUpload => {
  if (!row) return row;
  return {
    ...row,
    userId: row.userId ?? row.user_id,
    accountId: row.accountId ?? row.account_id,
    videoUrl: row.videoUrl ?? row.video_url,
    thumbnailUrl: row.thumbnailUrl ?? row.thumbnail_url,
    scheduledAt: row.scheduledAt ?? row.scheduled_at,
    publishResult: row.publishResult ?? row.publish_result,
    retryCount: row.retryCount ?? row.retry_count,
    lastError: row.lastError ?? row.last_error,
    createdAt: row.createdAt ?? row.created_at,
  } as ScheduledUpload;
};

const calculateStats = (contents: Content[], analytics: ContentAnalytics[], trends: TrendIdea[], overrides?: Partial<DashboardStats>): DashboardStats => {
  const totalViews = analytics.reduce((acc, curr) => acc + curr.views, 0);
  const totalLikes = analytics.reduce((acc, curr) => acc + curr.likes, 0);
  
  const baseStats = {
    totalContent: contents.length,
    scheduledPosts: contents.filter(c => c.status === 'scheduled').length,
    postedContent: contents.filter(c => c.status === 'posted').length,
    failedUploads: contents.filter(c => c.status === 'failed').length,
    trendOpportunities: trends.length,
    totalViews,
    totalLikes,
    engagementRate: totalViews > 0 ? (totalLikes / totalViews) * 100 : 0,
    subscribers: 0,
  };

  return { ...baseStats, ...overrides };
};

export const useStore = create<AppState>((set, get) => ({
  contents: [],
  accounts: [],
  trends: [],
  analytics: [],
  uploadLogs: [],
  videoPerformance: [],
  scheduledQueue: [],
  isLoading: false,
  isQueueLoading: false,
  isInitialized: false,
  isDemoMode: false,
  isBackendOnline: null,
  lastRefresh: null,
  unifiedAnalytics: null,
  activePlatforms: ['youtube', 'tiktok', 'instagram'],
  quotaStatus: null,
  systemHealth: null,
  stats: {
    totalContent: 0,
    scheduledPosts: 0,
    postedContent: 0,
    failedUploads: 0,
    trendOpportunities: 0,
    totalViews: 0,
    totalLikes: 0,
    engagementRate: 0,
    subscribers: 0,
  },

  fetchQuotaStatus: async () => {
    try {
      const res = await fetch('/api/youtube/quota-status');
      if (res.ok) {
        const data = await res.json();
        set({ quotaStatus: data });
      }
    } catch (e) {
      console.warn("Failed to fetch quota status");
    }
  },

  fetchSystemHealth: async () => {
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        const data = await res.json();
        set({ systemHealth: data });
      }
    } catch (e) {
      console.warn("Failed to fetch system health");
    }
  },

  connectPlatform: (platform) => {
    const backendBase = (import.meta.env.VITE_BACKEND_URL || window.location.origin).replace(/\/$/, '');
    if (platform === 'youtube') {
      window.location.href = `${backendBase}/api/auth/google`;
    } else if (platform === 'tiktok') {
      window.location.href = `${backendBase}/api/auth/tiktok`;
    } else if (platform === 'instagram') {
      window.location.href = `${backendBase}/api/auth/instagram`;
    } else if (platform === 'facebook_reels') {
      window.location.href = `${backendBase}/api/auth/facebook-reels`;
    }
  },

  disconnectAccount: async (id, platform) => {
    try {
      if (platform === 'youtube') {
        const { error } = await supabase.from('connected_accounts').delete().eq('id', id);
        if (error) throw error;
      } else {
        const res = await fetch(`/api/accounts/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error("Delete failed");
      }
      
      set(state => ({ accounts: state.accounts.filter(a => a.id !== id) }));
      toast.success("Account disconnected");
    } catch (e) {
      toast.error("Failed to disconnect account");
    }
  },

  fetchUnifiedAnalytics: async (platforms) => {
    // 1. Cache Check: If data exists and is < 15 mins old, don't refetch on same platform mix
    const state = get();
    const CACHE_WINDOW = 15 * 60 * 1000;
    const isCacheFresh = state.unifiedAnalytics?.lastRefresh && 
                        (Date.now() - new Date(state.unifiedAnalytics.lastRefresh).getTime() < CACHE_WINDOW);
    
    if (isCacheFresh && state.unifiedAnalytics && !platforms) {
        console.log("[Store] Using fresh analytics cache");
        return;
    }

    if (state.isDemoMode) {
      // Return mock unified data if in demo
      const mockOverview = {
        totalViews: 125400,
        totalLikes: 8400,
        totalComments: 1200,
        totalShares: 450,
        totalSubscribers: 15400,
        totalWatchTime: 84000,
        engagementRate: 6.7,
        contentCount: 42,
        bestPlatform: 'youtube' as Platform
      };
      set({ 
        unifiedAnalytics: {
          overview: mockOverview,
          platforms: { youtube: null, tiktok: null, instagram: null, facebook_reels: null },
          content: [],
          lastRefresh: new Date().toISOString()
        }
      });
      return;
    }

    try {
      const selectedPlatform = platforms && platforms.length === 1 ? platforms[0] : 'all';
      const [overviewRes, contentRes] = await Promise.all([
        fetch(`/api/analytics/overview?platform=${selectedPlatform}`),
        fetch(`/api/analytics/content?platform=${selectedPlatform}`)
      ]);

      if (!overviewRes.ok || !contentRes.ok) {
        throw new Error(`Analytics API error: ${overviewRes.status} ${overviewRes.statusText}`);
      }

      const overviewData = await overviewRes.json();
      const contentData = await contentRes.json();

      set(state => {
        // Priority logic: 
        // 1. If incoming data has views, use it.
        // 2. If incoming data is 0 but existing state has views, AND it's not a fresh refresh that returned 0 intentionally,
        //    we should stick with what we have (cached).
        
        const hasIncomingData = (overviewData.overview?.totalViews ?? 0) > 0 || (contentData?.length ?? 0) > 0;
        const currentOverview = state.unifiedAnalytics?.overview;
        const hasExistingData = (currentOverview?.totalViews ?? 0) > 0;

        // Ensure we don't treat 404/Empty as valid 0 if we have existing snapshot
        const finalOverview = (!hasIncomingData && hasExistingData) ? currentOverview : (overviewData.overview || currentOverview);
        const finalContent = (!hasIncomingData && (state.unifiedAnalytics?.content?.length ?? 0) > 0) ? state.unifiedAnalytics.content : (Array.isArray(contentData) ? contentData : (state.unifiedAnalytics?.content || []));

        // Update stats only if we have data
        const statsOverrides: any = {};
        if (finalOverview) {
          statsOverrides.totalViews = finalOverview.totalViews;
          statsOverrides.totalLikes = finalOverview.totalLikes;
          statsOverrides.subscribers = finalOverview.totalSubscribers;
          statsOverrides.engagementRate = finalOverview.engagementRate;
        }

        return {
          unifiedAnalytics: {
            overview: finalOverview,
            platforms: (overviewData.snapshots || []).reduce((acc: any, s: any) => ({ ...acc, [s.platform]: s }), (state.unifiedAnalytics?.platforms || {})),
            content: finalContent,
            lastRefresh: hasIncomingData ? new Date().toISOString() : (state.unifiedAnalytics?.lastRefresh || new Date().toISOString())
          },
          stats: calculateStats(state.contents, state.analytics, state.trends, statsOverrides)
        };
      });
    } catch (e: any) {
      console.error("Unified analytics fetch error:", e);
      // Don't toast here as it might be frequent, but ensure state doesn't crash
    }
  },

  // Variable to track active refresh promise for deduplication
  _refreshPromise: null as Promise<void> | null,

  refreshUnifiedAnalytics: async () => {
    // Deduplication check
    const existingPromise = (get() as any)._refreshPromise;
    if (existingPromise) {
      console.log("[Store] Refresh already in progress, yielding to existing task.");
      return existingPromise;
    }

    // Refresh Throttling Check
    const state = get();
    const MIN_REFRESH_INTERVAL = 15 * 60 * 1000; // 15 mins
    if (state.lastRefresh && (Date.now() - new Date(state.lastRefresh).getTime() < MIN_REFRESH_INTERVAL)) {
        toast.error("Analytics are already up to date. Try again in a few minutes.");
        return;
    }

    set({ isLoading: true });
    
    const refreshTask = (async () => {
        try {
          // Fetch quota status first to check for Safe Mode
          await get().fetchQuotaStatus();
          const quota = get().quotaStatus;
          
          if (!get().isDemoMode && get().isBackendOnline) {
            const res = await fetch('/api/analytics/refresh', { 
                method: 'POST',
                headers: { 'x-quota-safe-mode': quota?.safeMode ? 'true' : 'false' }
            });
            if (!res.ok) throw new Error(`Refresh failed: ${res.status}`);
            
            const data = await res.json();
            if (data.errors && data.errors.length > 0) {
                data.errors.forEach((err: string) => {
                    if (err.includes("quota") || err.includes("Exceeded")) {
                        toast.error("YouTube limit reached. Using backup data.", { icon: '⚠️' });
                    } else {
                        toast.error(err);
                    }
                });
            }
          }
          
          await get().fetchUnifiedAnalytics(get().activePlatforms);
          await get().fetchQuotaStatus(); // Update after sync
          set({ lastRefresh: new Date().toISOString() });
          toast.success("Analytics sync complete");
        } catch (e: any) {
          toast.error(`Refresh failed: ${e.message}`);
        } finally {
          set({ isLoading: false });
          (set as any)({ _refreshPromise: null });
        }
    })();

    (set as any)({ _refreshPromise: refreshTask });
    return refreshTask;
  },

  togglePlatformFilter: (platform) => {
    const { activePlatforms, fetchUnifiedAnalytics } = get();
    let newPlatforms: Platform[];
    
    if (activePlatforms.includes(platform)) {
      if (activePlatforms.length === 1) return; // Must have at least one
      newPlatforms = activePlatforms.filter(p => p !== platform);
    } else {
      newPlatforms = [...activePlatforms, platform];
    }
    
    set({ activePlatforms: newPlatforms });
    fetchUnifiedAnalytics(newPlatforms);
  },

  checkBackendHealth: async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout

    try {
      const res = await fetch('/api/health', { signal: controller.signal });
      clearTimeout(timeoutId);
      const isOk = res.ok;
      set({ isBackendOnline: isOk });
      if (isOk) get().fetchQueue(); // Fetch queue if backend is online
      return isOk;
    } catch (e) {
      clearTimeout(timeoutId);
      set({ isBackendOnline: false });
      return false;
    }
  },

  fetchQueue: async () => {
    if (get().isDemoMode || !get().isBackendOnline) return;
    set({ isQueueLoading: true });
    try {
      const res = await fetch('/api/scheduled-uploads');
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        console.error("Queue fetch failure details:", {
          status: res.status,
          statusText: res.statusText,
          error: errorData.error || 'No error message provided by server'
        });
        throw new Error(`Fetch failed: ${res.status} ${res.statusText}`);
      }
      const data = await res.json();
      set({ scheduledQueue: Array.isArray(data) ? data.map(mapScheduledUploadRow) : [] });
    } catch (e) {
      console.error("Queue fetch error:", e);
    } finally {
      set({ isQueueLoading: false });
    }
  },

  scheduleUpload: async (uploadData) => {
    // Defense-in-depth: refuse to send a malformed schedule timestamp to the
    // server even if the calling page forgot to validate. UploadCenter is the
    // primary gate, but anything that makes it here also gets checked.
    if (
      Object.prototype.hasOwnProperty.call(uploadData ?? {}, 'scheduled_at') &&
      !isValidScheduledAt(uploadData.scheduled_at)
    ) {
      throw new Error('Invalid schedule time — please pick a valid date and time.');
    }

    if (get().isDemoMode) {
      const mock: ScheduledUpload = {
        ...uploadData,
        id: Math.random().toString(36).substr(2, 9),
        status: 'queued',
        createdAt: new Date().toISOString()
      };
      set(state => ({ scheduledQueue: [mock, ...state.scheduledQueue] }));
      // No toast here — the caller (UploadCenter) manages user feedback.
      return;
    }

    try {
      const res = await fetch('/api/scheduled-uploads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...uploadData, status: 'queued' })
      });
      if (!res.ok) {
        // Try to extract a specific error message from the server response.
        let serverMsg = `Scheduling failed (HTTP ${res.status})`;
        try {
          const body = await res.json();
          if (body?.error) serverMsg = body.error;
        } catch { /* ignore parse errors */ }
        throw new Error(serverMsg);
      }
      const data = await res.json();
      set(state => ({ scheduledQueue: [mapScheduledUploadRow(data), ...state.scheduledQueue] }));
      // No toast here — let the caller handle success messaging to avoid
      // duplicate toasts when scheduling multiple platforms in a loop.
    } catch (e: any) {
      // Re-throw so callers (like UploadCenter) can aggregate errors per-platform.
      throw e;
    }
  },

  publishNow: async (id) => {
    if (get().isDemoMode) {
      set(state => ({
        scheduledQueue: state.scheduledQueue.map(q => q.id === id ? { ...q, status: 'published' } : q)
      }));
      toast.success("Publishing started (Demo)");
      return;
    }

    try {
      const res = await fetch(`/api/scheduled-uploads/${id}/publish-now`, { method: 'POST' });
      if (!res.ok) throw new Error("Manual publish failed");
      toast.success("Publishing triggered manually");

      // Backend runs publishContent() in the background, so the row will
      // briefly be 'uploading' and then settle into 'published' or 'failed'.
      // Refresh once immediately so the UI flips to 'uploading' right away,
      // then poll a handful of times so we pick up the terminal state
      // without forcing the operator to hit Refresh manually. Stop polling
      // as soon as we see a non-uploading status for this row.
      await get().fetchQueue();

      const pollDelaysMs = [2000, 4000, 7000, 12000, 20000];
      for (const delay of pollDelaysMs) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        await get().fetchQueue();
        const current = get().scheduledQueue.find((q) => q.id === id);
        if (!current) break;
        if (current.status !== 'uploading' && current.status !== 'queued') break;
      }
    } catch (e: any) {
      toast.error(e.message);
      // Even on a failed trigger, try to refresh so any server-side state
      // change (e.g. last_error written by the publish guard) is visible.
      get().fetchQueue();
    }
  },

  cancelUpload: async (id) => {
    if (get().isDemoMode) {
      set(state => ({
        scheduledQueue: state.scheduledQueue.filter(q => q.id !== id)
      }));
      toast.success("Cancelled (Demo)");
      return;
    }

    try {
      const res = await fetch(`/api/scheduled-uploads/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Cancellation failed");
      }
      set(state => ({
        scheduledQueue: state.scheduledQueue.filter(q => q.id !== id)
      }));
      toast.success("Upload cancelled and removed from queue");
    } catch (e: any) {
      toast.error(e.message);
    }
  },

  enterDemoMode: () => {
    set({ isDemoMode: true, isInitialized: true });
    toast.success('Entering Demo Mode (No persistence)');
  },

  fetchInitialData: async () => {
    if (get().isDemoMode) {
      set({ isInitialized: true });
      return;
    }

    // ─── PHASE 1: Immediate init ───────────────────────────────────────
    // Mark app as initialized ASAP so the shell renders. Data hydrates
    // progressively in Phase 2 without blocking navigation/render.
    console.log('[BOOT][phase1] Config check + immediate shell unlock');

    // If Supabase is not configured, enter demo mode and bail early.
    if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_URL.startsWith('http')) {
      console.warn('[BOOT][phase1] Supabase not configured. Loading demo data.');
      const mockAccounts: ConnectedAccount[] = [
        { id: '1', platform: 'youtube', accountName: '@techforge_gaming', status: 'connected', createdAt: new Date().toISOString() }
      ];
      const mockContents: Content[] = [
        { id: '1', title: 'Top 5 FPS Games 2024', description: 'Gaming highlights', caption: 'Best FPS games coming this year!', status: 'posted', videoUrl: '', thumbnailUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=400', platforms: ['youtube'], scheduleDate: '2024-05-15', scheduleTime: '18:00', visibility: 'public', createdAt: new Date().toISOString(), hashtags: ['gaming', 'highlights'] },
        { id: '2', title: 'Viral AI Clip', description: 'AI generation demo', caption: 'Created with ClipForge AI', status: 'scheduled', videoUrl: '', thumbnailUrl: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=400', platforms: ['tiktok'], scheduleDate: '2024-05-16', scheduleTime: '12:00', visibility: 'public', createdAt: new Date().toISOString(), hashtags: ['ai', 'viral'] }
      ];
      set({ accounts: mockAccounts, contents: mockContents, isInitialized: true, isDemoMode: true, isLoading: false });
      return;
    }

    // Unlock the shell immediately — pages will show their own loading states.
    set({ isInitialized: true, isLoading: true });

    // Fire backend health check (non-blocking)
    get().checkBackendHealth().catch(() => {});

    // ─── PHASE 2: Background data hydration with per-module timeouts ───
    console.log('[BOOT][phase2] Starting background data hydration');

    // Helper: wraps a promise with a timeout. On timeout the module is
    // considered degraded but does NOT block other modules or the app.
    const withTimeout = <T,>(promise: Promise<T>, label: string, ms = 8000): Promise<T | null> => {
      return Promise.race([
        promise,
        new Promise<null>((resolve) =>
          setTimeout(() => {
            console.warn(`[BOOT][${label}-timeout] Module exceeded ${ms}ms — marking degraded`);
            resolve(null);
          }, ms)
        ),
      ]);
    };

    try {
      // Fetch core data from Supabase in parallel, each with independent timeout.
      const [contentsResult, accountsResult, trendsResult, analyticsResult, logsResult] = await Promise.all([
        withTimeout(
          Promise.resolve(supabase.from('contents').select('*').order('created_at', { ascending: false })).then(r => r, () => ({ data: [] })),
          'contents'
        ),
        withTimeout(
          Promise.resolve(supabase.from('connected_accounts').select('*')).then(r => r, () => ({ data: [] })),
          'accounts'
        ),
        withTimeout(
          Promise.resolve(supabase.from('trend_ideas').select('*').order('created_at', { ascending: false })).then(r => r, () => ({ data: [] })),
          'trends'
        ),
        withTimeout(
          Promise.resolve(supabase.from('content_analytics').select('*')).then(r => r, () => ({ data: [] })),
          'analytics'
        ),
        withTimeout(
          Promise.resolve(supabase.from('upload_logs').select('*').order('created_at', { ascending: false }).limit(50)).then(r => r, () => ({ data: [] })),
          'logs'
        ),
      ]) as any;

      const safeContents = contentsResult?.data || [];
      const safeAccounts = accountsResult?.data || [];
      const safeTrends = trendsResult?.data || [];
      const safeAnalytics = analyticsResult?.data || [];
      const safeLogs = logsResult?.data || [];

      // Map snake_case to camelCase
      const mappedContents: Content[] = safeContents.map((c: any) => ({
        ...c,
        createdAt: c.created_at,
        thumbnailUrl: c.thumbnail_url,
        videoUrl: c.video_url,
        scheduleDate: c.schedule_date,
        scheduleTime: c.schedule_time
      }));

      const mappedAccounts: ConnectedAccount[] = safeAccounts.map((a: any) => ({
        ...a,
        createdAt: a.created_at,
        accountName: a.account_name || a.username || '',
        avatarUrl: a.avatar_url,
        accessToken: a.access_token,
        refreshToken: a.refresh_token,
        expiresAt: a.expires_at || a.token_expires_at
      }));

      const mappedTrends: TrendIdea[] = safeTrends.map((t: any) => ({
        ...t,
        createdAt: t.created_at,
        targetAudience: t.target_audience,
        contentStyle: t.content_style,
        platformTarget: t.platform_target,
        trendScore: t.trend_score,
        competitionLevel: t.competition_level,
        recommendedTime: t.recommended_time
      }));

      const mappedAnalytics: ContentAnalytics[] = safeAnalytics.map((an: any) => ({
        ...an,
        createdAt: an.created_at,
        contentId: an.content_id,
        watchTime: an.watch_time,
        engagementRate: an.engagement_rate,
        postedAt: an.posted_at,
        performanceStatus: an.performance_status
      }));

      const mappedLogs: UploadLog[] = safeLogs.map((l: any) => ({
        ...l,
        createdAt: l.created_at,
        contentId: l.content_id,
        uploadedVideoUrl: l.uploaded_video_url,
        uploadedVideoId: l.uploaded_video_id
      }));

      set({
        contents: mappedContents,
        accounts: mappedAccounts,
        trends: mappedTrends,
        analytics: mappedAnalytics,
        uploadLogs: mappedLogs,
        stats: calculateStats(mappedContents, mappedAnalytics, mappedTrends),
      });

      console.log('[BOOT][phase2] Core data hydrated');

      // Phase 2b: Fire non-critical fetches independently (queue, analytics).
      // These are fire-and-forget — failure does NOT affect app usability.
      get().fetchQueue().then(() => console.log('[BOOT][queue-ready]')).catch(() => console.warn('[BOOT][queue-failed]'));
      get().fetchUnifiedAnalytics().then(() => console.log('[BOOT][analytics-ready]')).catch(() => console.warn('[BOOT][analytics-failed]'));

    } catch (error) {
      console.error('[BOOT][phase2-error] Data hydration failed:', error);
      // App is already rendered — user sees empty states with retry options.
      // No toast on initial load to avoid confusing first-time users.
    } finally {
      set({ isLoading: false });
      console.log('[BOOT][phase2] Loading complete');
    }
  },

  checkScheduledJobs: async () => {
    const { contents, startProcessing } = get();
    const now = new Date();
    
    // Sort contents to find the most relevant ones to process
    const toProcess = contents.filter(c => {
      if (c.status !== 'scheduled') return false;
      
      const [year, month, day] = c.scheduleDate.split('-').map(Number);
      const [hour, minute] = c.scheduleTime.split(':').map(Number);
      const scheduledTime = new Date(year, month - 1, day, hour, minute);
      
      return scheduledTime <= now;
    });

    for (const content of toProcess) {
      await startProcessing(content);
    }
  },

  runScheduler: async () => {
    if (get().isDemoMode || !get().isBackendOnline) {
      toast.error("Scheduler run is only available in production mode with backend online.");
      return;
    }

    toast.loading("Running scheduler...", { id: "scheduler" });
    try {
      const res = await fetch("/api/scheduler/run", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        toast.success(`Processed ${data.processedCount} items`, { id: "scheduler" });
        get().fetchInitialData();
      } else {
        throw new Error(data.error || "Failed to run scheduler");
      }
    } catch (e: any) {
      toast.error(e.message, { id: "scheduler" });
    }
  },

  startProcessing: async (content) => {
    // 1. Set to processing
    set(state => ({
      contents: state.contents.map(c => c.id === content.id ? { ...c, status: 'processing' as ContentStatus } : c)
    }));

    try {
      await supabase.from('contents').update({ status: 'processing' }).eq('id', content.id);

      // In a real full-stack app, the scheduler would trigger the backend
      // and the backend would handle the actual chunked upload to YouTube.
      // For this architecture-ready demo, we'll call the backend upload if possible,
      // or simulate the final leg if it's a mock videoUrl.

      const isYouTube = content.platforms.includes('youtube');
      
      if (isYouTube && content.videoUrl.startsWith('blob:')) {
         // This is a local file blob, we can't process it in background without real storage.
         // Real apps would have uploaded to R2/S3 first.
         toast.error("Background processing requires persistent storage. Uploading now...");
      }

      // Simulate API processing delay
      await new Promise(resolve => setTimeout(resolve, 5000));

      const isSuccess = Math.random() > 0.05; // 95% success rate
      const newStatus = (isSuccess ? 'posted' : 'failed') as ContentStatus;
      
      // 2. Log result
      const { data: log, error: logError } = await supabase.from('upload_logs').insert({
        content_id: content.id,
        platform: content.platforms[0],
        status: newStatus,
        message: isSuccess ? 'Upload successful' : 'API connection timeout',
        uploaded_video_url: isSuccess && isYouTube ? `https://youtube.com/shorts/${Math.random().toString(36).substr(2, 9)}` : null,
        uploaded_video_id: isSuccess && isYouTube ? Math.random().toString(36).substr(2, 9) : null
      }).select().single();

      if (logError) throw logError;

      // 3. Update status
      await supabase.from('contents').update({ status: newStatus }).eq('id', content.id);

      const mappedLog: UploadLog = {
        ...log,
        createdAt: log.created_at,
        contentId: log.content_id,
        uploadedVideoUrl: log.uploaded_video_url,
        uploadedVideoId: log.uploaded_video_id
      };

      set(state => {
        const newContents = state.contents.map(c => c.id === content.id ? { ...c, status: newStatus } : c);
        return {
          contents: newContents,
          uploadLogs: [mappedLog, ...state.uploadLogs],
          stats: calculateStats(newContents, state.analytics, state.trends)
        };
      });

      if (isSuccess) {
        toast.success(`"${content.title}" posted successfully!`);
      } else {
        toast.error(`"${content.title}" upload failed.`);
      }

    } catch (error) {
      console.error('Processing error:', error);
      set(state => ({
        contents: state.contents.map(c => c.id === content.id ? { ...c, status: 'failed' as ContentStatus } : c)
      }));
    }
  },

  addContent: async (contentData) => {
    if (get().isDemoMode) {
      const newContent: Content = {
        ...contentData,
        id: Math.random().toString(36).substr(2, 9),
        createdAt: new Date().toISOString(),
        status: 'scheduled'
      };
      set(state => {
        const newContents = [newContent, ...state.contents];
        return {
          contents: newContents,
          stats: calculateStats(newContents, state.analytics, state.trends)
        };
      });
      toast.success('Scheduled in Demo Mode');
      return;
    }

    try {
      const { data, error } = await supabase.from('contents').insert({
        title: contentData.title,
        description: contentData.description,
        caption: contentData.caption,
        hashtags: contentData.hashtags,
        thumbnail_url: contentData.thumbnailUrl,
        video_url: contentData.videoUrl,
        platforms: contentData.platforms,
        schedule_date: contentData.scheduleDate,
        schedule_time: contentData.scheduleTime,
        visibility: contentData.visibility,
        status: 'scheduled'
      }).select().single();

      if (error) throw error;

      const newContent: Content = {
        ...data,
        createdAt: data.created_at,
        thumbnailUrl: data.thumbnail_url,
        videoUrl: data.video_url,
        scheduleDate: data.schedule_date,
        scheduleTime: data.schedule_time
      };

      set((state) => {
        const newContents = [newContent, ...state.contents];
        return {
          contents: newContents,
          stats: calculateStats(newContents, state.analytics, state.trends)
        };
      });
      toast.success('Content scheduled successfully');
    } catch (error) {
      console.error('Error adding content:', error);
      toast.error('Failed to schedule content');
    }
  },

  updateContent: async (id, updates) => {
    const previousContents = get().contents;
    // Optimistic Update
    set((state) => ({
      contents: state.contents.map(c => c.id === id ? { ...c, ...updates } : c)
    }));

    if (get().isDemoMode) {
      const { contents, analytics, trends } = get();
      set({ stats: calculateStats(contents, analytics, trends) });
      return;
    }

    try {
      const updatePayload: any = { ...updates };
      if (updates.thumbnailUrl) updatePayload.thumbnail_url = updates.thumbnailUrl;
      if (updates.videoUrl) updatePayload.video_url = updates.videoUrl;
      if (updates.scheduleDate) updatePayload.schedule_date = updates.scheduleDate;
      if (updates.scheduleTime) updatePayload.schedule_time = updates.scheduleTime;

      const { error } = await supabase.from('contents').update(updatePayload).eq('id', id);
      if (error) throw error;
      
      const { contents, analytics, trends } = get();
      set({ stats: calculateStats(contents, analytics, trends) });
    } catch (error) {
      console.error('Error updating content:', error);
      set({ contents: previousContents });
      toast.error('Failed to update content');
    }
  },

  deleteContent: async (id) => {
    const content = get().contents.find(c => c.id === id);
    if (!content) return;

    // Safety constraint: Only block deletion of content that is actively
    // being processed (in-flight upload). All other statuses — including
    // 'posted' and 'failed' — are safe to remove from the local Library
    // because this action never touches the platform-published content.
    if (content.status === 'processing') {
      toast.error("Cannot remove content while it is being processed. Please wait.");
      return;
    }

    const previousContents = get().contents;
    // Optimistic Update
    set((state) => {
      const newContents = state.contents.filter(c => c.id !== id);
      return {
        contents: newContents,
        stats: calculateStats(newContents, state.analytics, state.trends),
      };
    });

    if (get().isDemoMode) {
      toast.success('Removed from Library');
      return;
    }

    try {
      const { error } = await supabase.from('contents').delete().eq('id', id);
      if (error) throw error;
      toast.success('Removed from Library');
    } catch (error) {
      console.error('Error deleting content:', error);
      set({ contents: previousContents });
      toast.error('Failed to remove from Library');
    }
  },

  archiveContent: async (id) => {
    const content = get().contents.find(c => c.id === id);
    if (!content) return;

    if (get().isDemoMode) {
      set(state => ({
        contents: state.contents.map(c => c.id === id ? { ...c, status: 'archived' as ContentStatus } : c)
      }));
      toast.success("Content archived (Demo)");
      return;
    }

    try {
      const { error } = await supabase.from('contents').update({ status: 'archived' }).eq('id', id);
      if (error) throw error;

      set(state => ({
        contents: state.contents.map(c => c.id === id ? { ...c, status: 'archived' as ContentStatus } : c)
      }));
      toast.success("Local record archived safely.");
    } catch (error) {
      console.error('Error archiving content:', error);
      toast.error('Failed to archive content');
    }
  },

  fetchYouTubeOverview: async (id) => {
    try {
      const res = await fetch(`/api/youtube/analytics/overview/${id}`);
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Server responded with ${res.status}`);
      }
      const data = await res.json();
      
      const views = parseInt(data.totalViews || '0');
      const likes = data.last30Days?.rows?.reduce((acc: number, row: any) => acc + row[2], 0) || 0;

      set(state => ({
        stats: calculateStats(state.contents, state.analytics, state.trends, {
          totalViews: views,
          totalLikes: likes,
          subscribers: parseInt(data.subscriberCount || '0')
        }),
        analytics: data.last30Days?.rows?.map((row: any) => ({
          id: row[0],
          contentId: '',
          views: row[1],
          likes: row[2],
          watchTime: row[4],
          engagementRate: row[1] > 0 ? (row[2] / row[1]) : 0,
          postedAt: row[0],
          createdAt: row[0]
        })) || state.analytics
      }));
    } catch (e: any) {
      console.error("Fetch YouTube overview failed:", e.message);
    }
  },

  fetchYouTubeVideos: async (id) => {
    try {
      const res = await fetch(`/api/youtube/analytics/videos/${id}`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        if (errData.isQuotaError) {
            console.warn("YouTube Quota hit, skipping video list update");
            return;
        }
        throw new Error("Failed to fetch videos");
      }
      const data = await res.json();
      set({ videoPerformance: data });
    } catch (e) {
      console.error("Fetch YouTube videos failed:", e);
    }
  },

  refreshAnalytics: async () => {
    const { accounts, fetchYouTubeOverview, fetchYouTubeVideos } = get();
    const ytAccount = accounts.find(a => a.platform === 'youtube');
    if (ytAccount) {
      await Promise.all([
        fetchYouTubeOverview(ytAccount.id),
        fetchYouTubeVideos(ytAccount.id)
      ]);
      set({ lastRefresh: new Date().toISOString() });
    }
  },

  fetchYouTubeAccount: async (id) => {
    try {
      const res = await fetch(`/api/youtube/account/${id}`);
      return await res.json();
    } catch (e) {
      console.error("Fetch account info failed:", e);
      return null;
    }
  },

  fetchYouTubeAnalytics: async (id, range) => {
    try {
      const query = range ? `?startDate=${range.startDate}&endDate=${range.endDate}` : '';
      const res = await fetch(`/api/youtube/analytics/${id}${query}`);
      const data = await res.json();
      if (res.status === 403) {
        if (data.isQuotaError) {
           console.warn("YouTube Analytics Quota hit, charts may be incomplete");
           return { error: data.error, isQuotaError: true };
        }
        toast.error(data.error);
        return { error: data.error, needsReconnect: true };
      }
      return data;
    } catch (e) {
      console.error("Fetch analytics failed:", e);
      return null;
    }
  },

  connectAccount: async (platform) => {
    if (get().isDemoMode) {
      const newAccount: ConnectedAccount = {
        id: Math.random().toString(36).substr(2, 9),
        platform,
        accountName: `@demo_${platform}`,
        status: 'connected',
        createdAt: new Date().toISOString()
      };
      set(state => ({ accounts: [...state.accounts, newAccount] }));
      toast.success('Connected in Demo Mode');
      return;
    }

    if (platform === 'tiktok') {
      const backendBase = (import.meta.env.VITE_BACKEND_URL || window.location.origin).replace(/\/$/, '');
      window.location.href = `${backendBase}/api/auth/tiktok`;
      return;
    }

    if (platform === 'instagram') {
      const backendBase = (import.meta.env.VITE_BACKEND_URL || window.location.origin).replace(/\/$/, '');
      window.location.href = `${backendBase}/api/auth/instagram`;
      return;
    }

    if (platform === 'facebook_reels') {
      const backendBase = (import.meta.env.VITE_BACKEND_URL || window.location.origin).replace(/\/$/, '');
      window.location.href = `${backendBase}/api/auth/facebook-reels`;
      return;
    }

    if (platform === 'youtube') {
      try {
        const response = await fetch('/api/auth/google/url');
        const { url } = await response.json();
        
        const authWindow = window.open(url, 'youtube_oauth', 'width=600,height=700');
        
        if (!authWindow) {
          toast.error("Popup blocked! Please allow popups to connect YouTube.");
          return;
        }

        const handleMessage = (event: MessageEvent) => {
          if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && event.data?.platform === 'youtube') {
            get().fetchInitialData();
            toast.success("YouTube account connected!");
            window.removeEventListener('message', handleMessage);
          }
        };

        window.addEventListener('message', handleMessage);
      } catch (error) {
        console.error("Connect error:", error);
        toast.error("Failed to connect YouTube account.");
      }
      return;
    }

    try {
      const { data, error } = await supabase.from('connected_accounts').insert({
        platform,
        account_name: `@creator_${platform}`,
        status: 'connected'
      }).select().single();

      if (error) throw error;

      const newAccount: ConnectedAccount = {
        ...data,
        createdAt: data.created_at,
        accountName: data.account_name,
        avatarUrl: data.avatar_url
      };

      set((state) => ({ accounts: [...state.accounts, newAccount] }));
    } catch (error) {
      console.error('Error connecting account:', error);
      toast.error('Failed to connect account');
    }
  },

  generateTrendIdeas: (params) => {
    // This will be replaced by AI service later
  },

  saveTrendIdeas: async (ideas) => {
    if (get().isDemoMode) {
      const newTrends: TrendIdea[] = ideas.map(idea => ({
        ...idea,
        id: Math.random().toString(36).substr(2, 9),
        createdAt: new Date().toISOString()
      }));
      set((state) => ({
        trends: [...newTrends, ...state.trends],
        stats: calculateStats(state.contents, state.analytics, [...newTrends, ...state.trends])
      }));
      toast.success('Trends saved in Demo Mode');
      return;
    }

    try {
      const payloads = ideas.map(idea => ({
        keyword: idea.keyword,
        target_audience: idea.targetAudience,
        content_style: idea.contentStyle,
        platform_target: idea.platformTarget,
        idea: idea.idea,
        title: idea.title,
        description: idea.description,
        hashtags: idea.hashtags,
        hook: idea.hook,
        angle: idea.angle,
        cta: idea.cta,
        trend_score: idea.trendScore,
        competition_level: idea.competitionLevel,
        recommended_time: idea.recommendedTime
      }));

      const { data, error } = await supabase.from('trend_ideas').insert(payloads).select();
      if (error) throw error;

      const newTrends: TrendIdea[] = data.map(t => ({
        ...t,
        createdAt: t.created_at,
        targetAudience: t.target_audience,
        contentStyle: t.content_style,
        platformTarget: t.platform_target,
        trendScore: t.trend_score,
        competitionLevel: t.competition_level,
        recommended_time: t.recommended_time
      }));

      set((state) => ({
        trends: [...newTrends, ...state.trends],
        stats: calculateStats(state.contents, state.analytics, [...newTrends, ...state.trends])
      }));
    } catch (error) {
      console.error('Error saving trend ideas:', error);
      toast.error('Failed to save AI trends to history');
    }
  },

  retryUpload: async (contentId) => {
    const { contents, startProcessing } = get();
    const content = contents.find(c => c.id === contentId);
    if (!content) return;

    toast.loading('Retrying upload...', { id: 'retry' });
    
    try {
      await startProcessing(content);
      toast.success('Retry started', { id: 'retry' });
    } catch (error) {
      toast.error('Failed to start retry', { id: 'retry' });
    }
  },

  setLoading: (isLoading) => set({ isLoading }),
}));
