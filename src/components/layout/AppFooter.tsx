/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Minimal app-wide footer surfacing the legal routes that are otherwise
 * unreachable from the UI. Kept intentionally low-contrast so it does not
 * compete with the dashboard's neo-brutalist primary surfaces, but still
 * matches the rest of the system (border-3, neo-border, Space Grotesk
 * uppercase tracking).
 */
export default function AppFooter() {
  const year = new Date().getFullYear();

  return (
    <footer
      className="hidden lg:block shrink-0 border-t-3 border-neo-border bg-neo-surface/80 px-4 lg:px-8 py-3 z-10"
      aria-label="Legal and copyright"
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-neo-text/50 text-center sm:text-left">
          Copyright &copy; {year} SNH
        </p>
        <nav
          aria-label="Legal links"
          className="flex items-center gap-4 sm:gap-6"
        >
          <Link
            to="/privacy"
            className="text-[10px] font-bold uppercase tracking-[0.2em] text-neo-text/60 hover:text-neo-text hover:underline underline-offset-4 decoration-2 decoration-neo-border transition-colors"
          >
            Privacy
          </Link>
          <span aria-hidden className="w-1 h-1 rounded-full bg-neo-text/30" />
          <Link
            to="/terms"
            className="text-[10px] font-bold uppercase tracking-[0.2em] text-neo-text/60 hover:text-neo-text hover:underline underline-offset-4 decoration-2 decoration-neo-border transition-colors"
          >
            Terms
          </Link>
        </nav>
      </div>
    </footer>
  );
}
