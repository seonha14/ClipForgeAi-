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
  isChunkError: boolean;
}

// True when the error is a failed dynamic import / chunk load — the
// classic symptom of a tab running the previous bundle after a deploy
// (the old hashed chunk no longer exists in dist), a sleeping Fly trial
// machine, or a dropped connection on a slow network.
function isChunkLoadError(error: Error): boolean {
  const msg = `${error?.name || ""} ${error?.message || ""}`;
  return /failed to fetch dynamically imported module|loading chunk|chunkloaderror|dynamically imported module/i.test(msg);
}

// Key + window for the one-shot auto-reload guard (sessionStorage so a
// genuinely broken bundle can never loop-reload forever).
const CHUNK_RELOAD_KEY = "clipforge-chunk-reload-at";
const CHUNK_RELOAD_WINDOW_MS = 5 * 60 * 1000;

export default class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, isChunkError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error, isChunkError: isChunkLoadError(error) };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
    // Chunk-load failure self-heal: reload once so the browser fetches
    // the fresh index + bundle instead of showing a dead crash page.
    // Guarded by a 5-minute timestamp so it can only fire once per
    // window — if the reload lands on the same crash, the user sees the
    // page (with the Reload button) instead of an infinite loop.
    if (isChunkLoadError(error)) {
      try {
        const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
        if (!last || Date.now() - last > CHUNK_RELOAD_WINDOW_MS) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
          window.location.reload();
        }
      } catch {
        /* storage unavailable (private mode) — fall through to crash page */
      }
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-neo-bg flex items-center justify-center p-6 font-sans">
          <div className="max-w-md w-full relative">
            <div 
              className="bg-neo-surface border-3 border-neo-border rounded-lg p-8 md:p-10 text-center"
              style={{ boxShadow: '8px 8px 0px 0px #1a1a1a' }}
            >
              <div 
                className="w-20 h-20 bg-rose-200 rounded-lg flex items-center justify-center mx-auto mb-8 border-3 border-neo-border"
                style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
              >
                <AlertTriangle className="text-rose-700 w-10 h-10" />
              </div>

              <h1 className="text-2xl font-black text-neo-text mb-4 tracking-tight">
                Oops! <span className="text-rose-600">Crash Detected</span>
              </h1>
              
              <p className="text-neo-text/70 text-sm mb-8 leading-relaxed font-medium">
                {this.state.isChunkError
                  ? "The app failed to load a code module — usually a dropped connection, the server waking up, or a fresh update. The page reloads automatically once; if this screen stays, tap Reload."
                  : "The application encountered an unexpected runtime error. This might be due to a script failure or corrupted state."}
              </p>

              <div 
                className="bg-rose-50 rounded-lg p-4 border-3 border-neo-border text-left mb-8 max-h-32 overflow-auto"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              >
                <p className="text-[10px] font-mono text-rose-700 break-words font-bold">
                  {this.state.error?.toString()}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => window.location.reload()}
                  className="flex items-center justify-center gap-2 py-3 bg-brand-yellow text-neo-text rounded-lg font-black text-xs uppercase tracking-widest border-3 border-neo-border transition-all"
                  style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
                >
                  <RefreshCw size={14} /> Reload
                </button>
                <button 
                  onClick={() => window.location.href = '/'}
                  className="flex items-center justify-center gap-2 py-3 bg-brand-lime/40 text-neo-text rounded-lg font-black text-xs uppercase tracking-widest border-3 border-neo-border transition-all"
                  style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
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
