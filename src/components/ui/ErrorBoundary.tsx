/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { ReactNode, ErrorInfo } from "react";
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#020617] flex items-center justify-center p-6 font-sans">
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-rose-500/10 blur-[120px] rounded-full" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-500/10 blur-[120px] rounded-full" />
          </div>

          <div className="max-w-md w-full relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-rose-500/20 to-purple-500/20 rounded-[2.5rem] blur opacity-75" />
            
            <div className="relative bg-slate-900/80 border border-white/10 backdrop-blur-xl rounded-[2.5rem] p-8 md:p-10 shadow-2xl text-center">
              <div className="w-20 h-20 bg-rose-500/10 rounded-3xl flex items-center justify-center mx-auto mb-8 border border-rose-500/20">
                <AlertTriangle className="text-rose-400 w-10 h-10" />
              </div>

              <h1 className="text-2xl font-black text-white mb-4 tracking-tight">
                Oops! <span className="text-rose-400">Crash Detected</span>
              </h1>
              
              <p className="text-slate-400 text-sm mb-8 leading-relaxed">
                The application encountered an unexpected runtime error. This might be due to a script failure or corrupted state.
              </p>

              <div className="bg-slate-950/50 rounded-2xl p-4 border border-white/5 text-left mb-8 max-h-32 overflow-auto">
                <p className="text-[10px] font-mono text-rose-300 break-words opacity-70">
                  {this.state.error?.toString()}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => window.location.reload()}
                  className="flex items-center justify-center gap-2 py-3 bg-white text-slate-950 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-rose-400 transition-all active:scale-95"
                >
                  <RefreshCw size={14} /> Reload
                </button>
                <button 
                  onClick={() => window.location.href = '/'}
                  className="flex items-center justify-center gap-2 py-3 bg-slate-800 text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-slate-700 transition-all active:scale-95"
                >
                  <Home size={14} /> Home
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
