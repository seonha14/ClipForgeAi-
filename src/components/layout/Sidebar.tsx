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
  Link2,
  Library,
  BarChart3,
  User,
  ShieldCheck,
  ShoppingBag,
  Lock
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils';
import { useIsOwner } from '../../lib/useIsOwner';

interface NavItem {
  name: string;
  /** Short label used by the mobile bottom bar (full name stays in the sidebar). */
  shortName: string;
  id: string;
  path: string;
  icon: React.ElementType;
  /**
   * Frozen: shown but locked — visibly disabled, never navigates. Used for
   * menus whose feature does not exist yet (Billing: no payment system).
   * Unfreeze by removing the flag (and building the page behind it).
   */
  frozen?: boolean;
}

// The single source of truth for the 8 menus — the sidebar (desktop) and the
// bottom bar (mobile) both render this list, in this order. Profile joined
// the bottom bar 2026-12-03 (user: "Profil dibuat jadi bottom bar juga"),
// so it lives here now, not in the sidebar-only list below. Billing joined
// the same day (user: "Terakhir billing, menu ini dibuat bottom bar tpi Lu
// freeze dlu buttonnya") — FROZEN: no billing/payment system exists yet, so
// its button is locked and goes nowhere until billing is built.
export const navItems: NavItem[] = [
  { name: 'Dashboard', shortName: 'Dashboard', id: 'dashboard', path: '/app', icon: LayoutDashboard },
  { name: 'Upload Center', shortName: 'Upload', id: 'upload', path: '/app/upload', icon: Upload },
  { name: 'Distribution Queue', shortName: 'Queue', id: 'queue', path: '/app/queue', icon: Clock },
  { name: 'Connected Accounts', shortName: 'Accounts', id: 'accounts', path: '/app/accounts', icon: Link2 },
  { name: 'Content Library', shortName: 'Library', id: 'library', path: '/app/library', icon: Library },
  { name: 'Analytics', shortName: 'Analytics', id: 'analytics', path: '/app/analytics', icon: BarChart3 },
  { name: 'Profile', shortName: 'Profile', id: 'profile', path: '/app/profile', icon: User },
  { name: 'Billing', shortName: 'Billing', id: 'billing', path: '/app/billing', icon: ShoppingBag, frozen: true },
];

// Sidebar-only list: navItems (8) + AdminWok (9th menu, owner-only).
// BottomNav renders navItems, never this list.
export const sidebarNavItems: NavItem[] = [
  ...navItems,
  { name: 'AdminWok', shortName: 'AdminWok', id: 'admin', path: '/app/adminwok', icon: ShieldCheck },
];

export default function Sidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = useLocation().pathname;
  // Admin is owner-only: hidden from the sidebar for non-owner sessions.
  // Hiding is cosmetic only — the Admin page redirects non-owners and the
  // API returns 403 for them.
  const isOwner = useIsOwner();
  const visibleNavItems = sidebarNavItems.filter((item) => item.id !== 'admin' || isOwner);
  // The dashboard root (/app) should only highlight on exact match — otherwise
  // it would falsely match every sub-route. All other nav items match by prefix.
  const isActive = (path: string) =>
    path === '/app' ? pathname === '/app' || pathname === '/app/' : pathname.startsWith(path);

  return (
    <>
      {/* Mobile hamburger REMOVED — on phones the bottom bar (BottomNav) is
          the navigation now; the sidebar is desktop-only (lg:static). The
          aside below stays off-canvas below lg via -translate-x-full. */}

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
                <img src="/icons/icon-192.png" alt="Uploadin" className="w-10 h-10 rounded-lg" />
              </div>
              <span className="text-xl font-black tracking-tight text-neo-text">
                Upload<span className="text-brand-purple">.in</span>
              </span>
            </Link>
          </div>

          {/* Navigation — sidebar list (9 items: navItems 8 + AdminWok);
              the mobile bottom bar renders navItems (8) instead. */}
          <nav className="flex-1 px-4 space-y-1.5 overflow-y-auto">
            {visibleNavItems.map((item) => {
              const active = isActive(item.path);
              if (item.frozen) {
                return (
                  <span
                    key={item.id}
                    id={`nav-item-${item.id}`}
                    title="Coming soon"
                    aria-disabled="true"
                    className="w-full flex items-center gap-3 px-4 py-3.5 rounded-lg font-bold text-neo-text/40 border-3 border-transparent cursor-not-allowed"
                  >
                    <item.icon size={18} className="transition-colors shrink-0" />
                    <span className="text-sm font-bold truncate">{item.name}</span>
                    <Lock size={14} className="shrink-0 ml-auto" />
                  </span>
                );
              }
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
