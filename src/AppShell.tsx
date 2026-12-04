/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Dashboard shell — extracted from App.tsx so that the public landing route
 * does NOT pull useStore, motion, or recharts into the entry chunk.
 * This file is loaded lazily from App.tsx via React.lazy.
 *
 * P0 (C2): route guard — on mount, probe GET /api/auth/me; a 401 means
 * no session, so redirect to /login. The old Supabase-config/demo-mode
 * bootstrap is deleted: data now comes from the authenticated server.
 */

import { useEffect } from 'react';
import DashboardLayout from './components/layout/DashboardLayout';
import { useStore } from './store/useStore';
import { setBootProgress, hideBootSplash } from './lib/bootSplash';

export default function AppShell() {
  const { fetchInitialData, checkScheduledJobs, isDemoMode } = useStore();

  useEffect(() => {
    console.log('[BOOT][phase1] Starting progressive bootstrap');
    const bootStart = performance.now();

    // Boot splash (batch 3): stage-driven by real events — the bar
    // advances only when a milestone actually happens, and hides only
    // when boot really settles (session + data, or a handled error).
    async function init(): Promise<boolean> {
      try {
        // Route guard: no session → login page.
        setBootProgress(50);
        const meRes = await fetch('/api/auth/me');
        if (meRes.status === 401) {
          window.location.href = '/login';
          return false;
        }
        setBootProgress(70);
        await fetchInitialData();
        return true;
      } catch (err) {
        console.error('[BOOT][error] Initialization error:', err);
        // Even on error, the app shell is already rendered — no hard lock.
        return true;
      }
    }

    init().then((booted) => {
      console.log(`[BOOT][complete] Bootstrap finished in ${Math.round(performance.now() - bootStart)}ms`);
      if (booted) {
        setBootProgress(100);
        hideBootSplash();
      }
    });
  }, [fetchInitialData]);

  useEffect(() => {
    const interval = setInterval(() => {
      checkScheduledJobs();
    }, 30000);

    return () => clearInterval(interval);
  }, [checkScheduledJobs]);

  // Progressive render: always show the app shell immediately.
  // Individual pages handle their own loading states.
  return (
    <>
      <DashboardLayout />
      {isDemoMode && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-6 py-2 bg-brand-orange text-neo-text rounded-lg font-black text-[10px] uppercase tracking-[0.2em] flex items-center gap-3 border-3 border-neo-border"
          style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
        >
          <div className="w-2 h-2 bg-neo-text rounded-full animate-pulse" />
          Demo Mode: Data will not be saved
        </div>
      )}
    </>
  );
}
