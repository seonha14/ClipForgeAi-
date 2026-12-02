/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Owner registration (P0, C2). Only the owner email configured on the
 * server (OWNER_EMAIL) may register, and only while no owner exists yet —
 * the server answers 403 otherwise. Password minimum is 10 characters.
 * On success the owner is logged in immediately and lands in /app.
 */

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

export default function Register() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 10 || password.length > 128) {
      setError('Password must be 10–128 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error || `Registration failed (HTTP ${res.status})`);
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
          <h1 className="text-2xl font-black text-neo-text">Create owner account</h1>
          <p className="text-xs text-neo-text/60 font-medium mt-1">
            Only the owner email can register, and only once.
          </p>
        </div>
        {error && (
          <p className="text-xs font-bold text-rose-700 bg-rose-100 border-2 border-rose-300 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        <div>
          <label className="text-xs font-black text-neo-text/60 uppercase tracking-widest block mb-2" htmlFor="register-email">
            Email
          </label>
          <input
            id="register-email"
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
          <label className="text-xs font-black text-neo-text/60 uppercase tracking-widest block mb-2" htmlFor="register-password">
            Password (min 10 characters)
          </label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan"
            placeholder="••••••••••"
          />
        </div>
        <div>
          <label className="text-xs font-black text-neo-text/60 uppercase tracking-widest block mb-2" htmlFor="register-confirm">
            Confirm password
          </label>
          <input
            id="register-confirm"
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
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
          {busy ? 'Creating account…' : 'Create account'}
        </button>
        <p className="text-xs text-neo-text/60 text-center">
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-neo-text underline">
            Log in
          </Link>
        </p>
        <p className="text-xs text-neo-text/40 text-center">
          <Link to="/" className="underline">← Back to home</Link>
        </p>
      </form>
    </div>
  );
}
