/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Owner login (P0, C2). Email + password only — no WA, no OTP.
 * POST /api/auth/login sets an httpOnly session cookie; on success the
 * owner lands in /app. A 401 shows a generic message; a 429 means the
 * login rate limit tripped; a 503 means auth is not configured server-side.
 * P3: ?verified=1 shows the "email verified" banner (the verify-email
 * endpoint redirects here); ?verified=0 means the link was invalid or
 * expired; a 403 means the email is not verified yet.
 */

import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

export default function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const verified = searchParams.get('verified');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error || `Login failed (HTTP ${res.status})`);
        return;
      }
      navigate('/app', { replace: true });
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-neo-bg p-6">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm bg-neo-surface border-3 border-neo-border rounded-lg p-8 space-y-5"
        style={{ boxShadow: '6px 6px 0px 0px #1a1a1a' }}
      >
        <div>
          <h1 className="text-2xl font-black text-neo-text">Log in to ClipForge</h1>
          <p className="text-xs text-neo-text/60 font-medium mt-1">Owner access only.</p>
        </div>
        {verified === '1' && (
          <p className="text-xs font-bold text-emerald-800 bg-emerald-100 border-2 border-emerald-300 rounded-lg px-3 py-2">
            Email verified — you can log in now.
          </p>
        )}
        {verified === '0' && (
          <p className="text-xs font-bold text-rose-700 bg-rose-100 border-2 border-rose-300 rounded-lg px-3 py-2">
            That verification link is invalid or expired.
          </p>
        )}
        {error && (
          <p className="text-xs font-bold text-rose-700 bg-rose-100 border-2 border-rose-300 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        <div>
          <label className="text-xs font-black text-neo-text/60 uppercase tracking-widest block mb-2" htmlFor="login-email">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan"
            placeholder="you@example.com"
          />
        </div>
        <div>
          <label className="text-xs font-black text-neo-text/60 uppercase tracking-widest block mb-2" htmlFor="login-password">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan"
            placeholder="••••••••••"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full py-3 bg-brand-yellow text-neo-text font-black rounded-lg border-3 border-neo-border hover:translate-y-[-2px] active:translate-y-[1px] transition-all disabled:opacity-50"
          style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
        >
          {busy ? 'Logging in…' : 'Log in'}
        </button>
        <p className="text-xs text-neo-text/60 text-center">
          First time here?{' '}
          <Link to="/register" className="font-bold text-neo-text underline">
            Create the owner account
          </Link>
        </p>
        <p className="text-xs text-neo-text/40 text-center">
          <Link to="/" className="underline">← Back to home</Link>
        </p>
      </form>
    </div>
  );
}
