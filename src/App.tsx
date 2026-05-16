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

export default function App() {
  const { fetchInitialData, checkScheduledJobs, isInitialized, isDemoMode } = useStore();
  const [initError, setInitError] = useState<string | null>(null);
  const [isServerUp, setIsServerUp] = useState<boolean | null>(null);
  const [initTimeout, setInitTimeout] = useState(false);

  useEffect(() => {
    // Timeout fallback: If not initialized in 10 seconds, show diagnostic help
    const timer = setTimeout(() => {
      if (!isInitialized) setInitTimeout(true);
    }, 10000);

    async function init() {
      try {
        // Check backend health with timeout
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

  // Background scheduler loop
  useEffect(() => {
    if (!supabaseConfigured && !isDemoMode) return;
    
    const interval = setInterval(() => {
      checkScheduledJobs();
    }, 30000); // Check every 30 seconds
    
    return () => clearInterval(interval);
  }, [checkScheduledJobs]);

  if (isInitialized) {
    return (
      <>
        <div className="fixed top-0 left-0 right-0 z-[110] h-1.5 bg-gradient-to-r from-emerald-500 via-cyan-500 to-emerald-500" />
        <div className="fixed top-1.5 left-1/2 -translate-x-1/2 z-[110] px-4 py-1 bg-emerald-500/10 backdrop-blur-md border-x border-b border-emerald-500/20 rounded-b-xl text-[9px] font-black uppercase tracking-[0.1em] text-emerald-400 flex items-center gap-2">
           <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
           Safety Mode Enabled
        </div>
        <DashboardLayout />
        {isDemoMode && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-6 py-2 bg-amber-500 text-slate-950 rounded-full font-black text-[10px] uppercase tracking-[0.2em] shadow-xl flex items-center gap-3 border border-amber-400/50 backdrop-blur-md">
             <div className="w-2 h-2 bg-slate-950 rounded-full animate-pulse" />
             Demo Mode: Data will not be saved
          </div>
        )}
      </>
    );
  }

  // Initializing state
  if (!initError && !initTimeout) {
    return (
      <div className="min-h-screen bg-[#020617] flex items-center justify-center">
         <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-12 h-12 text-cyan-400 animate-spin" />
            <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] animate-pulse">Initializing System...</p>
         </div>
      </div>
    );
  }
  
  if (initError || initTimeout) {
    return (
      <div className="min-h-screen bg-[#020617] flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full relative">
          <div className="absolute -inset-1 bg-gradient-to-r from-rose-500/20 to-cyan-500/20 rounded-[2.5rem] blur opacity-75" />
          <div className="relative bg-slate-900/80 border border-white/10 backdrop-blur-xl rounded-[2.5rem] p-8 md:p-10 shadow-2xl">
            <div className="w-16 h-16 bg-rose-500/10 rounded-2xl flex items-center justify-center mb-6 border border-rose-500/20">
              <AlertCircle className="text-rose-400 w-8 h-8" />
            </div>

            <h1 className="text-2xl font-black text-white mb-2 tracking-tight">
              Startup <span className="text-rose-400">Diagnosis</span>
            </h1>
            <p className="text-slate-400 text-sm mb-6 leading-relaxed">
              The application is taking longer than expected to start. This usually indicates a connection issue.
            </p>

            <div className="space-y-3 mb-8">
              <div className="flex items-center justify-between p-3 bg-slate-950/50 rounded-xl border border-white/5">
                <span className="text-xs text-slate-400">Database Connection</span>
                <span className={supabaseConfigured ? "text-emerald-400 text-[10px] font-bold" : "text-rose-400 text-[10px] font-bold"}>
                  {supabaseConfigured ? "CONFIGURED" : "MISSING"}
                </span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-950/50 rounded-xl border border-white/5">
                <span className="text-xs text-slate-400">Backend Server</span>
                <span className={isServerUp === true ? "text-emerald-400 text-[10px] font-bold" : isServerUp === false ? "text-rose-400 text-[10px] font-bold" : "text-amber-400 text-[10px] font-bold"}>
                  {isServerUp === true ? "ONLINE" : isServerUp === false ? "OFFLINE" : "CHECKING..."}
                </span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-950/50 rounded-xl border border-white/5">
                <span className="text-xs text-slate-400">Store Initialized</span>
                <span className={isInitialized ? "text-emerald-400 text-[10px] font-bold" : "text-amber-400 text-[10px] font-bold"}>
                  {isInitialized ? "YES" : "NO"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <button 
                onClick={() => window.location.reload()}
                className="w-full flex items-center justify-center gap-2 py-4 bg-white text-slate-950 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-cyan-400 transition-all active:scale-95 shadow-xl"
              >
                <RefreshCw size={14} /> Retry Startup
              </button>
              
              {!supabaseConfigured && (
                <button 
                  onClick={() => {
                    const { enterDemoMode } = useStore.getState();
                    enterDemoMode();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-4 bg-slate-800 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-700 transition-all active:scale-95 border border-white/5"
                >
                  Skip & Load Demo Mode
                </button>
              )}
            </div>
            
            <p className="mt-4 text-[10px] text-slate-500 text-center">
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
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-6 py-2 bg-amber-500 text-slate-950 rounded-full font-black text-[10px] uppercase tracking-[0.2em] shadow-xl flex items-center gap-3 border border-amber-400/50 backdrop-blur-md">
           <div className="w-2 h-2 bg-slate-950 rounded-full animate-pulse" />
           Demo Mode: Data will not be saved
        </div>
      )}
    </>
  );
}
