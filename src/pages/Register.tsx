/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Owner registration (P0, C2; P3: WhatsApp + email verification). Only the
 * owner email configured on the server (OWNER_EMAIL) may register, and
 * only while no owner exists yet — the server answers 403 otherwise.
 * v1.5.0 (#10): the route is bootstrap-only — the Login page no longer
 * links here; new accounts are created by the owner from /app/adminwok.
 * Password policy (Secure SDLC, mirrors the server's validatePassword):
 * min 8 characters, with an uppercase letter, a lowercase letter, a
 * number and a symbol. P3: the form also collects a WhatsApp number
 * (marketing only, never used for login), and register no longer logs
 * the owner in — the server sends a verification link via Resend first,
 * and login only works after the link is clicked.
 */

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

export default function Register() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    // Loose WhatsApp check (digits, +, spaces, parens, dashes) — mirrors
    // the server-side rule; the server is authoritative.
    if (!/^[+0-9][0-9+ ()-]{5,30}$/.test(whatsapp.trim())) {
      setError('Enter a valid WhatsApp number.');
      return;
    }
    // Password policy (v1.5.0, #10) — mirrors the server's
    // validatePassword; the server is authoritative.
    if (password.length < 8 || password.length > 128) {
      setError('Password must be 8–128 characters.');
      return;
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      setError('Password must include an uppercase letter, a lowercase letter, a number and a symbol.');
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
        body: JSON.stringify({ email, whatsapp: whatsapp.trim(), password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error || `Registration failed (HTTP ${res.status})`);
        return;
      }
      // P3: account created unverified — the verification link is on its
      // way. Do NOT navigate to /app; login is blocked until verified.
      setSent(true);
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neo-bg p-6">
        <div
          className="w-full max-w-sm bg-neo-surface border-3 border-neo-border rounded-lg p-8 space-y-5 text-center"
          style={{ boxShadow: '6px 6px 0px 0px #1a1a1a' }}
        >
          <h1 className="text-2xl font-black text-neo-text">Check your email</h1>
          <p className="text-sm text-neo-text/70 font-medium leading-relaxed">
            We sent a verification link to <span className="font-black text-neo-text break-all">{email}</span>.
            Click the link, then log in.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login', { replace: true })}
            className="w-full py-3 bg-brand-yellow text-neo-text font-black rounded-lg border-3 border-neo-border hover:translate-y-[-2px] active:translate-y-[1px] transition-all"
            style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          >
            Go to login
          </button>
        </div>
      </div>
    );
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
            Only the owner email can register, and only once. We will send a verification link to your email.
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
          <label className="text-xs font-black text-neo-text/60 uppercase tracking-widest block mb-2" htmlFor="register-whatsapp">
            WhatsApp number
          </label>
          <input
            id="register-whatsapp"
            type="tel"
            autoComplete="tel"
            required
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            className="w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan"
            placeholder="+62 812 3456 7890"
          />
          <p className="text-[11px] text-neo-text/50 font-medium mt-1">
            For marketing updates only — never used for login.
          </p>
        </div>
        <div>
          <label className="text-xs font-black text-neo-text/60 uppercase tracking-widest block mb-2" htmlFor="register-password">
            Password (min 8 characters — upper, lower, number, symbol)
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
