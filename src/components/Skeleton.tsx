/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Shared Facebook-style skeleton UI (v1.8.2).
//
// CSS-only shimmer via the existing `.skeleton-shimmer` class in
// src/index.css — no new dependencies. Shapes mirror the real content
// (stat cards, list rows, chart blocks, table rows) so the transition
// to loaded data is smooth, and the skeleton doubles as the offline
// fallback: when a fetch fails, pages keep showing the skeleton (plus a
// small retry affordance) instead of collapsing to a blank white screen.

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded-lg ${className}`} />;
}

// Stat-card grid (Dashboard workspace cards, Analytics snapshot).
export function StatCardGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
      aria-busy="true"
      aria-live="polite"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-28 rounded-lg border-3 border-neo-border/15 skeleton-shimmer"
        />
      ))}
    </div>
  );
}

// 5-up stat cards for the publishing-analytics section (Requests /
// Attempts / Published / Failed / Success rate).
export function PublishingStatSkeleton() {
  return (
    <div
      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6"
      aria-busy="true"
      aria-live="polite"
    >
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="h-28 rounded-lg border-3 border-neo-border/15 skeleton-shimmer"
        />
      ))}
    </div>
  );
}

// One Library-style list row: 48px thumb + title/meta lines + actions.
// The parent provides the list container (bg + border + divide).
export function RowSkeleton() {
  return (
    <div className="p-4 flex items-center gap-6" aria-hidden="true">
      <div className="w-12 h-12 rounded-lg skeleton-shimmer shrink-0" />
      <div className="flex-1 min-w-0 space-y-2">
        <div className="h-4 w-2/3 rounded skeleton-shimmer" />
        <div className="h-3 w-1/3 rounded skeleton-shimmer opacity-60" />
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <div className="w-8 h-8 rounded-lg skeleton-shimmer" />
        <div className="w-8 h-8 rounded-lg skeleton-shimmer" />
      </div>
    </div>
  );
}

// One Connected-Accounts platform card: icon + title lines + action bar.
// Rendered inside the same 2-col grid as the real platform cards.
export function AccountCardSkeleton() {
  return (
    <div
      className="bg-neo-surface border-3 border-neo-border rounded-lg p-3 space-y-3"
      style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
      aria-hidden="true"
    >
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-md skeleton-shimmer shrink-0" />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="h-4 w-1/2 rounded skeleton-shimmer" />
          <div className="h-3 w-1/3 rounded skeleton-shimmer opacity-60" />
        </div>
      </div>
      <div className="h-9 rounded-lg skeleton-shimmer" />
    </div>
  );
}

// Chart-shaped block (daily views / published-vs-failed): axis + bars.
export function ChartSkeleton({ className = 'h-[300px]' }: { className?: string }) {
  const bars = [55, 80, 45, 70, 60, 90, 50, 75];
  return (
    <div
      className={`w-full ${className} flex items-end gap-3 p-4`}
      aria-busy="true"
      aria-live="polite"
    >
      {bars.map((h, i) => (
        <div
          key={i}
          className="flex-1 rounded-t-lg skeleton-shimmer"
          style={{ height: `${h}%` }}
        />
      ))}
    </div>
  );
}

// Table-shaped block: header line + N row lines.
export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      <div className="h-4 w-1/3 rounded skeleton-shimmer" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 rounded-lg skeleton-shimmer opacity-70" />
      ))}
    </div>
  );
}

// Offline fallback note + retry. Rendered UNDER the skeleton that stays
// on screen, so a dropped connection never leaves a blank page.
export function OfflineRetry({
  onRetry,
  message = 'Connection lost — could not load this. Check your internet, then try again.',
}: {
  onRetry: () => void;
  message?: string;
}) {
  return (
    <div className="p-4 border-3 border-rose-500 bg-rose-50 rounded-lg flex flex-col sm:flex-row items-center justify-between gap-3">
      <p className="text-sm font-bold text-rose-800 text-center sm:text-left">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="px-5 py-2.5 bg-neo-surface hover:bg-brand-lime/30 rounded-lg border-2 border-neo-border text-sm font-black text-neo-text transition-all shrink-0"
        style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
      >
        Retry
      </button>
    </div>
  );
}
