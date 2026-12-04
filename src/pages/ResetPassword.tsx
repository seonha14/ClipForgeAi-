/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, Loader2, CheckCircle2, AlertTriangle, ArrowLeft } from 'lucide-react';
import PasswordField from '../components/PasswordField';
import AuthFooter from '../components/AuthFooter';

/**
 * ResetPassword (v1.5.0, #9)
 *
 * Public page at /reset-password?token=... — the landing page of the
 * email reset link. Posts the token + new password to
 * POST /api/auth/reset-password; the token is single-use and expires
 * after 1 hour, and the server answers with a generic error for
 * invalid/expired tokens (never revealing whether the email exists).
 * The new password must meet the Secure SDLC policy: min 8 characters,
 * upper + lower + digit + symbol.
 * v1.6.1 (#12a) fixed a field-name mismatch: the client sends
 * `newPassword` and the server used to read only `body.password`, so
 * every reset failed with "Password must be 8-128 characters".
 * v1.6.1 (#12b) added the show/hide eye toggle to both password fields.
 */
export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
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
      setDone(true);
    } catch (e: any) {
      setError(e?.message || 'Could not reset the password. Please try again.');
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
            <h1 className="text-xl font-black text-neo-text">Set a new password</h1>
          </div>
          <p className="text-xs text-neo-text/60 font-medium mb-6">
            At least 8 characters, with an uppercase letter, a lowercase letter, a number and a symbol.
          </p>

          {!token && (
            <div className="flex items-start gap-3 bg-rose-100 border-2 border-rose-400 rounded-lg p-4 mb-4">
              <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
              <p className="text-sm font-bold text-rose-700 leading-relaxed">
                This reset link is missing its token. Open the link from the email again, or request a new one.
              </p>
            </div>
          )}

          {done ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 bg-emerald-100 border-2 border-emerald-400 rounded-lg p-4">
                <CheckCircle2 size={18} className="text-emerald-700 shrink-0 mt-0.5" />
                <p className="text-sm font-bold text-emerald-800 leading-relaxed">
                  Your password was reset. You can log in with the new password now.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/login', { replace: true })}
                className="w-full py-3 bg-brand-yellow text-neo-text font-black rounded-lg border-3 border-neo-border hover:translate-y-[-2px] active:translate-y-[1px] transition-all flex items-center justify-center gap-2"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              >
                Go to login
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="reset-new-password" className="text-[11px] font-black uppercase tracking-wider text-neo-text/60">
                  New password
                </label>
                <PasswordField
                  id="reset-new-password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={setNewPassword}
                  required
                  minLength={8}
                  className="w-full px-4 py-3 bg-neo-bg border-2 border-neo-border rounded-lg text-sm font-bold text-neo-text placeholder:text-neo-text/40 focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                />
              </div>
              <div>
                <label htmlFor="reset-confirm-password" className="text-[11px] font-black uppercase tracking-wider text-neo-text/60">
                  Confirm new password
                </label>
                <PasswordField
                  id="reset-confirm-password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  required
                  minLength={8}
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
                disabled={submitting || !token}
                className="w-full py-3 bg-brand-yellow text-neo-text font-black rounded-lg border-3 border-neo-border hover:translate-y-[-2px] active:translate-y-[1px] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              >
                {submitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Resetting…
                  </>
                ) : (
                  'Reset password'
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
        <AuthFooter />
      </div>
    </div>
  );
}
