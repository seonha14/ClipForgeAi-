/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Database, AlertCircle, ExternalLink, Settings, Play } from 'lucide-react';
import { useStore } from '../../store/useStore';

export default function SetupError() {
  const { enterDemoMode } = useStore();

  return (
    <div className="min-h-screen bg-[#020617] flex items-center justify-center p-6 font-sans">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-cyan-500/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-500/10 blur-[120px] rounded-full" />
      </div>

      <div className="max-w-md w-full relative">
        <div className="absolute -inset-1 bg-gradient-to-r from-cyan-500/20 to-purple-500/20 rounded-[2.5rem] blur opacity-75" />
        
        <div className="relative bg-slate-900/80 border border-white/10 backdrop-blur-xl rounded-[2.5rem] p-8 md:p-10 shadow-2xl text-center">
          <div className="w-20 h-20 bg-cyan-500/10 rounded-3xl flex items-center justify-center mx-auto mb-8 border border-cyan-500/20">
            <Database className="text-cyan-400 w-10 h-10" />
          </div>

          <h1 className="text-2xl md:text-3xl font-black text-white mb-4 tracking-tight">
            Configuration <span className="text-cyan-400">Required</span>
          </h1>
          
          <p className="text-slate-400 text-sm md:text-base mb-8 leading-relaxed">
            ClipForge requires a valid Supabase connection to store your content and manage schedules.
          </p>

          <div className="space-y-4 text-left">
            <div className="bg-slate-950/50 rounded-2xl p-4 border border-white/5">
              <div className="flex items-start gap-3">
                <AlertCircle className="text-rose-400 w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-white uppercase tracking-wider mb-1">Missing Variables</p>
                  <p className="text-[11px] text-slate-500 leading-tight">
                    • VITE_SUPABASE_URL<br />
                    • VITE_SUPABASE_ANON_KEY
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-cyan-500/5 rounded-2xl p-4 border border-cyan-500/10">
              <div className="flex items-start gap-3">
                <Settings className="text-cyan-400 w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-cyan-400 uppercase tracking-wider mb-1">How to fix</p>
                  <p className="text-[11px] text-slate-400 leading-tight">
                    Go to the <b>Settings</b> menu in the AI Studio sidebar and add your Supabase credentials.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <button 
            onClick={() => window.location.reload()}
            className="w-full mt-10 py-4 bg-white text-slate-950 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-cyan-400 transition-all active:scale-95 shadow-[0_10px_20px_rgba(255,255,255,0.1)]"
          >
            Check Again
          </button>

          <button 
            onClick={enterDemoMode}
            className="w-full mt-4 py-4 bg-slate-800 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-slate-700 transition-all border border-white/5 active:scale-95 flex items-center justify-center gap-3"
          >
            <Play size={16} className="text-cyan-400" /> Enter Demo Mode
          </button>

          <a 
            href="https://supabase.com" 
            target="_blank" 
            rel="noreferrer"
            className="inline-flex items-center gap-2 mt-6 text-[10px] font-bold text-slate-500 hover:text-white transition-colors uppercase tracking-widest"
          >
            Get Supabase Keys <ExternalLink size={10} />
          </a>
        </div>
      </div>
    </div>
  );
}
