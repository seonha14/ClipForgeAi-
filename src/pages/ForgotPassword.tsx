/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Loader2, MailCheck, AlertTriangle, ArrowLeft } from 'lucide-react';

/**
 * ForgotPassword (v1.5.0, #9; revised v1.6.1, #11)
 *
 * Public page at /forgot-password. The user enters their email; the
 * server sends a reset link via Resend when the address is registered.
 * When it is NOT registered the server now answers
 * { ok: true, registered: false } and this page shows a red
 * "not registered" alert instead of the green generic message —
 * revision batch 2 (#11, owner decision 2026-12-04): the owner wants
 * the user told. That makes user enumeration possible; the owner
 * accepted the trade-off for this closed app. The reset link is
 * single-use and expires after 1 hour.
 */
export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [notRegistered, setNotRegistered] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    setNotRegistered(false);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        let message = '';
        try {
          const body = await res.json();
          if (body?.error) message = body.error;
        } catch {
          /* ignore parse error */
        }
        throw new Error(message || `HTTP ${res.status}`);
      }
      // Batch 2 (#11): the server distinguishes registered from
      // unregistered addresses. A missing `registered` field (e.g. an
      // old server, or an unverifiable request) falls back to the
      // generic green message.
      const data = await res.json().catch(() => ({}));
      if (data?.registered === false) {
        setNotRegistered(true);
      } else {
        setSent(true);
      }
    } catch (e: any) {
      setError(e?.message || 'Could not send the reset link. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-neo-bg flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-8" style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg border-2 border-neo-border bg-brand-yellow text-neo-text">
              <KeyRound size={20} />
            </div>
            <h1 className="text-xl font-black text-neo-text">Forgot password</h1>
          </div>
          <p className="text-xs text-neo-text/60 font-medium mb-6">
            Enter the email you log in with. We will send you a link to reset your password.
          </p>

          {sent ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 bg-emerald-100 border-2 border-emerald-400 rounded-lg p-4">
                <MailCheck size={18} className="text-emerald-700 shrink-0 mt-0.5" />
                <p className="text-sm font-bold text-emerald-800 leading-relaxed">
                  If an account exists for that email, a reset link is on its way.
                  The link expires in 1 hour and can only be used once.
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 text-sm font-black text-neo-text hover:underline"
              >
                <ArrowLeft size={16} /> Back to login
              </Link>
            </div>
          ) : notRegistered ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 bg-rose-100 border-2 border-rose-400 rounded-lg p-4">
                <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
                <p className="text-sm font-bold text-rose-700 leading-relaxed">
                  No account is registered with that email. Check the spelling,
                  or ask the admin to create an account for you.
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 text-sm font-black text-neo-text hover:underline"
              >
                <ArrowLeft size={16} /> Back to login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="forgot-email" className="text-[11px] font-black uppercase tracking-wider text-neo-text/60">
                  Email
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-4 py-3 bg-neo-bg border-2 border-neo-border rounded-lg text-sm font-bold text-neo-text placeholder:text-neo-text/40 focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                />
              </div>
              {error && (
                <p className="text-xs font-bold text-rose-700 bg-rose-100 border-2 border-rose-300 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-brand-yellow text-neo-text font-black rounded-lg border-3 border-neo-border hover:translate-y-[-2px] active:translate-y-[1px] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              >
                {submitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Sending…
                  </>
                ) : (
                  'Send reset link'
                )}
              </button>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 text-sm font-black text-neo-text hover:underline"
              >
                <ArrowLeft size={16} /> Back to login
              </Link>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
