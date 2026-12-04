/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Profile (P3). Shows the account email + WhatsApp number (from
 * GET /api/auth/me), the connected-account count + Connected Accounts
 * section (moved here from Settings in v1.5.0, #8), the change-password
 * form, and the Logout button — POST /api/auth/logout clears the
 * httpOnly session cookie, then the user lands on /login.
 * This menu will eventually replace the "Alex Creator / PRO ACCOUNT"
 * demo footer in the sidebar; the footer is intentionally NOT removed
 * yet (later step).
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Mail, MessageCircle, LogOut } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useIsOwner } from '../lib/useIsOwner';
import ConnectedAccountsSection from '../components/ConnectedAccountsSection';

export default function Profile() {
  const navigate = useNavigate();
  const isOwner = useIsOwner();
  // AppShell calls fetchInitialData on load, so the store's accounts
  // are populated by the time Profile renders.
  const { accounts, connectPlatform, connectInstagramDirect, disconnectAccount } = useStore();

  // Connected-account count at the top (v1.5.0, #8). Mirrors the
  // section's rule: TikTok / Instagram / Facebook Reels rows count only
  // when they have a real token (hasToken); a bare placeholder row
  // (mid-OAuth) does not count.
  const connectedAccounts = accounts.filter((a) => {
    if (a.platform === 'tiktok' || a.platform === 'instagram' || a.platform === 'facebook_reels') return !!a.hasToken;
    return true;
  });
  const connectedCount = connectedAccounts.length;
  const connectedByPlatform = connectedAccounts.reduce<Record<string, number>>((acc, a) => {
    acc[a.platform] = (acc[a.platform] || 0) + 1;
    return acc;
  }, {});

  const [email, setEmail] = useState<string | null>(null);
  const [whatsapp, setWhatsapp] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // DEF-12: reload key for the Retry button below.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    // DEF-12: the fetch had no timeout — on a cold-starting trial machine
    // it could hang forever and the card stuck on "Loading…". 8 s matches
    // fetchInitialData's timeout; a hung load now errors with a Retry.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    async function load() {
      try {
        const res = await fetch('/api/auth/me', { credentials: 'same-origin', signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = await res.json();
        setEmail(typeof body?.email === 'string' ? body.email : null);
        setWhatsapp(typeof body?.whatsapp === 'string' ? body.whatsapp : null);
      } catch (e: any) {
        if (e?.name === 'AbortError') setError('Profile took too long to load (server may be waking up). Please try again.');
        else setError('Could not load your profile. Please try again.');
      } finally {
        clearTimeout(timer);
        setLoading(false);
      }
    }
    load();
    return () => { clearTimeout(timer); controller.abort(); };
  }, [reloadKey]);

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
          Your account details.
        </p>
      </div>

      {error && (
        <p className="text-xs font-bold text-rose-700 bg-rose-100 border-2 border-rose-300 rounded-lg px-3 py-2">
          {error}{' '}
          {/* DEF-12: retry without a full page reload. */}
          <button type="button" onClick={() => { setError(''); setLoading(true); setReloadKey((k) => k + 1); }} className="underline font-black">Retry</button>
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
                <p className="text-sm font-black text-neo-text">{isOwner ? 'Owner' : 'Tester'}</p>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Connected accounts summary (v1.5.0, #8): the section moved
          here from Settings; the count lives at the top of Profile. */}
      <div
        className="bg-neo-surface border-3 border-neo-border rounded-lg p-6"
        style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
      >
        <p className="text-lg font-black text-neo-text">
          {connectedCount} account{connectedCount === 1 ? '' : 's'} connected
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {(['youtube', 'tiktok', 'instagram', 'facebook_reels'] as const).map((p) => {
            const n = connectedByPlatform[p] || 0;
            const label = p === 'facebook_reels' ? 'Facebook Reels' : p === 'youtube' ? 'YouTube' : p === 'tiktok' ? 'TikTok' : 'Instagram';
            return (
              <span key={p} className="px-3 py-1 rounded-lg border-2 border-neo-border bg-neo-bg text-[11px] font-black text-neo-text/80">
                {label}: {n}
              </span>
            );
          })}
        </div>
      </div>

      <ConnectedAccountsSection
        accounts={accounts}
        connectPlatform={connectPlatform}
        connectInstagramDirect={connectInstagramDirect}
        disconnectAccount={disconnectAccount}
      />

      {/* Change Password moved to Settings → Security (batch 3, #5) —
          Profile no longer shows the form. */}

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
