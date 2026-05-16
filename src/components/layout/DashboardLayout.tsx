/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import Sidebar from './Sidebar';
import { motion, AnimatePresence } from 'motion/react';
import Dashboard from '../../pages/Dashboard';
import UploadCenter from '../../pages/UploadCenter';
import ContentCalendar from '../../pages/ContentCalendar';
import TrendAnalyzer from '../../pages/TrendAnalyzer';
import Analytics from '../../pages/Analytics';
import ConnectedAccounts from '../../pages/ConnectedAccounts';
import ContentLibrary from '../../pages/ContentLibrary';
import UploadQueue from '../../pages/UploadQueue';
import Settings from '../../pages/Settings';
import SystemHealth from '../../pages/SystemHealth';
import { Toaster } from 'react-hot-toast';
import { Zap } from 'lucide-react';
import { useStore } from '../../store/useStore';

export default function DashboardLayout() {
  const [activeTab, setActiveTab] = useState('dashboard');

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard />;
      case 'upload': return <UploadCenter />;
      case 'calendar': return <ContentCalendar />;
      case 'trends': return <TrendAnalyzer />;
      case 'analytics': return <Analytics />;
      case 'accounts': return <ConnectedAccounts />;
      case 'library': return <ContentLibrary />;
      case 'queue': return <UploadQueue />;
      case 'settings': return <Settings />;
      case 'health': return <SystemHealth />;
      default: return <Dashboard />;
    }
  };

  const getPageTitle = () => {
    switch (activeTab) {
      case 'dashboard': return 'Overview Dashboard';
      case 'upload': return 'Upload Center';
      case 'calendar': return 'Content Calendar';
      case 'analytics': return 'Channel Analytics';
      case 'library': return 'Content Library';
      case 'accounts': return 'Connected Accounts';
      case 'queue': return 'Distribution Queue';
      case 'settings': return 'Settings';
      case 'health': return 'System Health';
      case 'trends': return 'Trend Analyzer';
      default: return 'Overview';
    }
  };

  const { isBackendOnline } = useStore();

  return (
    <div className="flex h-screen bg-neo-bg text-neo-text overflow-hidden font-sans">
      <Sidebar activeTab={activeTab} onChangeTab={setActiveTab} />
      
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

        {/* Header */}
        <header className="h-16 border-b-3 border-neo-border pl-20 pr-4 lg:px-8 flex items-center justify-between bg-neo-surface z-20 shrink-0 gap-4">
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
              onClick={() => setActiveTab('upload')}
              className="btn-primary flex items-center gap-2"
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
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="max-w-7xl mx-auto"
          >
            {renderContent()}
          </motion.div>
        </div>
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
