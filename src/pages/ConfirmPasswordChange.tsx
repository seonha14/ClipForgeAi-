/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, Loader2, CheckCircle2, AlertTriangle, ArrowLeft } from 'lucide-react';

/**
 * ConfirmPasswordChange (v1.7.0, #5)
 *
 * Public page at /confirm-password-change?token=... — the landing page
 * of the email confirmation link sent by POST /api/auth/change-password.
 * Posts the token to POST /api/auth/change-password/confirm; the token
 * is single-use and expires after 1 hour. The password is only applied
 * when this confirm succeeds — the request step never changes it.
 * The server answers with a generic error for invalid/expired tokens.
 */
export default function ConfirmPasswordChange() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [state, setState] = useState<'verifying' | 'done' | 'error'>('verifying');
  const [error, setError] = useState('');
  const postedRef = useRef(false);

  useEffect(() => {
    // Post exactly once per mount (StrictMode-safe): the token is
    // single-use, so a second POST would fail and flip the UI to error.
    if (postedRef.current) return;
    postedRef.current = true;
    if (!token) {
      setError('This confirmation link is missing its token. Open the link from the email again, or request a password change again from Settings.');
      setState('error');
      return;
    }
    (async () => {
      try {
        const res = await fetch('/api/auth/change-password/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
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
        setState('done');
      } catch (e: any) {
        setError(e?.message || 'Could not confirm the password change. Please try again.');
        setState('error');
      }
    })();
  }, [token]);

  return (
    <div className="min-h-screen bg-neo-bg flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-8" style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg border-2 border-neo-border bg-brand-yellow text-neo-text">
              <KeyRound size={20} />
            </div>
            <h1 className="text-xl font-black text-neo-text">Confirm password change</h1>
          </div>
          <p className="text-xs text-neo-text/60 font-medium mb-6">
            We are confirming the password change you requested from Settings.
          </p>

          {state === 'verifying' && (
            <div className="flex items-center gap-3 bg-neo-bg border-2 border-neo-border rounded-lg p-4">
              <Loader2 size={18} className="animate-spin text-neo-text shrink-0" />
              <p className="text-sm font-bold text-neo-text">Confirming…</p>
            </div>
          )}

          {state === 'done' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 bg-emerald-100 border-2 border-emerald-400 rounded-lg p-4">
                <CheckCircle2 size={18} className="text-emerald-700 shrink-0 mt-0.5" />
                <p className="text-sm font-bold text-emerald-800 leading-relaxed">
                  Your password was changed. You can log in with the new password now.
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
          )}

          {state === 'error' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 bg-rose-100 border-2 border-rose-400 rounded-lg p-4">
                <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
                <p className="text-sm font-bold text-rose-700 leading-relaxed">{error}</p>
              </div>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 text-sm font-black text-neo-text hover:underline"
              >
                <ArrowLeft size={16} /> Back to login
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
