/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Lock, Loader2, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import PasswordField from './PasswordField';

/**
 * ChangePasswordForm (v1.5.0, #10; v1.7.0, #5: email-verified two-step)
 *
 * Logged-in users change their own password from the Settings page
 * (Security section — moved here from Profile in v1.7.0). Posts to
 * POST /api/auth/change-password with the current + new password; the
 * server verifies the current password, enforces the Secure SDLC policy
 * (min 8 chars, upper + lower + digit + symbol), then emails a
 * single-use confirmation link (1h) to the REGISTERED account email —
 * the password only changes after the link is clicked. The form never
 * says whether the current password was wrong vs anything else beyond
 * the server's message.
 */
export default function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      let message = '';
      try {
        const body = await res.json();
        if (body?.error) message = body.error;
      } catch {
        /* ignore parse error */
      }
      if (!res.ok) throw new Error(message || `HTTP ${res.status}`);
      toast.success('Confirmation link sent — check your email');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setDone(true);
    } catch (e: any) {
      toast.error(e?.message || 'Could not change the password');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full px-4 py-3 bg-neo-bg border-2 border-neo-border rounded-lg text-sm font-bold text-neo-text placeholder:text-neo-text/40 focus:outline-none focus:ring-2 focus:ring-brand-yellow';

  return (
    <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-8" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
      <h3 className="text-xl font-black text-neo-text mb-2 border-b-2 border-neo-border pb-4 flex items-center gap-2">
        <Lock size={18} /> Change Password
      </h3>
      <p className="text-xs text-neo-text/60 font-medium mb-6">
        At least 8 characters, with an uppercase letter, a lowercase letter, a number and a symbol.
        For your security, we email a confirmation link to your registered address — your password
        only changes after you click it.
      </p>
      {done && (
        <div className="flex items-start gap-2 bg-emerald-100 border-2 border-emerald-400 rounded-lg px-4 py-3 mb-4">
          <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
          <p className="text-sm font-bold text-emerald-800">Check your email — we sent a confirmation link to your registered address. Your password changes only after you click it (link expires in 1 hour).</p>
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="change-current-password" className="text-[11px] font-black uppercase tracking-wider text-neo-text/60">
            Current password
          </label>
          <PasswordField
            id="change-current-password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={setCurrentPassword}
            required
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="change-new-password" className="text-[11px] font-black uppercase tracking-wider text-neo-text/60">
            New password
          </label>
          <PasswordField
            id="change-new-password"
            autoComplete="new-password"
            value={newPassword}
            onChange={setNewPassword}
            required
            minLength={8}
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="change-confirm-password" className="text-[11px] font-black uppercase tracking-wider text-neo-text/60">
            Confirm new password
          </label>
          <PasswordField
            id="change-confirm-password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            required
            minLength={8}
            className={inputCls}
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto px-6 py-3 bg-brand-yellow text-neo-text font-black rounded-lg border-3 border-neo-border hover:translate-y-[-2px] active:translate-y-[1px] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
        >
          {submitting ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Sending…
            </>
          ) : (
            'Send confirmation email'
          )}
        </button>
      </form>
    </div>
  );
}
