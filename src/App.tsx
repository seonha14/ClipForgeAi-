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
 *   /docs      → Docs (public getting-started — eager, tiny)
 *   /login     → Login (public auth — eager, tiny)
 *   /register  → Register (public auth — eager, tiny; bootstrap-only
 *                since v1.5.0 #10 — no link from Login anymore)
 *   /forgot-password → ForgotPassword (public auth — eager, tiny)
 *   /reset-password  → ResetPassword (public auth — eager, tiny)
 *   /confirm-password-change → ConfirmPasswordChange (public auth —
 *                eager, tiny; landing page of the email-verified
 *                password-change confirmation link, v1.7.0 #5)
 *   /app/*     → AppShell → DashboardLayout (lazy, heavy: zustand,
 *                motion, recharts, googleapis, gemini)
 *
 * Both heavy lanes are lazy-loaded so the landing route doesn't pay their cost.
 */

import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';
import Docs from './pages/Docs';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import ConfirmPasswordChange from './pages/ConfirmPasswordChange';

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
      <Route path="/docs" element={<Docs />} />
      {/* P0 (C2): public auth pages. /app/* is guarded by AppShell. */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/confirm-password-change" element={<ConfirmPasswordChange />} />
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
