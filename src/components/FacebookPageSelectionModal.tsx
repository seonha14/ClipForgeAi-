/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Facebook, Check, Loader2, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from './ui/Modal';
import { cn } from '../lib/utils';

/**
 * FacebookPageSelectionModal
 *
 * Renders the manual Page selection step of the Facebook Reels OAuth flow
 * (PR #40). The OAuth callback at /api/auth/facebook-reels/callback stashes
 * the operator's available Pages server-side under a one-shot token when
 * more than one Page is returned by Meta — the user is then redirected to
 * /settings?facebook_reels_select_page=<token>, which Settings.tsx surfaces
 * by mounting this modal with the token.
 *
 * Responsibilities:
 *   - Fetch the redacted Page list (id + name only) via
 *     GET /api/auth/facebook-reels/pending/:token
 *   - Let the user pick exactly one Page
 *   - Finalize the connection via POST /api/auth/facebook-reels/finalize
 *   - Refresh the parent Settings/Accounts state on success so the
 *     connected_accounts row appears immediately without a hard reload.
 *
 * The modal does NOT handle Page access tokens — those stay server-side.
 */

interface FacebookPage {
  id: string;
  name: string;
}

interface FacebookPageSelectionModalProps {
  /** Selection token issued by the OAuth callback. */
  token: string;
  isOpen: boolean;
  /** Called when the user dismisses the modal without finalizing. */
  onClose: () => void;
  /** Called after a successful finalize so the parent can refresh accounts. */
  onConnected: (info: { pageId: string; pageName: string }) => void;
}

export default function FacebookPageSelectionModal({
  token,
  isOpen,
  onClose,
  onConnected,
}: FacebookPageSelectionModalProps) {
  const [pages, setPages] = useState<FacebookPage[]>([]);
  const [userName, setUserName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fetch the pending Pages list whenever the modal opens with a fresh
  // token. Cancelled flag protects against state writes after unmount or
  // after the token is replaced (e.g. user reopens OAuth).
  useEffect(() => {
    if (!isOpen || !token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPages([]);
    setUserName(null);
    setSelectedId(null);

    fetch(`/api/auth/facebook-reels/pending/${encodeURIComponent(token)}`)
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
        const list: FacebookPage[] = Array.isArray(data?.pages)
          ? data.pages
              .filter((p: any) => p && typeof p.id === 'string')
              .map((p: any) => ({
                id: String(p.id),
                name: typeof p.name === 'string' && p.name ? p.name : 'Facebook Page',
              }))
          : [];
        setPages(list);
        // Name of the Facebook login that owns these Pages (may be null
        // when the /me lookup failed server-side — display-only, never
        // blocks the flow).
        if (typeof data?.userName === 'string' && data.userName) {
          setUserName(data.userName);
        }
        // Pre-select the first Page so the primary action is always
        // enabled — the user can change the selection before confirming.
        if (list.length > 0) setSelectedId(list[0].id);
      })
      .catch((e: any) => {
        if (cancelled) return;
        setError(e?.message || 'Failed to load Facebook Pages');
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
    const selectedPage = pages.find((p) => p.id === selectedId);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/facebook-reels/finalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, pageId: selectedId }),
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
      const pageName: string = body?.pageName || selectedPage?.name || 'Facebook Page';
      const pageId: string = body?.pageId || selectedId;
      toast.success(`Connected Facebook Reels to ${pageName}`);
      onConnected({ pageId, pageName });
      onClose();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to connect selected Facebook Page');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? () => {} : onClose}
      title="Select Facebook Page for Reels"
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg border-2 border-neo-border bg-blue-200 text-blue-700 shrink-0">
            <Facebook size={20} />
          </div>
          <div className="text-sm text-neo-text/80 leading-relaxed">
            <p className="font-bold text-neo-text mb-1">Choose a Page to publish to</p>
            {userName && (
              <p className="text-[12px] font-bold text-neo-text mb-1">
                Login sebagai: <span className="text-blue-700">{userName}</span>
              </p>
            )}
            <p className="text-neo-text/60">
              Multiple Facebook Pages are linked to this account. Pick the
              one you want ClipForge to publish Facebook Reels through.
              Only that Page will be connected — Instagram and other
              integrations are unaffected. Note: Facebook Reels can only
              publish to a Page, never to a personal profile — that is a
              Meta limit, not a ClipForge choice.
            </p>
          </div>
        </div>

        {loading && (
          <div className="flex items-center justify-center gap-3 py-10 text-neo-text/60">
            <Loader2 size={18} className="animate-spin" />
            <span className="text-sm font-bold uppercase tracking-widest">Loading Pages…</span>
          </div>
        )}

        {!loading && error && (
          <div className="bg-rose-100 border-2 border-rose-400 rounded-lg p-4 flex items-start gap-3">
            <AlertTriangle className="text-rose-600 shrink-0 mt-0.5" size={16} />
            <div className="text-sm text-rose-700 font-medium leading-relaxed">
              <p className="font-bold mb-1">Could not load Facebook Pages</p>
              <p className="text-[12px] text-rose-700/90 break-words">{error}</p>
              <p className="text-[11px] text-rose-700/70 mt-2">
                Close this dialog and click "Connect" on Facebook Reels in
                Connected Accounts to restart the OAuth flow.
              </p>
            </div>
          </div>
        )}

        {!loading && !error && pages.length === 0 && (
          <div className="bg-neo-bg border-2 border-neo-border rounded-lg p-4 text-sm text-neo-text/70 font-medium">
            No Facebook Pages were returned. Please reconnect Facebook Reels.
          </div>
        )}

        {!loading && !error && pages.length > 0 && (
          <div
            role="radiogroup"
            aria-label="Facebook Pages"
            className="space-y-2 max-h-[320px] overflow-y-auto pr-1"
          >
            {pages.map((page) => {
              const isSelected = selectedId === page.id;
              return (
                <button
                  key={page.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={submitting}
                  onClick={() => setSelectedId(page.id)}
                  className={cn(
                    'w-full flex items-center gap-3 p-4 rounded-lg border-2 transition-all text-left',
                    isSelected
                      ? 'bg-blue-100 border-blue-500 text-neo-text'
                      : 'bg-neo-bg border-neo-border text-neo-text/80 hover:bg-brand-lime/10',
                    submitting && 'opacity-60 cursor-not-allowed'
                  )}
                  style={isSelected ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
                >
                  <div
                    className={cn(
                      'p-2 rounded-lg border-2 shrink-0',
                      isSelected
                        ? 'bg-blue-200 border-blue-500 text-blue-700'
                        : 'bg-neo-surface border-neo-border text-neo-text/60'
                    )}
                  >
                    <Facebook size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-black text-sm truncate">{page.name}</p>
                    <p className="text-[10px] font-mono text-neo-text/50 truncate">
                      ID: {page.id}
                    </p>
                  </div>
                  {isSelected && (
                    <div className="p-1 rounded-md border-2 border-blue-500 bg-blue-500 text-white shrink-0">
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
            disabled={!selectedId || submitting || !!error || pages.length === 0}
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
                <Facebook size={16} />
                Connect Selected Page
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
