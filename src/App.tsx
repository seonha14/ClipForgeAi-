/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Routing root.
 *
 * Three lanes:
 *   /          → Landing (public marketing — lazy)
 *   /terms     → Terms (public legal — eager, tiny)
 *   /privacy   → Privacy (public legal — eager, tiny)
 *   /login     → Login (public auth — eager, tiny)
 *   /register  → Register (public auth — eager, tiny)
 *   /app/*     → AppShell → DashboardLayout (lazy, heavy: zustand,
 *                motion, recharts, googleapis, gemini)
 *
 * Both heavy lanes are lazy-loaded so the landing route doesn't pay their cost.
 */

import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';
import Login from './pages/Login';
import Register from './pages/Register';

const Landing = lazy(() => import('./landing/Landing'));
const AppShell = lazy(() => import('./AppShell'));

export default function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <Suspense fallback={<RouteFallback />}>
            <Landing />
          </Suspense>
        }
      />
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      {/* P0 (C2): public auth pages. /app/* is guarded by AppShell. */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/app/*"
        element={
          <Suspense fallback={<RouteFallback />}>
            <AppShell />
          </Suspense>
        }
      />
    </Routes>
  );
}

/**
 * Tiny full-screen fallback shown only during the lazy-import flash.
 * Kept dependency-free (no useStore, no router hooks) so it can render
 * before the lazy chunk arrives.
 */
function RouteFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-neo-bg" aria-label="Loading">
      <div
        className="w-12 h-12 bg-brand-yellow border-3 border-neo-border rounded-lg animate-pulse"
        style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
      />
    </div>
  );
}
