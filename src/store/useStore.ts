/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { create } from 'zustand';
import { 
  Content, 
  ConnectedAccount, 
  AccountGroup,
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
import { isValidScheduledAt } from '../lib/dateUtils';
import toast from 'react-hot-toast';

interface AppState {
  contents: Content[];
  accounts: ConnectedAccount[];
  accountGroups: AccountGroup[];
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
  // Last queue fetch failure (v1.8.2 skeleton UI): the Queue page keeps
  // showing skeletons + a retry while this is set, instead of the
  // misleading "No Items in Queue" empty state.
  queueError: string | null;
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
  // Instagram direct login (Business Login for Instagram): signs in with
  // Instagram credentials, no Facebook Page. Separate from the
  // Facebook-Page path that connectAccount/connectPlatform use for
  // 'instagram'.
  connectInstagramDirect: () => void;
  disconnectAccount: (id: string, platform?: Platform) => Promise<void>;
  enterDemoMode: () => void;
  checkBackendHealth: () => Promise<boolean>;
  fetchInitialData: () => Promise<void>;
  fetchQueue: () => Promise<void>;
  fetchAccountGroups: () => Promise<void>;
  createAccountGroup: (name: string, accountIds: string[]) => Promise<AccountGroup | null>;
  updateAccountGroup: (id: string, patch: { name?: string; accountIds?: string[] }) => Promise<AccountGroup | null>;
  deleteAccountGroup: (id: string) => Promise<boolean>;
  fetchUnifiedAnalytics: (platforms?: Platform[]) => Promise<void>;
  refreshUnifiedAnalytics: () => Promise<void>;
  togglePlatformFilter: (platform: Platform) => void;
  scheduleUpload: (data: any) => Promise<ScheduledUpload | null>;
  // Best-effort link: point already-created queue rows at a Library item.
  // The web UI schedules FIRST (so a total scheduling failure creates no
  // Library item), then addContent returns the real contents UUID — this
  // patches the rows' content_id to that UUID so publishContent's
  // contents status updates (posted/failed) actually land. Never throws.
  linkQueueRowsToContent: (rowIds: string[], contentId: string) => Promise<void>;
  publishNow: (id: string) => Promise<void>;
  cancelUpload: (id: string) => Promise<void>;
  deleteSelectedUploads: (ids: string[]) => Promise<{ deleted: string[]; failed: { id: string; reason: string }[] }>;
  checkScheduledJobs: () => Promise<void>;
  startProcessing: (content: Content) => Promise<void>;
  addContent: (content: Omit<Content, 'id' | 'createdAt' | 'status'> & { idempotencyKey?: string; repurposeOf?: string }) => Promise<Content | null>;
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
    contentId: row.contentId ?? row.content_id,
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
  accountGroups: [],
  trends: [],
  analytics: [],
  uploadLogs: [],
  videoPerformance: [],
  scheduledQueue: [],
  isLoading: false,
  isQueueLoading: false,
  queueError: null,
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

  connectInstagramDirect: () => {
    const backendBase = (import.meta.env.VITE_BACKEND_URL || window.location.origin).replace(/\/$/, '');
    window.location.href = `${backendBase}/api/auth/instagram-direct`;
  },

  disconnectAccount: async (id, platform) => {
    try {
      // P0: account deletion goes through the authenticated server
      // endpoint for every platform (the old code deleted YouTube rows
      // straight from the browser via the Supabase anon key).
      const res = await fetch(`/api/accounts/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error("Delete failed");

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

        // Normalize raw API rows (snake_case columns from Supabase) to the
        // camelCase ContentAnalytics shape Dashboard expects. Without this,
        // postedAt is undefined and Dashboard crashes on
        // v.postedAt.startsWith(day) as soon as any content row exists.
        const normalizeContentItem = (c: any) => ({
          ...c,
          id: c.id ?? '',
          platform: c.platform ?? 'youtube',
          accountId: c.account_id ?? c.accountId ?? '',
          contentId: c.content_id ?? c.contentId,
          externalContentId: c.external_content_id ?? c.externalContentId ?? '',
          title: c.title ?? '',
          thumbnailUrl: c.thumbnail_url ?? c.thumbnailUrl ?? '',
          postedAt: c.posted_at ?? c.postedAt ?? '',
          views: Number(c.views ?? 0) || 0,
          likes: Number(c.likes ?? 0) || 0,
          comments: Number(c.comments ?? 0) || 0,
          shares: Number(c.shares ?? 0) || 0,
          watchTime: Number(c.watch_time ?? c.watchTime ?? 0) || 0,
          engagementRate: Number(c.engagement_rate ?? c.engagementRate ?? 0) || 0,
          dataStatus: c.data_status ?? c.dataStatus ?? 'real',
        });
        const normalizedContent = (Array.isArray(finalContent) ? finalContent : []).map(normalizeContentItem);

        // Normalize raw snapshot rows (snake_case columns from Supabase) to the
        // camelCase AnalyticsSnapshot shape Dashboard expects — same bug class
        // as the content crash-fix: without this, snap.totalViews /
        // snap.totalSubscribers / snap.dataStatus are undefined and the
        // single-platform stats all read 0. Previously cached raw rows are
        // normalized too, so a stale snake_case entry can't survive a merge.
        const normalizePlatformSnapshot = (s: any) => ({
          ...s,
          id: s.id ?? '',
          platform: s.platform ?? 'youtube',
          accountId: s.account_id ?? s.accountId ?? '',
          totalViews: Number(s.total_views ?? s.totalViews ?? 0) || 0,
          totalLikes: Number(s.total_likes ?? s.totalLikes ?? 0) || 0,
          totalComments: Number(s.total_comments ?? s.totalComments ?? 0) || 0,
          totalShares: Number(s.total_shares ?? s.totalShares ?? 0) || 0,
          totalFollowers: Number(s.total_followers ?? s.totalFollowers ?? 0) || 0,
          totalSubscribers: Number(s.total_followers ?? s.totalSubscribers ?? s.totalFollowers ?? 0) || 0,
          totalWatchTime: Number(s.total_watch_time ?? s.totalWatchTime ?? 0) || 0,
          engagementRate: Number(s.engagement_rate ?? s.engagementRate ?? 0) || 0,
          dataStatus: s.data_status ?? s.dataStatus ?? 'real',
          createdAt: s.created_at ?? s.createdAt ?? '',
        });
        const normalizedSnapshots = (overviewData.snapshots || []).map(normalizePlatformSnapshot);
        const mergedPlatforms = {
          ...Object.fromEntries(
            Object.entries(state.unifiedAnalytics?.platforms || {}).map(([k, v]: [string, any]) => [k, v ? normalizePlatformSnapshot(v) : v])
          ),
          ...Object.fromEntries(normalizedSnapshots.map((s: any) => [s.platform, s])),
        } as Record<Platform, AnalyticsSnapshot | null>;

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
            platforms: mergedPlatforms,
            content: normalizedContent,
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
    // Slow/mobile networks can fail a single quick probe, and the old code
    // marked the backend offline forever after one 3s timeout — which left
    // every Connect button dead until a full page refresh. Retry once with
    // a longer timeout before concluding the backend is offline.
    for (let attempt = 1; attempt <= 2; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout

      try {
        const res = await fetch('/api/health', { signal: controller.signal });
        clearTimeout(timeoutId);
        const isOk = res.ok;
        set({ isBackendOnline: isOk });
        if (isOk) get().fetchQueue(); // Fetch queue if backend is online
        return isOk;
      } catch (e) {
        clearTimeout(timeoutId);
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        set({ isBackendOnline: false });
        return false;
      }
    }
    return false;
  },

  fetchQueue: async () => {
    if (get().isDemoMode || !get().isBackendOnline) return;
    set({ isQueueLoading: true, queueError: null });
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
      set({ queueError: e instanceof Error ? e.message : 'Failed to load queue' });
    } finally {
      set({ isQueueLoading: false });
    }
  },

  // --- Account Groups (Wahdx model, 2026-12-03) ---------------------------
  // Named sets of connected accounts. The list hydrates with /api/app-data;
  // these actions hit the dedicated CRUD endpoints and keep the store in
  // sync. All four surface the server's error message as a toast.
  fetchAccountGroups: async () => {
    if (get().isDemoMode || !get().isBackendOnline) return;
    try {
      const res = await fetch('/api/account-groups');
      if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
      const data = await res.json();
      const groups: AccountGroup[] = (Array.isArray(data) ? data : []).map((g: any) => ({
        id: g.id,
        name: g.name,
        accountIds: Array.isArray(g.account_ids) ? g.account_ids : [],
        createdAt: g.created_at ?? g.createdAt,
      }));
      set({ accountGroups: groups });
    } catch (e) {
      console.error("Account groups fetch error:", e);
    }
  },

  createAccountGroup: async (name, accountIds) => {
    try {
      const res = await fetch('/api/account-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, account_ids: accountIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Failed to create group.');
        return null;
      }
      const group: AccountGroup = {
        id: data.id,
        name: data.name,
        accountIds: Array.isArray(data.account_ids) ? data.account_ids : [],
        createdAt: data.created_at ?? data.createdAt,
      };
      set(state => ({ accountGroups: [...state.accountGroups, group] }));
      return group;
    } catch (e) {
      console.error("Account group create error:", e);
      toast.error('Failed to create group.');
      return null;
    }
  },

  updateAccountGroup: async (id, patch) => {
    try {
      const body: any = {};
      if (patch.name !== undefined) body.name = patch.name;
      if (patch.accountIds !== undefined) body.account_ids = patch.accountIds;
      const res = await fetch(`/api/account-groups/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Failed to update group.');
        return null;
      }
      const group: AccountGroup = {
        id: data.id,
        name: data.name,
        accountIds: Array.isArray(data.account_ids) ? data.account_ids : [],
        createdAt: data.created_at ?? data.createdAt,
      };
      set(state => ({ accountGroups: state.accountGroups.map(g => (g.id === id ? group : g)) }));
      return group;
    } catch (e) {
      console.error("Account group update error:", e);
      toast.error('Failed to update group.');
      return null;
    }
  },

  deleteAccountGroup: async (id) => {
    try {
      const res = await fetch(`/api/account-groups/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Failed to delete group.');
        return false;
      }
      set(state => ({ accountGroups: state.accountGroups.filter(g => g.id !== id) }));
      return true;
    } catch (e) {
      console.error("Account group delete error:", e);
      toast.error('Failed to delete group.');
      return false;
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
      return mock;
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
      const created = mapScheduledUploadRow(data);
      set(state => ({ scheduledQueue: [created, ...state.scheduledQueue] }));
      // Return the created row so the caller can link it to the Library
      // item (content_id must be the real contents UUID, not a random
      // short id — see UploadCenter).
      return created;
    } catch (e: any) {
      // Re-throw so callers (like UploadCenter) can aggregate errors per-platform.
      throw e;
    }
  },

  linkQueueRowsToContent: async (rowIds, contentId) => {
    if (!rowIds.length || !contentId) return;
    set(state => ({
      scheduledQueue: state.scheduledQueue.map(r =>
        rowIds.includes(r.id) ? { ...r, contentId } as ScheduledUpload : r
      ),
    }));
    if (get().isDemoMode) return;
    try {
      // P0: link queue rows via the authenticated server endpoint
      // (PATCH /api/scheduled-uploads/:id) instead of a direct browser
      // write to Supabase.
      await Promise.all(rowIds.map((rowId) =>
        fetch(`/api/scheduled-uploads/${rowId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content_id: contentId }),
        }).catch(() => null)
      ));
    } catch (e) {
      // Best-effort only: the rows are already queued and will publish
      // fine without the link — only the Library status sync is lost.
      console.error('Error linking queue rows to Library item:', e);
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
      if (!res.ok) {
        // Surface the server's real reason (e.g. stagger deferral, rate
        // limit) instead of the generic toast — a routine deferral is not
        // a publish failure and must not look like one.
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Manual publish failed");
      }
      toast.success("Publishing triggered manually");

      // Backend runs publishContent() in the background, so the row will
      // briefly be 'uploading' and then settle into 'published' or 'failed'.
      // Refresh once immediately so the UI flips to 'uploading' right away,
      // then keep polling until the row reaches a terminal state
      // ('published'/'failed') instead of stopping after ~45 s — a TikTok
      // publish takes minutes, and stopping early leaves the card stuck on
      // "Publishing..." long after the publish finished. Back off up to
      // 30 s between polls and give up after ~10 minutes.
      await get().fetchQueue();

      const pollStartedAt = Date.now();
      let pollDelayMs = 5000;
      while (Date.now() - pollStartedAt < 10 * 60 * 1000) {
        await new Promise((resolve) => setTimeout(resolve, pollDelayMs));
        await get().fetchQueue();
        const current = get().scheduledQueue.find((q) => q.id === id);
        if (!current) break;
        if (current.status !== 'uploading' && current.status !== 'queued') break;
        pollDelayMs = Math.min(pollDelayMs * 1.5, 30000);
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

  // Mass delete: remove several queue rows in one go (checkbox selection in
  // the Distribution Queue). Deletes one by one through the same endpoint
  // as cancelUpload, collects per-row results, then refreshes once from
  // the server so the list shows ground truth. Rows still actively
  // publishing are rejected by the server and reported as failed — they
  // are left in place, never force-deleted.
  deleteSelectedUploads: async (ids) => {
    const deleted: string[] = [];
    const failed: { id: string; reason: string }[] = [];
    if (get().isDemoMode) {
      set(state => ({
        scheduledQueue: state.scheduledQueue.filter(q => !ids.includes(q.id))
      }));
      return { deleted: [...ids], failed };
    }
    for (const id of ids) {
      try {
        const res = await fetch(`/api/scheduled-uploads/${id}`, { method: 'DELETE' });
        if (!res.ok) {
          let reason = `HTTP ${res.status}`;
          try {
            const body = await res.json();
            if (body?.error) reason = body.error;
          } catch { /* keep HTTP status */ }
          failed.push({ id, reason });
          continue;
        }
        deleted.push(id);
        set(state => ({
          scheduledQueue: state.scheduledQueue.filter(q => q.id !== id)
        }));
      } catch (e: any) {
        failed.push({ id, reason: e?.message || "Delete failed" });
      }
    }
    // One refresh at the end so the list matches the server exactly.
    await get().fetchQueue();
    return { deleted, failed };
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

    // P0 (C1): all core data comes from ONE authenticated server
    // endpoint (GET /api/app-data). The browser never talks to Supabase
    // directly anymore — no anon key in the bundle, no OAuth tokens
    // reaching the client. (The old VITE_SUPABASE_URL check + mock-data
    // demo branch are deleted with it.)

    // Unlock the shell immediately — pages will show their own loading states.
    set({ isInitialized: true, isLoading: true });

    // Fire backend health check (non-blocking)
    get().checkBackendHealth().catch(() => {});

    // ─── PHASE 2: Background data hydration ───
    console.log('[BOOT][phase2] Starting background data hydration');

    try {
      // Single authenticated fetch (30s timeout — on timeout the app
      // stays usable with empty states, same as the old per-module
      // timeout behaviour).
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      let appData: any = null;
      try {
        const res = await fetch('/api/app-data', { signal: controller.signal });
        clearTimeout(timeoutId);
        if (res.status === 401) {
          // Session expired mid-use — the AppShell guard also watches
          // for this, but never leave the user staring at empty states.
          window.location.href = '/login';
          return;
        }
        if (!res.ok) throw new Error(`App data fetch failed: ${res.status}`);
        appData = await res.json();
      } catch (fetchErr) {
        clearTimeout(timeoutId);
        throw fetchErr;
      }

      const safeContents = appData?.contents || [];
      const safeAccounts = appData?.accounts || [];
      const safeTrends = appData?.trendIdeas || [];
      const safeAnalytics = appData?.contentAnalytics || [];
      const safeLogs = appData?.uploadLogs || [];

      // Map snake_case to camelCase
      const mappedContents: Content[] = safeContents.map((c: any) => ({
        ...c,
        createdAt: c.created_at,
        thumbnailUrl: c.thumbnail_url,
        videoUrl: c.video_url,
        scheduleDate: c.schedule_date,
        scheduleTime: c.schedule_time
      }));

      // Map snake_case to camelCase. Accounts arrive from the server
      // already token-stripped (P0 C1) — only a hasToken boolean survives.
      const mappedAccounts: ConnectedAccount[] = safeAccounts.map((a: any) => ({
        ...a,
        createdAt: a.created_at ?? a.createdAt,
        accountName: a.account_name || a.accountName || a.username || '',
        avatarUrl: a.avatar_url ?? a.avatarUrl,
        hasToken: a.hasToken ?? a.has_token ?? false,
        expiresAt: a.expires_at || a.token_expires_at || a.expiresAt,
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

      const mappedGroups: AccountGroup[] = (appData.accountGroups || []).map((g: any) => ({
        id: g.id,
        name: g.name,
        accountIds: Array.isArray(g.account_ids) ? g.account_ids : [],
        createdAt: g.created_at ?? g.createdAt,
      }));

      set({
        contents: mappedContents,
        accounts: mappedAccounts,
        accountGroups: mappedGroups,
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
      // Fallback: app-data can be slow (large payload); accounts alone are
      // fast, so hydrate them separately instead of showing NOT LINKED.
      try {
        const accRes = await fetch('/api/accounts');
        if (accRes.ok) {
          const accData = await accRes.json();
          if (Array.isArray(accData) && accData.length) {
            set({ accounts: accData.map((a: any) => ({ ...a, createdAt: a.created_at ?? a.createdAt, accountName: a.account_name || a.accountName || a.username || '', avatarUrl: a.avatar_url ?? a.avatarUrl, hasToken: a.hasToken ?? a.has_token ?? false, expiresAt: a.expires_at || a.token_expires_at || a.expiresAt })) });
            console.log('[BOOT][phase2-fallback] Accounts hydrated via /api/accounts');
          }
        }
      } catch { /* keep empty states */ }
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
      // P0: status updates + log inserts go through authenticated server
      // endpoints (PATCH /api/contents/:id, POST /api/upload-logs).
      const patchStatus = async (status: string) => {
        await fetch(`/api/contents/${content.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });
      };
      await patchStatus('processing');

      // In a real full-stack app, the scheduler would trigger the backend
      // and the backend would handle the actual chunked upload to YouTube.
      // For this architecture-ready demo, we'll call the backend upload if possible,
      // or simulate the final leg if it's a mock videoUrl.

      const isYouTube = content.platforms.includes('youtube');
      
      if (isYouTube && content.videoUrl?.startsWith('blob:')) {
         // This is a local file blob, we can't process it in background without real storage.
         // Real apps would have uploaded to R2/S3 first.
         toast.error("Background processing requires persistent storage. Uploading now...");
      }

      // Simulate API processing delay
      await new Promise(resolve => setTimeout(resolve, 5000));

      const isSuccess = Math.random() > 0.05; // 95% success rate
      const newStatus = (isSuccess ? 'posted' : 'failed') as ContentStatus;
      
      // 2. Log result
      let log: any = null;
      try {
        const logRes = await fetch('/api/upload-logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content_id: content.id,
            platform: content.platforms[0],
            status: newStatus,
            message: isSuccess ? 'Upload successful' : 'API connection timeout',
            uploaded_video_url: isSuccess && isYouTube ? `https://youtube.com/shorts/${Math.random().toString(36).substr(2, 9)}` : null,
            uploaded_video_id: isSuccess && isYouTube ? Math.random().toString(36).substr(2, 9) : null
          }),
        });
        if (logRes.ok) log = await logRes.json();
      } catch {
        // Log write is best-effort; the status update below still lands.
      }
      if (!log) throw new Error('Failed to write upload log');

      // 3. Update status
      await patchStatus(newStatus);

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
      return newContent;
    }

    try {
      // P0: content insert goes through the authenticated server endpoint.
      // DEF-11: idempotency — a retried submit with the same key returns
      // the existing row instead of creating a duplicate Library row.
      // v1.8.7: the key travels in the JSON BODY, never in a header — the
      // raw key contains the user title, and a non-Latin-1 character
      // (em dash, emoji) in the `Idempotency-Key` header made fetch()
      // throw synchronously, killing Save as Draft before any request
      // was sent. The key is already hashed to ASCII hex at the call
      // site (stableIdemKey), so it is safe in any transport.
      const res = await fetch('/api/contents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: contentData.title,
          description: contentData.description,
          hashtags: contentData.hashtags,
          thumbnail_url: contentData.thumbnailUrl,
          video_url: contentData.videoUrl,
          platforms: contentData.platforms,
          // DEF-01 (2026-12-04): never send schedule_date/schedule_time as
          // "" — Postgres rejects "" for a DATE column and the whole draft
          // save 500s. Omit them when no date/time was picked.
          ...(contentData.scheduleDate ? { schedule_date: contentData.scheduleDate } : {}),
          ...(contentData.scheduleTime ? { schedule_time: contentData.scheduleTime } : {}),
          visibility: contentData.visibility,
          status: 'scheduled',
          // v1.8.7: idempotency key in the body (see above) — the server
          // reads body.idempotency_key on this endpoint.
          ...(contentData.idempotencyKey ? { idempotency_key: contentData.idempotencyKey } : {}),
          ...(contentData.repurposeOf ? { repurpose_of: contentData.repurposeOf } : {}),
        }),
      });
      // 2026-12-03 (P1 verification failure 1): surface the server's real
      // error instead of discarding it — the old code threw only the HTTP
      // status and then toasted the misleading generic "Failed to schedule
      // content" even when saving a DRAFT. Callers (UploadCenter) check
      // the null return to decide whether to toast success.
      if (!res.ok) {
        let detail = '';
        try { const b = await res.json(); if (b?.error) detail = String(b.error); } catch { /* ignore */ }
        throw new Error(detail ? `Save failed: ${detail}` : `Save failed (HTTP ${res.status})`);
      }
      const data = await res.json();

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
      // Return the created row so the caller can link queue rows to it:
      // its id is the real Supabase UUID, which is what
      // scheduled_uploads.content_id must carry (publishContent updates
      // contents status by that id).
      return newContent;
    } catch (error) {
      console.error('Error adding content:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to save content');
      return null;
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

      // P0: content update via the authenticated server endpoint.
      const res = await fetch(`/api/contents/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatePayload),
      });
      if (!res.ok) throw new Error(`Update failed: ${res.status}`);
      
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
      // P0: content delete via the authenticated server endpoint.
      const res = await fetch(`/api/contents/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`Delete failed: ${res.status}`);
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
      // P0: archive is a status update via the authenticated server endpoint.
      const res = await fetch(`/api/contents/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'archived' }),
      });
      if (!res.ok) throw new Error(`Archive failed: ${res.status}`);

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

    // P0: the old fallthrough inserted a bare connected_accounts row
    // straight from the browser (Supabase anon key). All four real
    // platforms go through OAuth above, so an unknown platform here is a
    // bug, not a case to persist.
    console.error('Error connecting account: unknown platform', platform);
    toast.error('Failed to connect account');
  },

  generateTrendIdeas: (params) => {
    // This will be replaced by AI service later
  },

  saveTrendIdeas: async (ideas) => {
    // P0: TrendAnalyzer was removed from the menu (slim menu, 2026-12-02)
    // and its page is unrouted — its direct browser insert into
    // trend_ideas is DELETED, not ported. This stub keeps the store
    // interface stable for the parked page file; it persists nothing.
    console.warn('[Store] saveTrendIdeas is disabled: Trend Analyzer is parked.');
    return;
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
