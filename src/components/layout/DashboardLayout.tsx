/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import AppFooter from './AppFooter';
import ErrorBoundary from '../ui/ErrorBoundary';
import { motion } from 'motion/react';
import { Toaster } from 'react-hot-toast';
import { Zap } from 'lucide-react';
import { useStore } from '../../store/useStore';

// Eagerly loaded (lightweight, critical-path pages)
import Dashboard from '../../pages/Dashboard';
import UploadCenter from '../../pages/UploadCenter';
import UploadQueue from '../../pages/UploadQueue';
import ConnectedAccounts from '../../pages/ConnectedAccounts';
import Settings from '../../pages/Settings';
import SystemHealth from '../../pages/SystemHealth';

// Lazy-loaded (heavy pages that are not needed on initial render)
const ContentCalendar = lazy(() => import('../../pages/ContentCalendar'));
const TrendAnalyzer = lazy(() => import('../../pages/TrendAnalyzer'));
const Analytics = lazy(() => import('../../pages/Analytics'));
const ContentLibrary = lazy(() => import('../../pages/ContentLibrary'));

// Lightweight suspense fallback — skeleton shimmer instead of spinner
function PageLoader() {
  return (
    <div className="space-y-6 py-4 animate-in fade-in">
      <div className="h-8 w-48 rounded-lg skeleton-shimmer" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-lg border-3 border-neo-border/20 skeleton-shimmer" />
        ))}
      </div>
      <div className="space-y-4">
        {[1, 2].map((i) => (
          <div key={i} className="h-36 rounded-lg border-3 border-neo-border/20 skeleton-shimmer" />
        ))}
      </div>
    </div>
  );
}

const PAGE_TITLES: Record<string, string> = {
  '/': 'Overview Dashboard',
  '/upload': 'Upload Center',
  '/calendar': 'Content Calendar',
  '/trends': 'Trend Analyzer',
  '/analytics': 'Channel Analytics',
  '/accounts': 'Connected Accounts',
  '/library': 'Content Library',
  '/queue': 'Distribution Queue',
  '/settings': 'Settings',
  '/health': 'System Health',
};

export default function DashboardLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  const getPageTitle = () => PAGE_TITLES[location.pathname] || 'Overview';

  const { isBackendOnline } = useStore();

  return (
    <div className="flex h-screen bg-neo-bg text-neo-text overflow-hidden font-sans">
      <Sidebar />
      
      <main className="flex-1 flex flex-col relative overflow-hidden">
        {/* Decorative elements - neo brutalism style */}
        <div className="absolute top-10 right-10 w-32 h-32 bg-brand-yellow/20 border-3 border-neo-border/10 rounded-lg rotate-12 pointer-events-none z-0"></div>
        <div className="absolute bottom-20 left-40 w-24 h-24 bg-brand-purple/10 border-3 border-neo-border/10 rounded-lg -rotate-6 pointer-events-none z-0"></div>

        {isBackendOnline === false && (
          <div 
            className="bg-rose-400 border-b-3 border-neo-border pl-20 pr-4 lg:px-8 py-2 flex items-center justify-center gap-3 z-[60]"
          >
            <span className="w-3 h-3 bg-neo-text rounded-full animate-pulse shrink-0" />
            <p className="text-[10px] lg:text-[11px] font-black uppercase tracking-[0.1em] text-neo-text text-center">
              Backend Offline — OAuth and real video distribution currently unavailable
            </p>
          </div>
        )}

        {/* Header — sticky translucent with backdrop blur */}
        <header className="h-16 border-b-3 border-neo-border pl-20 pr-4 lg:px-8 flex items-center justify-between bg-neo-surface/80 backdrop-blur-md z-20 shrink-0 gap-4 sticky top-0">
          <div className="flex items-center gap-4 min-w-0">
            <h2 className="text-base lg:text-lg font-black text-neo-text tracking-tight truncate">{getPageTitle()}</h2>
            <span 
              className="hidden md:inline-block px-2.5 py-1 bg-brand-lime/30 text-neo-text rounded-md text-[9px] font-black uppercase tracking-wider border-2 border-neo-border"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              v1.2.0
            </span>
          </div>
          
          <div className="flex items-center gap-3 lg:gap-6 shrink-0">
            <button 
              onClick={() => navigate('/upload')}
              className="btn-primary cta-glow press-scale flex items-center gap-2"
            >
              <Zap size={14} className="fill-neo-text" />
              <span className="hidden sm:inline">Create Content</span>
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

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-6 md:p-10 relative z-10">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="max-w-7xl mx-auto"
          >
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/upload" element={<UploadCenter />} />
              <Route path="/calendar" element={<Suspense fallback={<PageLoader />}><ContentCalendar /></Suspense>} />
              <Route path="/trends" element={<Suspense fallback={<PageLoader />}><TrendAnalyzer /></Suspense>} />
              <Route path="/analytics" element={<Suspense fallback={<PageLoader />}><Analytics /></Suspense>} />
              <Route path="/accounts" element={<ConnectedAccounts />} />
              <Route path="/library" element={<Suspense fallback={<PageLoader />}><ContentLibrary /></Suspense>} />
              <Route path="/queue" element={<UploadQueue />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/health" element={<ErrorBoundary><SystemHealth /></ErrorBoundary>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </motion.div>
        </div>

        <AppFooter />
      </main>

      <Toaster 
        position="top-right"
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
