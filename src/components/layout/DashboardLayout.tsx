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
    <div className="flex h-screen bg-[#020408] text-slate-200 overflow-hidden font-sans">
      <Sidebar activeTab={activeTab} onChangeTab={setActiveTab} />
      
      <main className="flex-1 flex flex-col relative overflow-hidden">
        {/* Glow Accents */}
        <div className="absolute top-[-100px] right-[-100px] w-96 h-96 bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none z-0"></div>
        <div className="absolute bottom-[-100px] left-[200px] w-80 h-80 bg-purple-600/10 rounded-full blur-[120px] pointer-events-none z-0"></div>

        {isBackendOnline === false && (
          <div className="bg-rose-500/20 border-b border-rose-500/30 px-8 py-2 flex items-center justify-center gap-3 backdrop-blur-md z-[60]">
            <span className="w-2 h-2 bg-rose-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(244,63,94,0.6)]" />
            <p className="text-[10px] font-black uppercase tracking-[0.1em] text-rose-200">
              Backend Offline — OAuth and real video distribution currently unavailable
            </p>
          </div>
        )}

        {/* Header */}
        <header className="h-16 border-b border-slate-800 px-8 flex items-center justify-between backdrop-blur-md bg-[#020408]/20 z-20 shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-white tracking-tight">{getPageTitle()}</h2>
            <span className="px-2 py-0.5 bg-slate-800 text-slate-400 rounded text-[9px] font-black uppercase tracking-wider border border-slate-700/50">v1.2.0</span>
          </div>
          
          <div className="flex items-center gap-6">
            <button 
              onClick={() => setActiveTab('upload')}
              className="btn-primary flex items-center gap-2"
            >
              <Zap size={14} className="fill-white" />
              <span>Create Content</span>
            </button>

            <div className="flex items-center gap-3 border-l border-slate-800 pl-6 h-8">
              <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center border border-slate-700 relative group cursor-pointer overflow-hidden">
                <span className="text-xs font-bold text-slate-300">AC</span>
                <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-cyan-400 border-2 border-[#020408] rounded-full"></div>
              </div>
              <div className="hidden md:block">
                <p className="text-[11px] font-bold text-white leading-none mb-0.5">Alex Creator</p>
                <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest leading-none">Pro Creator</p>
              </div>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-6 md:p-10 relative z-10 scrollbar-hide">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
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
            background: '#0f172a',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '16px'
          },
        }}
      />
    </div>
  );
}
