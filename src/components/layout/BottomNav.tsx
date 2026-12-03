/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Link, useLocation } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { navItems } from './Sidebar';
import { cn } from '../../lib/utils';

/**
 * Bottom navigation for phones — the thumb-friendly replacement for the
 * sidebar + hamburger below the `lg` breakpoint (1024px), the same
 * breakpoint the sidebar/hamburger already used. Renders the same 8 menus
 * in the same order and to the same routes as the sidebar, with short
 * labels so all eight fit on a narrow phone. The active item is highlighted
 * yellow, matching the sidebar's active state. Desktop (lg+) never sees
 * this bar: the sidebar stays exactly as it is there.
 *
 * Frozen items (Billing, 2026-12-03 — no payment system yet) render as a
 * locked, disabled button that goes nowhere. The header Settings gear is
 * untouched — it stays in the header on both mobile and desktop.
 */
export default function BottomNav() {
  const pathname = useLocation().pathname;
  // Same active rule as the sidebar: the dashboard root (/app) only
  // highlights on exact match, everything else matches by prefix.
  const isActive = (path: string) =>
    path === '/app' ? pathname === '/app' || pathname === '/app/' : pathname.startsWith(path);

  return (
    <nav
      id="mobile-bottom-nav"
      aria-label="Primary"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-neo-surface border-t-3 border-neo-border"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid grid-cols-8 gap-1 px-1 pt-1.5 pb-1.5">
        {navItems.map((item) => {
          const active = isActive(item.path);
          if (item.frozen) {
            return (
              <button
                key={item.id}
                type="button"
                disabled
                aria-disabled="true"
                title="Coming soon"
                className="flex flex-col items-center justify-center gap-0.5 rounded-lg border-3 py-1.5 touch-feedback border-transparent text-neo-text/40 cursor-not-allowed"
              >
                <span className="relative shrink-0">
                  <item.icon size={20} />
                  <Lock size={10} className="absolute -top-1 -right-1.5" />
                </span>
                <span className="text-[10px] font-black leading-none truncate max-w-full">
                  {item.shortName}
                </span>
              </button>
            );
          }
          return (
            <Link
              key={item.id}
              to={item.path}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 rounded-lg border-3 py-1.5 touch-feedback',
                active
                  ? 'bg-brand-yellow border-neo-border text-neo-text'
                  : 'border-transparent text-neo-text/60 hover:text-neo-text'
              )}
              style={active ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
            >
              <item.icon size={20} className="shrink-0" />
              <span className="text-[10px] font-black leading-none truncate max-w-full">
                {item.shortName}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
