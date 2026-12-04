/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Instagram, Check, Loader2, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from './ui/Modal';
import SafeImg from './SafeImg';
import { cn } from '../lib/utils';

/**
 * InstagramAccountSelectionModal
 *
 * Renders the manual account selection step of the legacy Instagram OAuth
 * flow (Facebook Login path, v1.5.0 #7). The OAuth callback at
 * /api/auth/instagram/callback stashes the linked Instagram accounts
 * server-side under a one-shot token when more than one is returned by
 * Meta — the user is then redirected to
 * /app/accounts?instagram_select_account=<token>, which ConnectedAccounts
 * surfaces by mounting this modal with the token.
 *
 * Responsibilities:
 *   - Fetch the redacted account list (id + username + profile picture +
 *     Page name only) via GET /api/auth/instagram/pending/:token
 *   - Let the user pick exactly one account
 *   - Finalize the connection via POST /api/auth/instagram/finalize
 *   - Refresh the parent Accounts state on success so the
 *     connected_accounts row appears immediately without a hard reload.
 *
 * The modal does NOT handle Page access tokens — those stay server-side.
 * The direct "Login with Instagram" path is a separate flow and never
 * opens this modal.
 */

interface InstagramAccountOption {
  id: string;
  username: string;
  profilePictureUrl?: string | null;
  pageId: string;
  pageName: string;
}

interface InstagramAccountSelectionModalProps {
  /** Selection token issued by the OAuth callback. */
  token: string;
  isOpen: boolean;
  /** Called when the user dismisses the modal without finalizing. */
  onClose: () => void;
  /** Called after a successful finalize so the parent can refresh accounts. */
  onConnected: (info: { accountId: string; accountName: string }) => void;
}

export default function InstagramAccountSelectionModal({
  token,
  isOpen,
  onClose,
  onConnected,
}: InstagramAccountSelectionModalProps) {
  const [accounts, setAccounts] = useState<InstagramAccountOption[]>([]);
  const [userName, setUserName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fetch the pending accounts list whenever the modal opens with a fresh
  // token. Cancelled flag protects against state writes after unmount or
  // after the token is replaced (e.g. user reopens OAuth).
  useEffect(() => {
    if (!isOpen || !token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setAccounts([]);
    setUserName(null);
    setSelectedId(null);

    fetch(`/api/auth/instagram/pending/${encodeURIComponent(token)}`)
      .then(async (res) => {
        if (!res.ok) {
          let message = `HTTP ${res.status}`;
          try {
            const body = await res.json();
            if (body?.error) message = body.error;
          } catch {
            /* ignore parse error */
          }
          throw new Error(message);
        }
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        const list: InstagramAccountOption[] = Array.isArray(data?.accounts)
          ? data.accounts
              .filter((a: any) => a && typeof a.id === 'string')
              .map((a: any) => ({
                id: String(a.id),
                username: typeof a.username === 'string' && a.username ? a.username : 'Instagram Account',
                profilePictureUrl: typeof a.profilePictureUrl === 'string' ? a.profilePictureUrl : null,
                pageId: typeof a.pageId === 'string' ? a.pageId : '',
                pageName: typeof a.pageName === 'string' && a.pageName ? a.pageName : 'Facebook Page',
              }))
          : [];
        setAccounts(list);
        // Name of the Facebook login that owns these Pages (may be null
        // when the /me lookup failed server-side — display-only, never
        // blocks the flow).
        if (typeof data?.userName === 'string' && data.userName) {
          setUserName(data.userName);
        }
        // Pre-select the first account so the primary action is always
        // enabled — the user can change the selection before confirming.
        if (list.length > 0) setSelectedId(list[0].id);
      })
      .catch((e: any) => {
        if (cancelled) return;
        setError(e?.message || 'Failed to load Instagram accounts');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, token]);

  const handleConfirm = async () => {
    if (!selectedId || submitting) return;
    const selectedAccount = accounts.find((a) => a.id === selectedId);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/instagram/finalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, accountId: selectedId }),
      });
      if (!res.ok) {
        let message = `HTTP ${res.status}`;
        try {
          const body = await res.json();
          if (body?.error) message = body.error;
        } catch {
          /* ignore parse error */
        }
        throw new Error(message);
      }
      const body = await res.json();
      const accountName: string = body?.accountName || (selectedAccount ? `@${selectedAccount.username}` : 'Instagram Account');
      const accountId: string = body?.accountId || selectedId;
      toast.success(`Connected Instagram to ${accountName}`);
      onConnected({ accountId, accountName });
      onClose();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to connect selected Instagram account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? () => {} : onClose}
      title="Select Instagram Account"
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg border-2 border-neo-border bg-pink-200 text-pink-700 shrink-0">
            <Instagram size={20} />
          </div>
          <div className="text-sm text-neo-text/80 leading-relaxed">
            <p className="font-bold text-neo-text mb-1">Choose an Instagram account to connect</p>
            {userName && (
              <p className="text-[12px] font-bold text-neo-text mb-1">
                Login sebagai: <span className="text-pink-700">{userName}</span>
              </p>
            )}
            <p className="text-neo-text/60">
              Multiple Instagram accounts are linked to your Facebook
              Pages. Pick the one you want ClipForge to publish Reels
              through. Only that account will be connected.
            </p>
          </div>
        </div>

        {loading && (
          <div className="flex items-center justify-center gap-3 py-10 text-neo-text/60">
            <Loader2 size={18} className="animate-spin" />
            <span className="text-sm font-bold uppercase tracking-widest">Loading accounts…</span>
          </div>
        )}

        {!loading && error && (
          <div className="bg-rose-100 border-2 border-rose-400 rounded-lg p-4 flex items-start gap-3">
            <AlertTriangle className="text-rose-600 shrink-0 mt-0.5" size={16} />
            <div className="text-sm text-rose-700 font-medium leading-relaxed">
              <p className="font-bold mb-1">Could not load Instagram accounts</p>
              <p className="text-[12px] text-rose-700/90 break-words">{error}</p>
              <p className="text-[11px] text-rose-700/70 mt-2">
                Close this dialog and click "Connect" on Instagram in
                Connected Accounts to restart the OAuth flow.
              </p>
            </div>
          </div>
        )}

        {!loading && !error && accounts.length === 0 && (
          <div className="bg-neo-bg border-2 border-neo-border rounded-lg p-4 text-sm text-neo-text/70 font-medium">
            No Instagram accounts were returned. Please reconnect Instagram.
          </div>
        )}

        {!loading && !error && accounts.length > 0 && (
          <div
            role="radiogroup"
            aria-label="Instagram accounts"
            className="space-y-2 max-h-[320px] overflow-y-auto pr-1"
          >
            {accounts.map((account) => {
              const isSelected = selectedId === account.id;
              return (
                <button
                  key={account.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={submitting}
                  onClick={() => setSelectedId(account.id)}
                  className={cn(
                    'w-full flex items-center gap-3 p-4 rounded-lg border-2 transition-all text-left',
                    isSelected
                      ? 'bg-pink-100 border-pink-500 text-neo-text'
                      : 'bg-neo-bg border-neo-border text-neo-text/80 hover:bg-brand-lime/10',
                    submitting && 'opacity-60 cursor-not-allowed'
                  )}
                  style={isSelected ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
                >
                  <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-neo-border shrink-0 bg-pink-200 flex items-center justify-center">
                    {account.profilePictureUrl ? (
                      <SafeImg
                        src={account.profilePictureUrl}
                        alt={`@${account.username}`}
                        className="w-full h-full object-cover"
                        fallback={
                          <span className="text-pink-700 flex items-center justify-center w-full h-full">
                            <Instagram size={18} />
                          </span>
                        }
                      />
                    ) : (
                      <span className="text-pink-700">
                        <Instagram size={18} />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-black text-sm truncate">@{account.username}</p>
                    <p className="text-[11px] font-medium text-neo-text/50 truncate">
                      via Page: {account.pageName}
                    </p>
                  </div>
                  {isSelected && (
                    <div className="p-1 rounded-md border-2 border-pink-500 bg-pink-500 text-white shrink-0">
                      <Check size={14} strokeWidth={3} />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex gap-3 pt-2 border-t-2 border-neo-border">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="flex-1 py-3 bg-neo-bg hover:bg-neo-bg/80 text-neo-text font-black rounded-lg border-3 border-neo-border transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!selectedId || submitting || !!error || accounts.length === 0}
            className="flex-1 py-3 bg-brand-yellow text-neo-text font-black rounded-lg border-3 border-neo-border transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Connecting…
              </>
            ) : (
              <>
                <Instagram size={16} />
                Connect Selected Account
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
