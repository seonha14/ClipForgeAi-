/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import DashboardLayout from './components/layout/DashboardLayout';
import { useStore } from './store/useStore';
import { supabaseConfigured } from './lib/supabase';
import SetupError from './components/ui/SetupError';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';

export default function App() {
  return (
    <Routes>
      {/* Public legal pages — no auth/init required */}
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      {/* All other routes go through the main dashboard app shell */}
      <Route path="/*" element={<AppShell />} />
    </Routes>
  );
}

function AppShell() {
  const { fetchInitialData, checkScheduledJobs, isDemoMode } = useStore();

  useEffect(() => {
    console.log('[BOOT][phase1] Starting progressive bootstrap');
    const bootStart = performance.now();

    async function init() {
      try {
        if (supabaseConfigured) {
          await fetchInitialData();
        } else {
          // No Supabase config — enter demo mode immediately
          console.log('[BOOT][phase1] No Supabase configured, entering demo mode');
          useStore.getState().enterDemoMode();
        }
      } catch (err) {
        console.error('[BOOT][error] Initialization error:', err);
        // Even on error, the app shell is already rendered — no hard lock.
      }
    }

    init().then(() => {
      console.log(`[BOOT][complete] Bootstrap finished in ${Math.round(performance.now() - bootStart)}ms`);
    });
  }, [fetchInitialData]);

  useEffect(() => {
    if (!supabaseConfigured && !isDemoMode) return;

    const interval = setInterval(() => {
      checkScheduledJobs();
    }, 30000);

    return () => clearInterval(interval);
  }, [checkScheduledJobs, isDemoMode]);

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
