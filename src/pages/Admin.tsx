/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AdminWok Dashboard v1. Overview for the owner: registered users
 * (app_users), connected social accounts (connected_accounts) and the
 * latest audit_log entries — all from GET /api/adminwok/overview. The
 * owner can also create tester accounts here (POST /api/adminwok/users,
 * v1.5.0 #10) — that is the ONLY way to create accounts now that public
 * self-registration is hidden. Testers can only log in; they see only
 * their own data.
 *
 * OWNER-ONLY: the route renders for the owner session only. On load the
 * page checks GET /api/auth/me (is_owner) and redirects non-owners to
 * /app; a 403 from /api/adminwok/overview redirects too. The menu entries
 * (sidebar + Settings card) are hidden for non-owners via useIsOwner, but
 * hiding is cosmetic only — route + API are the real guards.
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Users, UserCheck, Link2, Activity } from 'lucide-react';
import { useStore } from '../store/useStore';
import { QuotaMonitor } from '../components/QuotaMonitor';

interface AdminUser {
  id: string;
  email: string | null;
  whatsapp: string | null;
  email_verified: boolean | null;
  created_at: string | null;
  /** 'owner' for the OWNER_EMAIL identity, 'tester' otherwise (v1.5.0, #10). */
  role?: string;
}

interface AdminAccount {
  id: string;
  platform: string;
  account_name: string | null;
  status: string | null;
  created_at: string | null;
}

interface AuditEntry {
  id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  success: boolean | null;
  created_at: string | null;
}

interface AdminOverview {
  counts: {
    totalUsers: number;
    verifiedUsers: number;
    totalAccounts: number;
    accountsByPlatform: Record<string, number>;
  };
  users: AdminUser[];
  accounts: AdminAccount[];
  recentActivity: AuditEntry[];
}

const PLATFORM_LABELS: Record<string, string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  facebook_reels: 'Facebook Reels',
};

function formatDate(value: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function Admin() {
  const navigate = useNavigate();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create tester account form (v1.5.0, #10): owner-only. The new
  // account is created verified (the owner vouches for the address) and
  // can log in immediately; it can change its password from Profile.
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newWhatsapp, setNewWhatsapp] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createSuccess, setCreateSuccess] = useState('');

  // YouTube Quota lives here now (moved off the user Dashboard in v1.4.3):
  // quotaStatus only populates when fetchQuotaStatus runs, and the card
  // renders nothing until then.
  const fetchQuotaStatus = useStore((s) => s.fetchQuotaStatus);
  useEffect(() => {
    fetchQuotaStatus();
  }, [fetchQuotaStatus]);

  useEffect(() => {
    async function load() {
      try {
        // Owner gate (route-level): only the owner session renders this
        // page. Non-owner sessions go back to /app; the API enforces the
        // same rule with 403, so a 403 here redirects too.
        const meRes = await fetch('/api/auth/me', { credentials: 'same-origin' });
        const me = meRes.ok ? await meRes.json() : null;
        if (!me || me.is_owner !== true) {
          navigate('/app', { replace: true });
          return;
        }
        const res = await fetch('/api/adminwok/overview', { credentials: 'same-origin' });
        if (res.status === 403) {
          navigate('/app', { replace: true });
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setData(await res.json());
      } catch {
        setError('Could not load the AdminWok overview. Please try again.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [navigate]);

  async function onCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (creating) return;
    setCreateError('');
    setCreateSuccess('');
    if (newPassword.length < 8) {
      setCreateError('Password must be at least 8 characters.');
      return;
    }
    setCreating(true);
    try {
      const res = await fetch('/api/adminwok/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: newEmail, password: newPassword, whatsapp: newWhatsapp || undefined }),
      });
      let message = '';
      try {
        const body = await res.json();
        if (body?.error) message = body.error;
      } catch {
        /* ignore parse error */
      }
      if (!res.ok) throw new Error(message || `HTTP ${res.status}`);
      setCreateSuccess(`Tester account created for ${newEmail}. They can log in immediately.`);
      setNewEmail('');
      setNewPassword('');
      setNewWhatsapp('');
      const overviewRes = await fetch('/api/adminwok/overview', { credentials: 'same-origin' });
      if (overviewRes.ok) setData(await overviewRes.json());
    } catch (err: any) {
      setCreateError(err?.message || 'Could not create the account.');
    } finally {
      setCreating(false);
    }
  }

  const counts = data?.counts;
  const byPlatform = counts?.accountsByPlatform || {};

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="text-2xl font-black text-neo-text flex items-center gap-3">
          <ShieldCheck size={24} /> AdminWok
        </h1>
        <p className="text-xs text-neo-text/60 font-medium mt-1">
          Registered users, connected accounts and recent activity.
        </p>
      </div>

      {error && (
        <p className="text-xs font-bold text-rose-700 bg-rose-100 border-2 border-rose-300 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm font-bold text-neo-text/60">Loading…</p>
      ) : data ? (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              className="bg-neo-surface border-3 border-neo-border rounded-lg p-5"
              style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
            >
              <div className="flex items-center gap-2 text-neo-text/60">
                <Users size={16} />
                <p className="text-[10px] font-black uppercase tracking-[0.2em]">Total Users</p>
              </div>
              <p className="text-3xl font-black text-neo-text mt-2">{counts?.totalUsers ?? 0}</p>
            </div>
            <div
              className="bg-neo-surface border-3 border-neo-border rounded-lg p-5"
              style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
            >
              <div className="flex items-center gap-2 text-neo-text/60">
                <UserCheck size={16} />
                <p className="text-[10px] font-black uppercase tracking-[0.2em]">Verified Users</p>
              </div>
              <p className="text-3xl font-black text-neo-text mt-2">{counts?.verifiedUsers ?? 0}</p>
            </div>
            <div
              className="bg-neo-surface border-3 border-neo-border rounded-lg p-5"
              style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
            >
              <div className="flex items-center gap-2 text-neo-text/60">
                <Link2 size={16} />
                <p className="text-[10px] font-black uppercase tracking-[0.2em]">Connected Accounts</p>
              </div>
              <p className="text-3xl font-black text-neo-text mt-2">{counts?.totalAccounts ?? 0}</p>
              <p className="text-[11px] font-bold text-neo-text/60 mt-1">
                YouTube {byPlatform.youtube ?? 0} · TikTok {byPlatform.tiktok ?? 0} · Instagram {byPlatform.instagram ?? 0} · Facebook {byPlatform.facebook_reels ?? 0}
              </p>
            </div>
          </div>

          {/* YouTube Quota — admin-only view (moved from the user Dashboard in v1.4.3) */}
          <QuotaMonitor />

          {/* Create tester account (v1.5.0, #10): the only way to create
              accounts now that public self-registration is hidden. */}
          <div
            className="bg-neo-surface border-3 border-neo-border rounded-lg p-6 sm:p-8"
            style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          >
            <h2 className="text-lg font-black text-neo-text mb-1">Create tester account</h2>
            <p className="text-xs text-neo-text/60 font-medium mb-4">
              Testers can log in and use the app; they see only their own data. The account is created verified — no email confirmation needed.
            </p>
            <form onSubmit={onCreateUser} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="admin-new-email" className="text-[11px] font-black uppercase tracking-wider text-neo-text/60">
                    Email
                  </label>
                  <input
                    id="admin-new-email"
                    type="email"
                    autoComplete="off"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-neo-bg border-2 border-neo-border rounded-lg text-sm font-bold text-neo-text placeholder:text-neo-text/40 focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                  />
                </div>
                <div>
                  <label htmlFor="admin-new-password" className="text-[11px] font-black uppercase tracking-wider text-neo-text/60">
                    Password
                  </label>
                  <input
                    id="admin-new-password"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={8}
                    className="w-full px-3 py-2 bg-neo-bg border-2 border-neo-border rounded-lg text-sm font-bold text-neo-text placeholder:text-neo-text/40 focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                  />
                </div>
                <div>
                  <label htmlFor="admin-new-whatsapp" className="text-[11px] font-black uppercase tracking-wider text-neo-text/60">
                    WhatsApp (optional)
                  </label>
                  <input
                    id="admin-new-whatsapp"
                    type="tel"
                    autoComplete="off"
                    value={newWhatsapp}
                    onChange={(e) => setNewWhatsapp(e.target.value)}
                    className="w-full px-3 py-2 bg-neo-bg border-2 border-neo-border rounded-lg text-sm font-bold text-neo-text placeholder:text-neo-text/40 focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                  />
                </div>
              </div>
              <p className="text-[11px] text-neo-text/50 font-medium">
                Password policy: at least 8 characters, with an uppercase letter, a lowercase letter, a number and a symbol.
              </p>
              {createError && (
                <p className="text-xs font-bold text-rose-700 bg-rose-100 border-2 border-rose-300 rounded-lg px-3 py-2">
                  {createError}
                </p>
              )}
              {createSuccess && (
                <p className="text-xs font-bold text-emerald-800 bg-emerald-100 border-2 border-emerald-300 rounded-lg px-3 py-2">
                  {createSuccess}
                </p>
              )}
              <button
                type="submit"
                disabled={creating}
                className="px-5 py-2.5 bg-brand-yellow text-neo-text text-sm font-black rounded-lg border-3 border-neo-border hover:translate-y-[-2px] active:translate-y-[1px] transition-all disabled:opacity-50"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              >
                {creating ? 'Creating…' : 'Create tester account'}
              </button>
            </form>
          </div>

          {/* Users table */}
          <div
            className="bg-neo-surface border-3 border-neo-border rounded-lg p-6 sm:p-8"
            style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          >
            <h2 className="text-lg font-black text-neo-text mb-4">Users</h2>
            {data.users.length === 0 ? (
              <p className="text-sm font-bold text-neo-text/60">No registered users yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-[10px] font-black uppercase tracking-[0.15em] text-neo-text/60 border-b-2 border-neo-border">
                      <th className="py-2 pr-4">Email</th>
                      <th className="py-2 pr-4">WhatsApp</th>
                      <th className="py-2 pr-4">Verified</th>
                      <th className="py-2 pr-4">Joined</th>
                      <th className="py-2">Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.users.map((u) => (
                      <tr key={u.id} className="border-b border-neo-border/20 last:border-0">
                        <td className="py-3 pr-4 font-bold text-neo-text break-all">{u.email || '—'}</td>
                        <td className="py-3 pr-4 font-medium text-neo-text/80">{u.whatsapp || '—'}</td>
                        <td className="py-3 pr-4">
                          {u.email_verified === true ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border-2 border-neo-border bg-brand-lime/40 text-neo-text">
                              Verified
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border-2 border-neo-border bg-brand-orange/30 text-neo-text">
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 font-medium text-neo-text/80 whitespace-nowrap">{formatDate(u.created_at)}</td>
                        <td className="py-3 font-black text-neo-text">{u.role === 'owner' ? 'Owner' : 'Tester'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Connected accounts table */}
          <div
            className="bg-neo-surface border-3 border-neo-border rounded-lg p-6 sm:p-8"
            style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          >
            <h2 className="text-lg font-black text-neo-text mb-4">Connected Accounts</h2>
            {data.accounts.length === 0 ? (
              <p className="text-sm font-bold text-neo-text/60">
                No accounts connected yet. Connect one from the Connected Accounts page.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-[10px] font-black uppercase tracking-[0.15em] text-neo-text/60 border-b-2 border-neo-border">
                      <th className="py-2 pr-4">Platform</th>
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2">Connected</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.accounts.map((a) => (
                      <tr key={a.id} className="border-b border-neo-border/20 last:border-0">
                        <td className="py-3 pr-4 font-black text-neo-text whitespace-nowrap">
                          {PLATFORM_LABELS[a.platform] || a.platform}
                        </td>
                        <td className="py-3 pr-4 font-bold text-neo-text break-all">{a.account_name || '—'}</td>
                        <td className="py-3 pr-4">
                          {a.status === 'active' ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border-2 border-neo-border bg-brand-lime/40 text-neo-text">
                              Active
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border-2 border-neo-border bg-neo-bg text-neo-text/60">
                              {a.status || 'Unknown'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 font-medium text-neo-text/80 whitespace-nowrap">{formatDate(a.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent activity */}
          <div
            className="bg-neo-surface border-3 border-neo-border rounded-lg p-6 sm:p-8"
            style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          >
            <h2 className="text-lg font-black text-neo-text mb-4 flex items-center gap-2">
              <Activity size={18} /> Recent Activity
            </h2>
            {data.recentActivity.length === 0 ? (
              <p className="text-sm font-bold text-neo-text/60">
                No activity recorded yet. Logins, connects and publishes will show up here.
              </p>
            ) : (
              <ul className="space-y-3">
                {data.recentActivity.map((e) => (
                  <li key={e.id} className="flex items-start justify-between gap-4 border-b border-neo-border/20 last:border-0 pb-3 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-sm font-black text-neo-text break-all">{e.action}</p>
                      <p className="text-[11px] font-medium text-neo-text/60">
                        {e.target_type ? `${e.target_type} · ` : ''}
                        {formatDate(e.created_at)}
                      </p>
                    </div>
                    {e.success === false ? (
                      <span className="shrink-0 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border-2 border-neo-border bg-rose-300 text-neo-text">
                        Failed
                      </span>
                    ) : (
                      <span className="shrink-0 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border-2 border-neo-border bg-brand-lime/40 text-neo-text">
                        OK
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
