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
    <div className="min-h-screen bg-neo-bg flex items-center justify-center p-6 font-sans">
      <div className="max-w-md w-full relative">
        <div 
          className="bg-neo-surface border-3 border-neo-border rounded-lg p-8 md:p-10 text-center"
          style={{ boxShadow: '8px 8px 0px 0px #1a1a1a' }}
        >
          <div 
            className="w-20 h-20 bg-brand-cyan/20 rounded-lg flex items-center justify-center mx-auto mb-8 border-3 border-neo-border"
            style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
          >
            <Database className="text-brand-cyan w-10 h-10" />
          </div>

          <h1 className="text-2xl md:text-3xl font-black text-neo-text mb-4 tracking-tight">
            Configuration <span className="text-brand-cyan">Required</span>
          </h1>
          
          <p className="text-neo-text/70 text-sm md:text-base mb-8 leading-relaxed font-medium">
            ClipForge requires a valid server connection to store your content and manage schedules.
          </p>

          <div className="space-y-4 text-left">
            <div 
              className="bg-rose-100 rounded-lg p-4 border-3 border-neo-border"
              style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="text-rose-600 w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-black text-neo-text uppercase tracking-wider mb-1">Missing Variables</p>
                  <p className="text-[11px] text-neo-text/70 leading-tight font-bold">
                    • Server-side database credentials<br />
                    • AUTH_JWT_SECRET (owner login)
                  </p>
                </div>
              </div>
            </div>

            <div 
              className="bg-cyan-100 rounded-lg p-4 border-3 border-neo-border"
              style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
            >
              <div className="flex items-start gap-3">
                <Settings className="text-brand-cyan w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-black text-neo-text uppercase tracking-wider mb-1">How to fix</p>
                  <p className="text-[11px] text-neo-text/70 leading-tight font-bold">
                    Go to the <b>Settings</b> menu in the AI Studio sidebar and add your Supabase credentials.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <button 
            onClick={() => window.location.reload()}
            className="w-full mt-10 py-4 bg-brand-yellow text-neo-text rounded-lg font-black text-sm uppercase tracking-widest border-3 border-neo-border transition-all"
            style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
          >
            Check Again
          </button>

          <button 
            onClick={enterDemoMode}
            className="w-full mt-4 py-4 bg-brand-lime/40 text-neo-text rounded-lg font-black text-sm uppercase tracking-widest border-3 border-neo-border transition-all flex items-center justify-center gap-3"
            style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
          >
            <Play size={16} className="text-neo-text" /> Enter Demo Mode
          </button>

          <a 
            href="https://supabase.com" 
            target="_blank" 
            rel="noreferrer"
            className="inline-flex items-center gap-2 mt-6 text-[10px] font-black text-neo-text/50 hover:text-neo-text transition-colors uppercase tracking-widest"
          >
            Get Supabase Keys <ExternalLink size={10} />
          </a>
        </div>
      </div>
    </div>
  );
}
