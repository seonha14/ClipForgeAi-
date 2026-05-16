/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import DashboardLayout from './components/layout/DashboardLayout';
import { useStore } from './store/useStore';
import { supabaseConfigured } from './lib/supabase';
import SetupError from './components/ui/SetupError';
import { Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

export default function App() {
  const { fetchInitialData, checkScheduledJobs, isInitialized, isDemoMode } = useStore();
  const [initError, setInitError] = useState<string | null>(null);
  const [isServerUp, setIsServerUp] = useState<boolean | null>(null);
  const [initTimeout, setInitTimeout] = useState(false);

  // Handle OAuth return from TikTok — refetch accounts and surface status
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get('connected');
    const error = params.get('error');

    if (connected === 'tiktok') {
      toast.success('TikTok account connected!');
      fetchInitialData();
      params.delete('connected');
      const newSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        window.location.pathname + (newSearch ? `?${newSearch}` : '')
      );
    } else if (error === 'tiktok_oauth_failed') {
      toast.error('TikTok connection failed. Please try again.');
      params.delete('error');
      const newSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        window.location.pathname + (newSearch ? `?${newSearch}` : '')
      );
    }
  }, [fetchInitialData]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!isInitialized) setInitTimeout(true);
    }, 10000);

    async function init() {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);

        try {
          const healthRes = await fetch('/api/health', { signal: controller.signal });
          clearTimeout(timeoutId);
          if (healthRes.ok) {
            setIsServerUp(true);
          } else {
            setIsServerUp(false);
          }
        } catch (e) {
          clearTimeout(timeoutId);
          setIsServerUp(false);
          console.warn('Backend server not responding or timed out.');
        }

        if (supabaseConfigured) {
          await fetchInitialData();
        }
      } catch (err) {
        console.error('Initialization error:', err);
        setInitError(err instanceof Error ? err.message : String(err));
      }
    }

    init();
    return () => clearTimeout(timer);
  }, [fetchInitialData, isInitialized]);

  useEffect(() => {
    if (!supabaseConfigured && !isDemoMode) return;
    
    const interval = setInterval(() => {
      checkScheduledJobs();
    }, 30000);
    
    return () => clearInterval(interval);
  }, [checkScheduledJobs]);

  if (isInitialized) {
    return (
      <>
        <div 
          className="fixed top-0 left-0 right-0 z-[110] h-2 bg-emerald-400 border-b-2 border-neo-border" 
        />
        <div 
          className="fixed top-2 left-1/2 -translate-x-1/2 z-[110] px-4 py-1 bg-emerald-200 border-2 border-neo-border rounded-b-lg text-[9px] font-black uppercase tracking-[0.1em] text-emerald-800 flex items-center gap-2"
          style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
        >
           <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
           Safety Mode Enabled
        </div>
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

  // Initializing state
  if (!initError && !initTimeout) {
    return (
      <div className="min-h-screen bg-neo-bg flex items-center justify-center">
         <div 
           className="flex flex-col items-center gap-4 bg-neo-surface p-8 rounded-lg border-3 border-neo-border"
           style={{ boxShadow: '6px 6px 0px 0px #1a1a1a' }}
         >
            <Loader2 className="w-12 h-12 text-brand-cyan animate-spin" />
            <p className="text-neo-text font-black uppercase tracking-widest text-[10px]">Initializing System...</p>
         </div>
      </div>
    );
  }
  
  if (initError || initTimeout) {
    return (
      <div className="min-h-screen bg-neo-bg flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full relative">
          <div 
            className="bg-neo-surface border-3 border-neo-border rounded-lg p-8 md:p-10"
            style={{ boxShadow: '8px 8px 0px 0px #1a1a1a' }}
          >
            <div 
              className="w-16 h-16 bg-rose-200 rounded-lg flex items-center justify-center mb-6 border-3 border-neo-border"
              style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
            >
              <AlertCircle className="text-rose-700 w-8 h-8" />
            </div>

            <h1 className="text-2xl font-black text-neo-text mb-2 tracking-tight">
              Startup <span className="text-rose-600">Diagnosis</span>
            </h1>
            <p className="text-neo-text/70 text-sm mb-6 leading-relaxed font-medium">
              The application is taking longer than expected to start. This usually indicates a connection issue.
            </p>

            <div className="space-y-3 mb-8">
              <div className="flex items-center justify-between p-3 bg-neo-bg rounded-lg border-2 border-neo-border">
                <span className="text-xs text-neo-text/60 font-bold">Database Connection</span>
                <span className={supabaseConfigured ? "text-emerald-700 text-[10px] font-black" : "text-rose-700 text-[10px] font-black"}>
                  {supabaseConfigured ? "CONFIGURED" : "MISSING"}
                </span>
              </div>
              <div className="flex items-center justify-between p-3 bg-neo-bg rounded-lg border-2 border-neo-border">
                <span className="text-xs text-neo-text/60 font-bold">Backend Server</span>
                <span className={isServerUp === true ? "text-emerald-700 text-[10px] font-black" : isServerUp === false ? "text-rose-700 text-[10px] font-black" : "text-amber-700 text-[10px] font-black"}>
                  {isServerUp === true ? "ONLINE" : isServerUp === false ? "OFFLINE" : "CHECKING..."}
                </span>
              </div>
              <div className="flex items-center justify-between p-3 bg-neo-bg rounded-lg border-2 border-neo-border">
                <span className="text-xs text-neo-text/60 font-bold">Store Initialized</span>
                <span className={isInitialized ? "text-emerald-700 text-[10px] font-black" : "text-amber-700 text-[10px] font-black"}>
                  {isInitialized ? "YES" : "NO"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <button 
                onClick={() => window.location.reload()}
                className="w-full flex items-center justify-center gap-2 py-4 bg-brand-yellow text-neo-text rounded-lg font-black text-xs uppercase tracking-widest border-3 border-neo-border hover:translate-y-[-2px] active:translate-y-[1px] transition-all"
                style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
              >
                <RefreshCw size={14} /> Retry Startup
              </button>
              
              {!supabaseConfigured && (
                <button 
                  onClick={() => {
                    const { enterDemoMode } = useStore.getState();
                    enterDemoMode();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-4 bg-neo-bg text-neo-text rounded-lg font-black text-xs uppercase tracking-widest border-3 border-neo-border hover:bg-brand-lime/20 transition-all"
                  style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
                >
                  Skip & Load Demo Mode
                </button>
              )}
            </div>
            
            <p className="mt-4 text-[10px] text-neo-text/40 text-center font-bold">
              If the backend is offline, please ensure the server script is running correctly.
            </p>
          </div>
        </div>
      </div>
    );
  }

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
