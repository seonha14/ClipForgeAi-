/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Upload, 
  Clock,
  Calendar, 
  TrendingUp, 
  BarChart3, 
  Link2, 
  Library, 
  Settings,
  Menu,
  X,
  Zap,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

interface NavItem {
  name: string;
  id: string;
  icon: React.ElementType;
}

const navItems: NavItem[] = [
  { name: 'Dashboard', id: 'dashboard', icon: LayoutDashboard },
  { name: 'Upload Center', id: 'upload', icon: Upload },
  { name: 'Distribution Queue', id: 'queue', icon: Clock },
  { name: 'Content Calendar', id: 'calendar', icon: Calendar },
  { name: 'Trend Analyzer', id: 'trends', icon: TrendingUp },
  { name: 'Analytics', id: 'analytics', icon: BarChart3 },
  { name: 'Connected Accounts', id: 'accounts', icon: Link2 },
  { name: 'Content Library', id: 'library', icon: Library },
  { name: 'System Health', id: 'health', icon: Activity },
  { name: 'Settings', id: 'settings', icon: Settings },
];

interface SidebarProps {
  activeTab: string;
  onChangeTab: (id: string) => void;
}

export default function Sidebar({ activeTab, onChangeTab }: SidebarProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Mobile Toggle */}
      <button 
        className="lg:hidden fixed top-4 left-4 z-50 p-2 glass rounded-lg"
        onClick={() => setIsOpen(!isOpen)}
        id="mobile-sidebar-toggle"
      >
        {isOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Sidebar Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
          />
        )}
      </AnimatePresence>

      {/* Sidebar Content */}
      <motion.aside
        id="sidebar"
        className={cn(
          "fixed lg:static inset-y-0 left-0 w-64 lg:w-72 bg-[#020408]/50 backdrop-blur-xl border-r border-slate-800 z-40 transition-transform duration-300 transform",
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="flex flex-col h-full">
          <div className="p-6 mb-4 flex items-center gap-3" id="sidebar-header">
            <div className="w-8 h-8 bg-gradient-to-br from-cyan-400 to-purple-600 rounded-lg flex items-center justify-center shadow-lg shadow-cyan-500/10">
              <Zap className="text-white fill-white" size={18} />
            </div>
            <span className="text-xl font-bold tracking-tight text-white">
              ClipForge <span className="text-cyan-400">AI</span>
            </span>
          </div>

          <nav className="flex-1 px-4 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                id={`nav-item-${item.id}`}
                onClick={() => {
                  onChangeTab(item.id);
                  setIsOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group relative",
                  activeTab === item.id 
                    ? "bg-gradient-to-r from-cyan-500/10 to-transparent border-l-2 border-cyan-400 text-cyan-400 font-medium" 
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                )}
              >
                <item.icon size={18} className={cn(
                  "transition-colors",
                  activeTab === item.id ? "text-cyan-400" : "group-hover:text-slate-300"
                )} />
                <span className="text-sm font-medium">{item.name}</span>
              </button>
            ))}
          </nav>

          <div className="p-4 border-t border-slate-800">
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-700/50 mb-6">
              <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-2">Storage Used</p>
              <div className="w-full h-1.5 bg-slate-800 rounded-full mb-2 overflow-hidden">
                <div className="h-full bg-cyan-400 rounded-full shadow-[0_0_8px_rgba(6,182,212,0.4)]" style={{ width: '65%' }}></div>
              </div>
              <p className="text-[10px] font-bold text-slate-200">32.5 GB / 50 GB</p>
            </div>

            <div className="flex items-center gap-3 px-2">
              <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center border border-slate-700">
                <span className="text-xs font-bold text-slate-300">AC</span>
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-bold text-white truncate">Alex Creator</p>
                <p className="text-[10px] text-slate-500 truncate">Pro Account</p>
              </div>
            </div>
          </div>
        </div>
      </motion.aside>
    </>
  );
}
