/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Profile (P3). Shows the owner's email + WhatsApp number (from
 * GET /api/auth/me) and holds the Logout button — POST /api/auth/logout
 * clears the httpOnly session cookie, then the owner lands on /login.
 * This menu will eventually replace the "Alex Creator / PRO ACCOUNT"
 * demo footer in the sidebar; the footer is intentionally NOT removed
 * yet (later step).
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Mail, MessageCircle, LogOut } from 'lucide-react';

export default function Profile() {
  const navigate = useNavigate();
  const [email, setEmail] = useState<string | null>(null);
  const [whatsapp, setWhatsapp] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = await res.json();
        setEmail(typeof body?.email === 'string' ? body.email : null);
        setWhatsapp(typeof body?.whatsapp === 'string' ? body.whatsapp : null);
      } catch {
        setError('Could not load your profile. Please try again.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function onLogout() {
    setBusy(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    } catch {
      // Logout clears the cookie server-side; even if the request fails
      // the session is unusable without the cookie, so navigate anyway.
    } finally {
      navigate('/login', { replace: true });
    }
  }

  return (
    <div className="space-y-8 max-w-2xl">
      <div>
        <h1 className="text-2xl font-black text-neo-text flex items-center gap-3">
          <User size={24} /> Profile
        </h1>
        <p className="text-xs text-neo-text/60 font-medium mt-1">
          Your owner account details.
        </p>
      </div>

      {error && (
        <p className="text-xs font-bold text-rose-700 bg-rose-100 border-2 border-rose-300 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <div
        className="bg-neo-surface border-3 border-neo-border rounded-lg p-8 space-y-5"
        style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
      >
        {loading ? (
          <p className="text-sm font-bold text-neo-text/60">Loading…</p>
        ) : (
          <>
            <div className="flex items-start gap-4">
              <div className="p-3 bg-neo-bg rounded-lg border-2 border-neo-border text-neo-text/70 shrink-0">
                <Mail size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-neo-text/60">Email</p>
                <p className="text-sm font-black text-neo-text break-all">{email || '—'}</p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="p-3 bg-neo-bg rounded-lg border-2 border-neo-border text-neo-text/70 shrink-0">
                <MessageCircle size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-neo-text/60">WhatsApp</p>
                <p className="text-sm font-black text-neo-text break-all">{whatsapp || 'Not provided'}</p>
                <p className="text-[11px] text-neo-text/50 font-medium mt-0.5">
                  For marketing updates only — never used for login.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="p-3 bg-neo-bg rounded-lg border-2 border-neo-border text-neo-text/70 shrink-0">
                <User size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-neo-text/60">Account</p>
                <p className="text-sm font-black text-neo-text">Owner</p>
              </div>
            </div>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={onLogout}
        disabled={busy}
        className="w-full sm:w-auto px-6 py-3 bg-rose-400 text-neo-text font-black rounded-lg border-3 border-neo-border hover:translate-y-[-2px] active:translate-y-[1px] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
        style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
      >
        <LogOut size={16} />
        {busy ? 'Logging out…' : 'Log out'}
      </button>
    </div>
  );
}
