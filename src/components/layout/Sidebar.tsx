/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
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
  path: string;
  icon: React.ElementType;
}

const navItems: NavItem[] = [
  { name: 'Dashboard', id: 'dashboard', path: '/app', icon: LayoutDashboard },
  { name: 'Upload Center', id: 'upload', path: '/app/upload', icon: Upload },
  { name: 'Distribution Queue', id: 'queue', path: '/app/queue', icon: Clock },
  { name: 'Content Calendar', id: 'calendar', path: '/app/calendar', icon: Calendar },
  { name: 'Trend Analyzer', id: 'trends', path: '/app/trends', icon: TrendingUp },
  { name: 'Analytics', id: 'analytics', path: '/app/analytics', icon: BarChart3 },
  { name: 'Connected Accounts', id: 'accounts', path: '/app/accounts', icon: Link2 },
  { name: 'Content Library', id: 'library', path: '/app/library', icon: Library },
  { name: 'System Health', id: 'health', path: '/app/health', icon: Activity },
  { name: 'Settings', id: 'settings', path: '/app/settings', icon: Settings },
];

export default function Sidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = useLocation().pathname;
  // The dashboard root (/app) should only highlight on exact match — otherwise
  // it would falsely match every sub-route. All other nav items match by prefix.
  const isActive = (path: string) =>
    path === '/app' ? pathname === '/app' || pathname === '/app/' : pathname.startsWith(path);

  return (
    <>
      {/* Mobile Toggle */}
      <button 
        className="lg:hidden fixed top-4 left-4 z-50 p-2.5 bg-brand-yellow border-3 border-neo-border rounded-lg font-black touch-feedback"
        onClick={() => setIsOpen(!isOpen)}
        id="mobile-sidebar-toggle"
        style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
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
            className="lg:hidden fixed inset-0 bg-neo-text/40 z-40"
          />
        )}
      </AnimatePresence>

      {/* Sidebar Content */}
      <motion.aside
        id="sidebar"
        className={cn(
          "fixed lg:static inset-y-0 left-0 w-64 lg:w-72 bg-neo-surface border-r-3 border-neo-border z-40 transition-transform duration-300 transform",
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-6 mb-4 flex items-center gap-3 border-b-3 border-neo-border" id="sidebar-header">
            <Link
              to="/"
              aria-label="Upload in — back to landing"
              className="flex items-center gap-3 group touch-feedback"
            >
              <div 
                className="w-10 h-10 bg-brand-yellow border-3 border-neo-border rounded-lg flex items-center justify-center transition-transform group-hover:-translate-y-0.5"
                style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
              >
                <Zap className="text-neo-text fill-neo-text" size={20} />
              </div>
              <span className="text-xl font-black tracking-tight text-neo-text">
                Upload<span className="text-brand-purple">.in</span>
              </span>
            </Link>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 space-y-1.5 overflow-y-auto">
            {navItems.map((item) => {
              const active = isActive(item.path);
              return (
                <Link
                  key={item.id}
                  to={item.path}
                  id={`nav-item-${item.id}`}
                  onClick={() => setIsOpen(false)}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-3.5 rounded-lg transition-all duration-150 group relative font-bold touch-feedback",
                    active
                      ? "bg-brand-yellow border-3 border-neo-border text-neo-text"
                      : "text-neo-text/70 hover:text-neo-text hover:bg-brand-lime/20 border-3 border-transparent active:bg-brand-lime/30"
                  )}
                  style={active ? { boxShadow: '3px 3px 0px 0px #1a1a1a' } : {}}
                >
                  <item.icon size={18} className={cn(
                    "transition-colors shrink-0",
                    active ? "text-neo-text" : "group-hover:text-neo-text"
                  )} />
                  <span className="text-sm font-bold truncate">{item.name}</span>
                  {active && (
                    <motion.div
                      layoutId="nav-active-pill"
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-neo-text rounded-r-full"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="p-4 border-t-3 border-neo-border">
            {/* Storage */}
            <div 
              className="p-4 rounded-lg bg-brand-lime/20 border-3 border-neo-border mb-6"
              style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
            >
              <p className="text-[10px] text-neo-text font-black uppercase tracking-widest mb-2">Storage Used</p>
              <div className="w-full h-3 bg-neo-bg border-2 border-neo-border rounded-sm mb-2 overflow-hidden">
                <div className="h-full bg-brand-orange border-r-2 border-neo-border" style={{ width: '65%' }}></div>
              </div>
              <p className="text-[11px] font-black text-neo-text">32.5 GB / 50 GB</p>
            </div>

            {/* User */}
            <div className="flex items-center gap-3 px-2">
              <div 
                className="w-9 h-9 rounded-lg bg-brand-purple/20 flex items-center justify-center border-3 border-neo-border"
                style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
              >
                <span className="text-xs font-black text-neo-text">AC</span>
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-black text-neo-text truncate">Alex Creator</p>
                <p className="text-[10px] text-neo-text/60 font-bold truncate uppercase tracking-wider">Pro Account</p>
              </div>
            </div>
          </div>
        </div>
      </motion.aside>
    </>
  );
}
