/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Youtube, Music, Instagram, Facebook, Trash2 } from 'lucide-react';
import { cn } from '../lib/utils';
import type { ConnectedAccount, Platform } from '../types';

/**
 * ConnectedAccountsSection
 *
 * The shared "Connected Accounts" card — the per-platform connect /
 * disconnect list (YouTube, TikTok, Instagram incl. the direct-login
 * door, Facebook Reels), with per-platform account rows and READY
 * badges. Rendered from the Profile page since v1.5.0 (#8); the
 * /app/accounts page (ConnectedAccounts.tsx) is a SEPARATE, richer page
 * and is untouched. Settings no longer shows this section.
 *
 * The copy is verbatim from the old Settings section — only the wrapper
 * changed (a component with props instead of reading the store
 * directly), so the behaviour is identical wherever it is rendered.
 */
interface ConnectedAccountsSectionProps {
  accounts: ConnectedAccount[];
  connectPlatform: (platform: Platform) => void;
  connectInstagramDirect: () => void;
  disconnectAccount: (id: string, platform?: Platform) => Promise<void>;
}

export default function ConnectedAccountsSection({
  accounts,
  connectPlatform,
  connectInstagramDirect,
  disconnectAccount,
}: ConnectedAccountsSectionProps) {
  return (
    <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-8" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
      <h3 className="text-xl font-black text-neo-text mb-8 border-b-2 border-neo-border pb-4">Connected Accounts</h3>
      <div className="space-y-4">
        {[
          { id: 'youtube', name: 'YouTube', icon: Youtube, color: 'text-rose-600' },
          { id: 'tiktok', name: 'TikTok', icon: Music, color: 'text-neo-text' },
          { id: 'instagram', name: 'Instagram', icon: Instagram, color: 'text-pink-600' },
          { id: 'facebook_reels', name: 'Facebook Reels', icon: Facebook, color: 'text-blue-600' },
        ].map((platform) => {
          // Mirror the ConnectedAccounts page rule: TikTok / Instagram /
          // Facebook Reels rows must have a real token (server-side,
          // reported as hasToken) before we treat them as connected.
          // A bare placeholder row (which can briefly exist mid-OAuth)
          // should still surface "Connect".
          // Unlimited accounts per platform: list EVERY account, not
          // just the first match.
          const platformAccounts = accounts.filter(a => {
            if (a.platform !== platform.id) return false;
            if (
              (platform.id === 'tiktok' ||
                platform.id === 'instagram' ||
                platform.id === 'facebook_reels') &&
              !a.hasToken
            ) {
              return false;
            }
            return true;
          });

          return (
            <div key={platform.id} className="p-4 bg-neo-bg border-2 border-neo-border rounded-lg group hover:border-brand-cyan transition-all space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={cn("p-3 rounded-lg bg-neo-surface border-2 border-neo-border", platform.color)}>
                    <platform.icon size={24} />
                  </div>
                  <div>
                    <h4 className="font-bold text-neo-text leading-tight">{platform.name}</h4>
                    <p className="text-xs text-neo-text/50 font-medium">
                      {platformAccounts.length === 0
                        ? 'Not connected'
                        : `${platformAccounts.length} account${platformAccounts.length > 1 ? 's' : ''}`}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => connectPlatform(platform.id as any)}
                  className="px-4 py-2 bg-neo-bg hover:bg-brand-lime/20 text-neo-text text-xs font-bold rounded-lg border-2 border-neo-border transition-all"
                >
                  {platformAccounts.length === 0 ? 'Connect' : 'Add account'}
                </button>
              </div>
              {/* Instagram only: second connect door — direct
                  Instagram login, no Facebook Page needed. The
                  button above keeps the Facebook-Page path. */}
              {platform.id === 'instagram' && (
                <div className="space-y-0.5">
                  <button
                    onClick={() => connectInstagramDirect()}
                    className="text-[11px] font-bold text-purple-700 hover:underline text-left"
                  >
                    Or login with Instagram directly — no Facebook Page needed
                  </button>
                  <p className="text-[10px] text-neo-text/50 leading-snug">Business or Creator account required — personal accounts must switch in the Instagram app (free).</p>
                </div>
              )}
              {platformAccounts.map((account) => {
                // Both 'connected' (legacy) and 'active' (Meta/TikTok) count
                // as fully usable for the READY badge.
                const isReady = account?.status === 'active' || account?.status === 'connected';
                const statusLabel = isReady ? 'Ready' : (account?.status ?? 'Pending');
                return (
                  <div key={account.id} className="flex items-center justify-between p-3 bg-neo-surface border-2 border-neo-border rounded-lg">
                    <p className="text-xs text-neo-text font-bold truncate">
                      {/* DEF-09: no username column exists — the stored name is the display name (IG/TikTok already include @). */}
                      {account.accountName || account.platform_account_id}
                    </p>
                    <div className="flex items-center gap-2">
                      <div
                        className={cn(
                          'px-3 py-1 rounded-lg border-2 text-[10px] font-black uppercase tracking-wider',
                          isReady
                            ? 'bg-emerald-200 text-emerald-800 border-emerald-400'
                            : 'bg-amber-200 text-amber-800 border-amber-400'
                        )}
                      >
                        {statusLabel}
                      </div>
                      <button
                        onClick={() => disconnectAccount(account.id, platform.id as any)}
                        className="p-2 text-neo-text/40 hover:text-rose-600 transition-colors"
                        title={`Disconnect ${account.accountName}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
