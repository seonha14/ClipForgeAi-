/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Youtube,
  Music,
  Instagram,
  Facebook,
  ShieldCheck,
  RefreshCw,
  Power,
  ExternalLink,
  AlertTriangle
} from 'lucide-react';
import { Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { cn, formatNumber } from '../lib/utils';
import { ConnectedAccount, Platform } from '../types';
import toast from 'react-hot-toast';
import FacebookPageSelectionModal from '../components/FacebookPageSelectionModal';

export default function ConnectedAccounts() {
  const {
    accounts,
    connectAccount,
    disconnectAccount,
    fetchYouTubeAccount,
    fetchInitialData,
    checkBackendHealth,
    isBackendOnline,
  } = useStore();
  const [isLinking, setIsLinking] = useState(false);
  const [ytChannelInfo, setYtChannelInfo] = useState<Record<string, any>>({});
  const [searchParams, setSearchParams] = useSearchParams();
  // When the Facebook Reels OAuth callback returns multiple Pages, the
  // backend redirects with ?facebook_reels_select_page=<token>. We capture
  // it once into local state and immediately strip the URL so a refresh
  // doesn't re-open the modal with a token that may already be consumed.
  const [fbPageSelectionToken, setFbPageSelectionToken] = useState<string | null>(null);

  // Handle OAuth callback query params (success, error, detail, facebook_reels_select_page)
  useEffect(() => {
    const success = searchParams.get('success');
    const error = searchParams.get('error');
    const detail = searchParams.get('detail');
    const fbSelectToken = searchParams.get('facebook_reels_select_page');

    if (!success && !error && !fbSelectToken) return;

    if (fbSelectToken) {
      // Open the manual Page selection modal. Stripping the URL afterwards
      // ensures a refresh doesn't reopen the modal against a consumed token.
      setFbPageSelectionToken(fbSelectToken);
    }

    if (success === 'tiktok_connected') {
      toast.success('TikTok account connected successfully!', { id: 'tiktok-connected' });
      fetchInitialData(); // Refresh accounts list
    } else if (success === 'instagram_connected') {
      toast.success('Instagram account connected successfully!', { id: 'instagram-connected' });
      fetchInitialData();
    } else if (success === 'facebook_reels_connected') {
      toast.success('Facebook Reels account connected successfully!', { id: 'fb-reels-connected' });
      fetchInitialData();
    } else if (error === 'tiktok_auth_failed') {
      toast.error(`TikTok authorization failed${detail ? ': ' + detail : ''}. Please try again.`, { id: 'tiktok-auth-failed' });
    } else if (error === 'tiktok_token_failed') {
      toast.error('TikTok token exchange failed. Please try again.', { id: 'tiktok-token-failed' });
    } else if (error === 'tiktok_profile_failed') {
      toast.error('Failed to fetch TikTok profile. Please try again.', { id: 'tiktok-profile-failed' });
    } else if (error === 'tiktok_save_failed') {
      toast.error('Failed to save TikTok account. Please try again.', { id: 'tiktok-save-failed' });
    } else if (error === 'tiktok_exception') {
      toast.error('TikTok connection error. Please try again.', { id: 'tiktok-exception' });
    } else if (error === 'instagram_not_configured') {
      toast.error('Instagram OAuth is not configured on the server.', { id: 'ig-not-configured' });
    } else if (error === 'instagram_auth_denied') {
      toast.error(`Instagram authorization denied${detail ? ': ' + detail : ''}`, { id: 'ig-auth-denied' });
    } else if (error === 'instagram_token_failed') {
      toast.error(`Instagram token exchange failed${detail ? ': ' + detail : ''}`, { id: 'ig-token-failed' });
    } else if (error === 'instagram_no_pages') {
      toast.error(detail || 'No Facebook Pages found. Link your Instagram to a Facebook Page first.', { id: 'ig-no-pages', duration: 6000 });
    } else if (error === 'instagram_no_business_account') {
      toast.error(detail || 'No Instagram Business/Creator account found on your Pages.', { id: 'ig-no-business', duration: 6000 });
    } else if (error === 'instagram_save_failed') {
      toast.error(`Failed to save Instagram account${detail ? ': ' + detail : ''}`, { id: 'ig-save-failed' });
    } else if (error === 'instagram_exception') {
      toast.error(`Instagram connection error${detail ? ': ' + detail : ''}`, { id: 'ig-exception' });
    } else if (error === 'facebook_reels_not_configured') {
      toast.error('Facebook Reels OAuth is not configured on the server.', { id: 'fb-reels-not-configured' });
    } else if (error === 'facebook_reels_auth_denied') {
      toast.error(`Facebook Reels authorization was denied${detail ? ': ' + detail : ''}. Please try again.`, { id: 'fb-reels-auth-denied' });
    } else if (error === 'facebook_reels_token_failed') {
      toast.error('Facebook Reels token exchange failed. Please try again.', { id: 'fb-reels-token-failed' });
    } else if (error === 'facebook_reels_no_pages') {
      toast.error('No Facebook Pages found. Create or admin a Facebook Page first.', { id: 'fb-reels-no-pages', duration: 6000 });
    } else if (error === 'facebook_reels_save_failed') {
      toast.error('Failed to save Facebook Reels account. Please try again.', { id: 'fb-reels-save-failed' });
    } else if (error === 'facebook_reels_exception') {
      toast.error('Facebook Reels connection error. Please try again.', { id: 'fb-reels-exception' });
    }

    // Clear the query params from the URL to prevent duplicate toasts on refresh
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, fetchInitialData]);

  // Lazy-load YouTube channel metadata for any connected YouTube account.
  useEffect(() => {
    accounts.forEach(async (account) => {
      if (account.platform === 'youtube' && !ytChannelInfo[account.id]) {
        try {
          const info = await fetchYouTubeAccount(account.id);
          if (info) {
            setYtChannelInfo(prev => ({ ...prev, [account.id]: info }));
          }
        } catch (e) {
          console.error("Failed to load channel info", e);
        }
      }
    });
  }, [accounts, fetchYouTubeAccount]);

  const handleConnect = async (platform: Platform) => {
    // The boot health check can fail once on a slow network and used to
    // leave every Connect button dead until a full refresh. Re-check live
    // on tap instead of trusting the stale flag.
    if ((platform === 'youtube' || platform === 'tiktok' || platform === 'instagram' || platform === 'facebook_reels') && isBackendOnline === false) {
      const stillOffline = !(await checkBackendHealth());
      if (stillOffline) {
        toast.error(`Backend server is offline. Connection is unavailable.`);
        return;
      }
    }

    setIsLinking(true);
    try {
      await connectAccount(platform);
    } catch (error) {
      console.error("Connection failed", error);
    } finally {
      setIsLinking(false);
    }
  };

  const handleDisconnect = async (id: string, platform?: Platform) => {
    toast.loading('Revoking access...', { id: 'disconnect' });
    try {
      await disconnectAccount(id, platform);
      toast.success('Access revoked', { id: 'disconnect' });
    } catch (e) {
      toast.error('Failed to revoke access', { id: 'disconnect' });
    }
  };

  const platformInfo = {
    youtube: { icon: Youtube, color: 'rose', label: 'YouTube Shorts' },
    tiktok: { icon: Music, color: 'cyan', label: 'TikTok' },
    instagram: { icon: Instagram, color: 'purple', label: 'Instagram Reels' },
    facebook_reels: { icon: Facebook, color: 'blue', label: 'Facebook Reels' },
  };

  // Unlimited accounts per platform: list EVERY connected account for the
  // platform (not just the first .find() match). The backend already stores
  // one connected_accounts row per external account id, so there is no
  // count limit here — Connect stays available per platform to add more.
  const isTokenRequired = (platform: Platform) =>
    platform === 'tiktok' || platform === 'instagram' || platform === 'facebook_reels';

  return (
    <div className="space-y-3">
      {/* Compact header — one short line instead of the 5-line intro so
          platform cards start near the top of the screen. */}
      <div>
        <h1 className="text-lg font-black text-neo-text leading-tight">Connected Accounts</h1>
        <p className="text-[11px] font-medium text-neo-text/60 leading-tight">Connect accounts to auto-post on your behalf — as many per platform as you like.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {Object.entries(platformInfo).map(([key, info]) => {
          const platform = key as Platform;
          const platformAccounts = accounts.filter(a => {
            if (a.platform !== platform) return false;
            // TikTok, Instagram, and Facebook Reels must have a real token
            // (server-side, reported as hasToken) to be considered connected
            if (isTokenRequired(platform) && !a.hasToken) return false;
            return true;
          });
          const Icon = info.icon;
          const backendOffline = isBackendOnline === false;

          return (
            <div
              key={platform}
              className={cn(
                "bg-neo-surface border-3 border-neo-border rounded-lg p-3",
                platformAccounts.length === 0 && "opacity-80"
              )}
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              <div className="flex items-center gap-2.5 mb-2">
                <div className={cn(
                  "p-2 rounded-md border-2 border-neo-border transition-all flex-shrink-0",
                  platform === 'youtube' ? 'bg-rose-200 text-rose-700' :
                  platform === 'tiktok' ? 'bg-cyan-200 text-cyan-700' :
                  platform === 'facebook_reels' ? 'bg-blue-200 text-blue-700' :
                  'bg-purple-200 text-purple-700'
                )}>
                  <Icon size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-black text-neo-text leading-tight truncate">{info.label}</h3>
                  <p className="text-[10px] font-bold text-neo-text/60 uppercase tracking-wider leading-tight">
                    {platformAccounts.length === 0
                      ? 'Not linked'
                      : `${platformAccounts.length} account${platformAccounts.length > 1 ? 's' : ''} connected`}
                  </p>
                </div>
                <button
                  onClick={() => handleConnect(platform)}
                  disabled={isLinking}
                  className="py-1.5 px-2 bg-neo-bg hover:bg-brand-lime/20 disabled:opacity-30 disabled:cursor-not-allowed rounded-md text-[11px] font-bold text-neo-text border-2 border-neo-border flex items-center gap-1 transition-all active:translate-y-[1px] flex-shrink-0"
                  title={`Connect another ${info.label} account`}
                >
                  <Plus size={13} /><span className="hidden sm:inline">Add account</span><span className="sm:hidden">Add</span>
                </button>
              </div>

              {backendOffline && (
                <div className="bg-rose-100 border-2 border-rose-400 rounded-lg p-2 flex items-center gap-2 mb-2">
                  <AlertTriangle className="text-rose-600" size={14} />
                  <p className="text-[10px] text-rose-700 font-bold uppercase tracking-widest leading-none">Backend Offline</p>
                </div>
              )}

              {platformAccounts.length === 0 ? (
                <div className="space-y-2">
                  <p className="text-[11px] text-neo-text/60">Connect a channel to start automating content.</p>
                  <button
                    onClick={() => handleConnect(platform)}
                    disabled={isLinking}
                    className="w-full py-2 bg-neo-bg hover:bg-brand-lime/20 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg text-xs text-neo-text font-bold flex items-center justify-center gap-2 border-2 border-neo-border transition-all hover:translate-y-[-1px] active:translate-y-[1px]"
                    style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                  >
                    <Plus size={14} /> Connect {info.label}
                  </button>
                </div>
              ) : (
                <ul className="space-y-2">
                  {platformAccounts.map((account: ConnectedAccount) => {
                    const channel = account.platform === 'youtube' ? ytChannelInfo[account.id] : null;
                    return (
                      <li
                        key={account.id}
                        className="bg-neo-bg rounded-lg border-2 border-neo-border p-2.5"
                      >
                        {/* Dense row (same pattern as Distribution Queue): name +
                            one meta line, icon actions at the end — no
                            full-width buttons or status boxes. */}
                        <div className="flex items-center gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <p className="text-[13px] font-bold text-neo-text truncate">{channel?.snippet?.title || account.accountName}</p>
                              <Badge
                                variant={account?.status === 'active' || account?.status === 'connected' ? 'success' : 'error'}
                                className="text-[9px] px-1.5 py-0 flex-shrink-0"
                              >
                                {account?.status ?? 'unknown'}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] leading-tight text-neo-text/60 mt-0.5">
                              {channel?.id && (
                                <span className="font-mono truncate max-w-[160px]">ID: {channel.id}</span>
                              )}
                              {channel?.statistics?.subscriberCount && (
                                <span className="font-bold text-emerald-700 uppercase tracking-wider">{formatNumber(parseInt(channel.statistics.subscriberCount))} Subscribers</span>
                              )}
                              {account.username && account.username !== account.accountName && (
                                <span className="font-mono truncate max-w-[120px]">@{account.username}</span>
                              )}
                              <span className="flex items-center gap-0.5 font-bold text-emerald-700 uppercase tracking-wider">
                                <ShieldCheck size={11} className="text-emerald-600" /> API Authorized
                              </span>
                              {account?.status === 'expired' && (
                                <span className="flex items-center gap-0.5 font-bold text-rose-600 uppercase tracking-wider">
                                  <AlertTriangle size={11} /> Token Expired
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <button
                              onClick={() => handleConnect(platform)}
                              className="p-2 bg-neo-surface hover:bg-brand-lime/20 rounded-md text-neo-text border-2 border-neo-border flex items-center gap-1 transition-all active:translate-y-[1px]"
                              title={account?.status === 'expired' ? 'Re-auth' : 'Refresh token'}
                              aria-label={account?.status === 'expired' ? 'Re-auth' : 'Refresh token'}
                            >
                              <RefreshCw size={15} className={cn(isLinking && "animate-spin")} />
                              <span className="hidden sm:inline text-[11px] font-bold">{account?.status === 'expired' ? 'Re-auth' : 'Refresh'}</span>
                            </button>
                            <button
                              onClick={() => handleDisconnect(account.id, platform)}
                              className="p-2 bg-rose-200 hover:bg-rose-300 text-rose-700 rounded-md border-2 border-rose-400 transition-all"
                              title={`Disconnect ${account.accountName}`}
                              aria-label={`Disconnect ${account.accountName}`}
                            >
                              <Power size={15} />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <div className="bg-purple-100 border-3 border-purple-400 rounded-lg p-3" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
         <div className="flex flex-col md:flex-row gap-3 items-center">
            <div className="flex-1 space-y-1">
               <h3 className="text-sm font-black text-neo-text">OAuth & Security Architecture</h3>
               <p className="text-[11px] text-neo-text/70 leading-snug font-medium">
                  ClipForge AI uses secure industry-standard OAuth 2.0 protocols. <span className="text-neo-text font-bold">Safety Mode is active:</span> We never delete your published videos, reels, or shorts.
               </p>
               <button className="flex items-center gap-1.5 text-purple-700 text-xs font-bold hover:underline">
                  Read our Security Whitepaper <ExternalLink size={13} />
               </button>
            </div>
            {/*
              * P0 (C3): the AES-256 / 2FA badges were deleted — neither
              * exists in the product (tokens are stored plaintext, there
              * is no 2FA). Do not re-add security claims without the
              * feature behind them.
              */}
         </div>
      </div>

      {/*
        * Facebook Reels manual Page selection modal. Only mounted when the
        * OAuth callback redirected here with ?facebook_reels_select_page=<token>.
        * On success, refresh accounts so the new connected_accounts row
        * appears immediately.
        */}
      <FacebookPageSelectionModal
        token={fbPageSelectionToken || ''}
        isOpen={!!fbPageSelectionToken}
        onClose={() => setFbPageSelectionToken(null)}
        onConnected={() => {
          setFbPageSelectionToken(null);
          fetchInitialData();
        }}
      />
    </div>
  );
}
