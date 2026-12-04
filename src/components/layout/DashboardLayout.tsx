/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';
import AppFooter from './AppFooter';
import { motion } from 'motion/react';
import { Toaster } from 'react-hot-toast';
import { Settings as SettingsIcon, ArrowUp } from 'lucide-react';
import { version as APP_VERSION } from '../../../package.json';
import { useStore } from '../../store/useStore';

// All pages are lazy-loaded behind the skeleton fallback below, so the
// AppShell chunk stays small and first paint arrives sooner on slow
// connections (v1.8.2). Same pattern already used for
// ContentCalendar/Library/Analytics/Profile/Admin.
const Dashboard = lazy(() => import('../../pages/Dashboard'));
const UploadCenter = lazy(() => import('../../pages/UploadCenter'));
const UploadQueue = lazy(() => import('../../pages/UploadQueue'));
const ConnectedAccounts = lazy(() => import('../../pages/ConnectedAccounts'));
const Settings = lazy(() => import('../../pages/Settings'));
const ContentCalendar = lazy(() => import('../../pages/ContentCalendar'));
const ContentLibrary = lazy(() => import('../../pages/ContentLibrary'));
const Analytics = lazy(() => import('../../pages/Analytics'));
const Profile = lazy(() => import('../../pages/Profile'));
const Admin = lazy(() => import('../../pages/Admin'));

// Lightweight suspense fallback — skeleton shimmer that mimics page structure
function PageLoader() {
  return (
    <div className="space-y-6 py-2">
      {/* Instant header skeleton — feels like content is already there */}
      <div className="flex items-end justify-between">
        <div className="space-y-2">
          <div className="h-7 w-52 rounded-lg skeleton-shimmer" />
          <div className="h-4 w-80 rounded skeleton-shimmer opacity-60" />
        </div>
        <div className="h-10 w-28 rounded-lg skeleton-shimmer hidden md:block" />
      </div>
      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-lg border-3 border-neo-border/15 skeleton-shimmer" />
        ))}
      </div>
      {/* Content cards */}
      <div className="space-y-4">
        {[1, 2].map((i) => (
          <div key={i} className="h-40 rounded-lg border-3 border-neo-border/15 skeleton-shimmer" />
        ))}
      </div>
    </div>
  );
}

export default function DashboardLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  const { isBackendOnline } = useStore();

  return (
    <div className="flex h-screen bg-neo-bg text-neo-text overflow-hidden font-sans">
      <Sidebar />
      
      <main className="flex-1 flex flex-col relative overflow-hidden">
        {/* Ambient background detail — subtle dot grid for depth */}
        <div className="absolute inset-0 ambient-dot-grid pointer-events-none z-0 opacity-60" />

        {/* Decorative elements - neo brutalism style */}
        <div className="absolute top-10 right-10 w-32 h-32 bg-brand-yellow/15 border-3 border-neo-border/5 rounded-lg rotate-12 pointer-events-none z-0"></div>
        <div className="absolute bottom-20 left-40 w-24 h-24 bg-brand-purple/8 border-3 border-neo-border/5 rounded-lg -rotate-6 pointer-events-none z-0"></div>
        <div className="absolute top-1/3 right-1/4 w-16 h-16 bg-brand-lime/10 rounded-full pointer-events-none z-0 hidden lg:block"></div>

        {isBackendOnline === false && (
          <div 
            className="bg-rose-400 border-b-3 border-neo-border px-4 lg:px-8 py-2 flex items-center justify-center gap-3 z-[60]"
          >
            <span className="w-3 h-3 bg-neo-text rounded-full animate-pulse shrink-0" />
            <p className="text-[10px] lg:text-[11px] font-black uppercase tracking-[0.1em] text-neo-text text-center">
              Backend Offline — OAuth and real video distribution currently unavailable
            </p>
          </div>
        )}

        {/* Header — sticky translucent with backdrop blur */}
        <header className="h-16 border-b-3 border-neo-border px-4 lg:px-8 flex items-center justify-between bg-neo-surface/80 backdrop-blur-md z-20 shrink-0 gap-4 sticky top-0">
          {/* Wordmark (batch 3, #6; header revision v1.8.1: enlarged
              slightly): the header no longer shows the per-page menu
              name ('Overview Dashboard', 'Upload Center', ...) — each
              page already titles itself in its content. Text wordmark,
              zero extra requests. */}
          <div className="flex items-center gap-4 min-w-0">
            <span className="text-lg lg:text-xl font-black text-neo-text tracking-tight truncate">
              Upload<span className="text-brand-purple">In</span>
            </span>
            <span 
              className="hidden md:inline-block px-2.5 py-1 bg-brand-lime/30 text-neo-text rounded-md text-[9px] font-black uppercase tracking-wider border-2 border-neo-border"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              v{APP_VERSION}
            </span>
          </div>
          
          <div className="flex items-center gap-3 lg:gap-6 shrink-0">
            {/* Upload — yellow neo-brutalist box, same treatment as the
                pre-v1.2.4 header buttons (bg-brand-yellow, border-3,
                hard shadow). Icon kept at 20px inside the 40px box —
                clearly visible, not shrunk. */}
            <button 
              onClick={() => navigate('/app/upload')}
              aria-label="Create Content"
              title="Create Content"
              className="w-10 h-10 rounded-lg border-3 border-neo-border bg-brand-yellow text-neo-text flex items-center justify-center transition-all press-scale shrink-0"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              <ArrowUp size={20} />
            </button>

            {/* Settings — the only header entry to /app/settings. The sidebar
                has exactly 6 items, so Settings lives here as a
                gear instead of a 7th nav item. Yellow box, same as Upload. */}
            <button
              onClick={() => navigate('/app/settings')}
              aria-label="Settings"
              title="Settings"
              className="w-10 h-10 rounded-lg border-3 border-neo-border bg-brand-yellow text-neo-text flex items-center justify-center transition-all press-scale shrink-0"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              <SettingsIcon size={20} />
            </button>

            <div className="flex items-center gap-3 lg:border-l-3 lg:border-neo-border lg:pl-6 h-8">
              <div 
                className="hidden sm:flex w-9 h-9 rounded-lg bg-brand-orange/30 items-center justify-center border-3 border-neo-border relative group cursor-pointer overflow-hidden"
                style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
              >
                <span className="text-xs font-black text-neo-text">AC</span>
                <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 border-2 border-neo-border rounded-full"></div>
              </div>
              <div className="hidden md:block">
                <p className="text-[11px] font-black text-neo-text leading-none mb-0.5">Alex Creator</p>
                <p className="text-[9px] text-neo-text/60 font-bold uppercase tracking-widest leading-none">Pro Creator</p>
              </div>
            </div>
          </div>
        </header>

        {/* Content Area — bottom padding on mobile clears the fixed bottom
            bar (bar is ~66px + safe-area inset), so it never covers page
            content or buttons. Desktop keeps the old spacing. */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-5 pt-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:px-8 md:pt-8 lg:px-10 lg:py-10 xl:px-12 relative z-10">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="max-w-7xl mx-auto content-rhythm"
          >
            <Routes>
              <Route path="/" element={<Suspense fallback={<PageLoader />}><Dashboard /></Suspense>} />
              <Route path="/upload" element={<Suspense fallback={<PageLoader />}><UploadCenter /></Suspense>} />
              <Route path="/calendar" element={<Suspense fallback={<PageLoader />}><ContentCalendar /></Suspense>} />
              <Route path="/accounts" element={<Suspense fallback={<PageLoader />}><ConnectedAccounts /></Suspense>} />
              <Route path="/library" element={<Suspense fallback={<PageLoader />}><ContentLibrary /></Suspense>} />
              <Route path="/analytics" element={<Suspense fallback={<PageLoader />}><Analytics /></Suspense>} />
              <Route path="/queue" element={<Suspense fallback={<PageLoader />}><UploadQueue /></Suspense>} />
              <Route path="/settings" element={<Suspense fallback={<PageLoader />}><Settings /></Suspense>} />
              <Route path="/profile" element={<Suspense fallback={<PageLoader />}><Profile /></Suspense>} />
              <Route path="/adminwok" element={<Suspense fallback={<PageLoader />}><Admin /></Suspense>} />
              <Route path="*" element={<Navigate to="/app" replace />} />
            </Routes>
          </motion.div>
        </div>

        <AppFooter />
      </main>

      {/* Bottom navigation — phones only (below lg). Replaces the sidebar +
          hamburger on mobile; the header gear stays where it is. */}
      <BottomNav />

      {/* Toasts centered on screen (was top-right: on a phone the corner
          toast was easy to miss). react-hot-toast renders above the sticky
          header, so top-center is fully visible on mobile. This is the only
          <Toaster> in the app, so every success/error toast moves with it. */}
      <Toaster 
        position="top-center"
        toastOptions={{
          style: {
            background: '#ffffff',
            color: '#1a1a1a',
            border: '3px solid #1a1a1a',
            borderRadius: '8px',
            boxShadow: '4px 4px 0px 0px #1a1a1a',
            fontWeight: 700,
          },
        }}
      />
    </div>
  );
}
