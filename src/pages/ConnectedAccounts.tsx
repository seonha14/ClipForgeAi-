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
  AlertTriangle,
  Copy,
  Check
} from 'lucide-react';
import { Badge } from '../components/ui/Cards';
import Modal from '../components/ui/Modal';
import { useStore } from '../store/useStore';
import { cn, formatNumber } from '../lib/utils';
import { ConnectedAccount, Platform } from '../types';
import toast from 'react-hot-toast';
import FacebookPageSelectionModal from '../components/FacebookPageSelectionModal';
import InstagramAccountSelectionModal from '../components/InstagramAccountSelectionModal';
import { AccountCardSkeleton, OfflineRetry } from '../components/Skeleton';

export default function ConnectedAccounts() {
  const {
    accounts,
    connectAccount,
    connectInstagramDirect,
    disconnectAccount,
    fetchYouTubeAccount,
    fetchInitialData,
    checkBackendHealth,
    isBackendOnline,
    isLoading,
  } = useStore();
  const [isLinking, setIsLinking] = useState(false);
  const [ytChannelInfo, setYtChannelInfo] = useState<Record<string, any>>({});
  // Wahdx-style account detail: tapping a connected account opens its
  // detail popup (IDs, stats, profile link, disconnect).
  const [detailAccount, setDetailAccount] = useState<ConnectedAccount | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  // Single "+ Add Account" entry point (Wahdx-style platform picker).
  // The per-platform Connect buttons stay — this is an extra door, not a
  // replacement.
  const [addPickerOpen, setAddPickerOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  // When the Facebook Reels OAuth callback returns multiple Pages, the
  // backend redirects with ?facebook_reels_select_page=<token>. We capture
  // it once into local state and immediately strip the URL so a refresh
  // doesn't re-open the modal with a token that may already be consumed.
  const [fbPageSelectionToken, setFbPageSelectionToken] = useState<string | null>(null);
  // Same pattern for the legacy Instagram picker (v1.5.0, #7): the
  // callback redirects with ?instagram_select_account=<token> when more
  // than one IG account is linked to the user's Pages.
  const [igSelectionToken, setIgSelectionToken] = useState<string | null>(null);

  // Handle OAuth callback query params (success, error, detail, facebook_reels_select_page, instagram_select_account)
  useEffect(() => {
    const success = searchParams.get('success');
    const error = searchParams.get('error');
    const detail = searchParams.get('detail');
    const fbSelectToken = searchParams.get('facebook_reels_select_page');
    const igSelectToken = searchParams.get('instagram_select_account');

    if (!success && !error && !fbSelectToken && !igSelectToken) return;

    if (fbSelectToken) {
      // Open the manual Page selection modal. Stripping the URL afterwards
      // ensures a refresh doesn't reopen the modal against a consumed token.
      setFbPageSelectionToken(fbSelectToken);
    }

    if (igSelectToken) {
      // Open the manual Instagram account selection modal (same
      // strip-the-URL-afterwards reasoning as the FB Page picker).
      setIgSelectionToken(igSelectToken);
    }

    if (success === 'youtube_connected') {
      toast.success('YouTube account connected successfully!', { id: 'youtube-connected' });
      fetchInitialData(); // Refresh accounts list
    } else if (success === 'tiktok_connected') {
      toast.success('TikTok account connected successfully!', { id: 'tiktok-connected' });
      fetchInitialData(); // Refresh accounts list
    } else if (success === 'instagram_connected') {
      toast.success('Instagram account connected successfully!', { id: 'instagram-connected' });
      fetchInitialData();
    } else if (success === 'facebook_reels_connected') {
      toast.success('Facebook Reels account connected successfully!', { id: 'fb-reels-connected' });
      fetchInitialData();
    } else if (error === 'google_auth_failed') {
      toast.error(`YouTube authorization failed${detail ? ': ' + detail : ''}. Please try again.`, { id: 'google-auth-failed' });
    } else if (error === 'google_token_failed') {
      toast.error(`YouTube token exchange failed${detail ? ': ' + detail : ''}. Please try again.`, { id: 'google-token-failed' });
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
    } else if (error === 'instagram_personal_account') {
      toast.error(detail || 'This Instagram account is Personal. Switch it to a Business or Creator account in the Instagram app (free), then connect again.', { id: 'ig-personal', duration: 8000 });
    } else if (error === 'instagram_direct_not_configured') {
      toast.error('Instagram direct login is not configured on the server (missing Instagram App ID/Secret).', { id: 'ig-direct-not-configured' });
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

  // Instagram direct login (Business Login for Instagram): same
  // offline re-check as handleConnect, then the /api/auth/instagram-direct
  // redirect. The browser ends up signing in with Instagram, not Facebook.
  const handleInstagramDirect = async () => {
    if (isBackendOnline === false) {
      const stillOffline = !(await checkBackendHealth());
      if (stillOffline) {
        toast.error(`Backend server is offline. Connection is unavailable.`);
        return;
      }
    }

    setIsLinking(true);
    try {
      connectInstagramDirect();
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

  // Public profile URL for the detail popup. TikTok/IG need a username;
  // when the platform never stored one, there is no link to show — the
  // button is hidden instead of linking somewhere wrong.
  const profileUrlFor = (a: ConnectedAccount): string | null => {
    const ext = (a as any).platform_account_id || (a as any).external_id || '';
    if (a.platform === 'youtube' && ext) return `https://www.youtube.com/channel/${ext}`;
    if (a.platform === 'tiktok' && a.username) return `https://www.tiktok.com/@${a.username.replace(/^@/, '')}`;
    if (a.platform === 'instagram' && a.username) return `https://www.instagram.com/${a.username.replace(/^@/, '')}`;
    if (a.platform === 'facebook_reels' && ext) return `https://www.facebook.com/${ext}`;
    return null;
  };

  const formatConnectedDate = (iso?: string): string => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const copyAccountId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      toast.error('Could not copy — copy the ID manually');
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

  // Initial data load failed (internet dropped mid-load): keep skeleton
  // cards on screen instead of the misleading "Not linked" cards, with
  // a retry. A genuinely unlinked platform (backend OK) still shows its
  // Connect button below.
  const loadFailed = !isLoading && isBackendOnline === false && accounts.length === 0;

  // Detail popup data for the selected account (YouTube stats come from
  // the channel info already fetched for the list — no new API calls;
  // other platforms have no stats endpoint, so they show IDs + dates only).
  const detailChannel = detailAccount && detailAccount.platform === 'youtube'
    ? ytChannelInfo[detailAccount.id] : null;
  const detailExternalId = detailAccount
    ? ((detailAccount as any).platform_account_id || (detailAccount as any).external_id || '')
    : '';
  const detailProfileUrl = detailAccount ? profileUrlFor(detailAccount) : null;

  return (
    <div className="space-y-3">
      {/* Compact header — one short line instead of the 5-line intro so
          platform cards start near the top of the screen. */}
      <div>
        <h1 className="text-lg font-black text-neo-text leading-tight">Connected Accounts</h1>
        <p className="text-[11px] font-medium text-neo-text/60 leading-tight">Connect accounts to auto-post on your behalf — as many per platform as you like.</p>
      </div>

      {/* Single "+ Add Account" entry point (Wahdx-style): pick a platform
          from a modal. The per-platform Connect buttons below stay. */}
      <button
        onClick={() => setAddPickerOpen(true)}
        className="w-full py-2.5 bg-brand-yellow hover:bg-brand-yellow/80 rounded-lg text-xs text-neo-text font-black uppercase tracking-widest flex items-center justify-center gap-2 border-3 border-neo-border transition-all active:translate-y-[1px]"
        style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
      >
        <Plus size={14} /> Add Account
      </button>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {isLoading || loadFailed ? (
          [0, 1, 2, 3].map((i) => <AccountCardSkeleton key={i} />)
        ) : (
        Object.entries(platformInfo).map(([key, info]) => {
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
          // OAuth reuses the account already logged in to TikTok / Meta in
          // this browser — tell the user how to switch, instead of letting
          // the silent auto-connect confuse them.
          const switchHint =
            platform === 'tiktok'
              ? 'TikTok langsung memakai akun yang sedang login di browser ini. Mau pakai akun lain? Logout dulu dari TikTok di browser ini, lalu klik Connect lagi.'
              : platform === 'instagram'
              ? 'Instagram langsung memakai akun Facebook yang sedang login di browser ini. Mau pakai akun lain? Logout dulu dari Facebook di browser ini, lalu klik Connect lagi.'
              : platform === 'facebook_reels'
              ? 'Facebook Reels hanya bisa publish ke Page, bukan ke profil pribadi (aturan Meta). Pilih Page-nya setelah login.'
              : null;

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
                  {switchHint && (
                    <p className="text-[10px] leading-snug text-neo-text/50">{switchHint}</p>
                  )}
                  {/* Instagram only: a second connect door — direct
                      Instagram login, no Facebook Page needed. The
                      button above keeps the existing Facebook-Page path. */}
                  {platform === 'instagram' && (
                    <>
                      <button
                        onClick={() => handleInstagramDirect()}
                        disabled={isLinking}
                        className="w-full py-2 bg-purple-200 hover:bg-purple-300 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg text-xs text-purple-900 font-bold flex items-center justify-center gap-2 border-2 border-purple-400 transition-all hover:translate-y-[-1px] active:translate-y-[1px]"
                        style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                      >
                        <Instagram size={14} /> Login with Instagram — no Facebook Page needed
                      </button>
                      <p className="text-[10px] leading-snug text-neo-text/50">Business or Creator account required — personal accounts must switch in the Instagram app (free).</p>
                      <p className="text-[10px] leading-snug text-neo-text/50">Login with Instagram uses the Instagram account signed in to instagram.com in this browser. Mau pakai akun lain? Logout dulu dari Instagram di browser ini, lalu klik lagi.</p>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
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
                            full-width buttons or status boxes.
                            Tapping the row opens the account detail popup. */}
                        <div
                          className="flex items-center gap-2 cursor-pointer"
                          onClick={() => setDetailAccount(account)}
                          title="Tap for account details"
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => { if (e.key === 'Enter') setDetailAccount(account); }}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {/* DEF-09: stored name only — it is the live channel title now (see server: channel title stored at connect + healed on refresh). The modal at :565 already uses accountName; the card must agree with it. */}
                              <p className="text-[13px] font-bold text-neo-text truncate">{account.accountName || channel?.snippet?.title}</p>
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
                          <div
                            className="flex items-center gap-1.5 flex-shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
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
                {/* Instagram only: the direct-login door stays available
                    next to the Facebook-Page "Add account" button above,
                    so a second account can be added without a Page. */}
                {platform === 'instagram' && (
                  <>
                    <button
                      onClick={() => handleInstagramDirect()}
                      disabled={isLinking}
                      className="w-full py-2 bg-purple-200 hover:bg-purple-300 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg text-xs text-purple-900 font-bold flex items-center justify-center gap-2 border-2 border-purple-400 transition-all active:translate-y-[1px]"
                    >
                      <Instagram size={14} /> Login with Instagram (direct)
                    </button>
                    <p className="text-[10px] leading-snug text-neo-text/50">Business or Creator account required — personal accounts must switch in the Instagram app (free).</p>
                  </>
                )}
                {switchHint && (
                  <p className="text-[10px] leading-snug text-neo-text/50">{switchHint}</p>
                )}
                </div>
              )}
            </div>
          );
        }))}
      </div>

      {loadFailed && <OfflineRetry onRetry={() => fetchInitialData()} />}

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

      {/*
        * Legacy Instagram manual account selection modal (v1.5.0, #7).
        * Only mounted when the OAuth callback redirected here with
        * ?instagram_select_account=<token>. On success, refresh accounts
        * so the new connected_accounts row appears immediately.
        */}
      <InstagramAccountSelectionModal
        token={igSelectionToken || ''}
        isOpen={!!igSelectionToken}
        onClose={() => setIgSelectionToken(null)}
        onConnected={() => {
          setIgSelectionToken(null);
          fetchInitialData();
        }}
      />

      {/* Account detail popup (Wahdx-style): IDs, stats, profile link,
          disconnect. Stats only exist for YouTube (channel info already
          fetched for the list); other platforms show IDs + dates only —
          no stats are invented for them. */}
      <Modal
        isOpen={!!detailAccount}
        onClose={() => { setDetailAccount(null); setCopiedId(false); }}
        title={detailAccount ? detailAccount.accountName : 'Account details'}
        maxWidth="max-w-lg"
      >
        {detailAccount && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm">
              <Badge variant={detailAccount.status === 'active' || detailAccount.status === 'connected' ? 'success' : 'error'} className="text-[10px] px-2 py-0.5">
                {detailAccount.status ?? 'unknown'}
              </Badge>
              <span className="font-bold text-neo-text/70 uppercase tracking-wider text-[11px]">{platformInfo[detailAccount.platform].label}</span>
              <span className="flex items-center gap-0.5 font-bold text-emerald-700 uppercase tracking-wider text-[11px]">
                <ShieldCheck size={12} className="text-emerald-600" /> API Authorized
              </span>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-start justify-between gap-2 bg-neo-bg rounded-lg border-2 border-neo-border p-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-neo-text/50">Account ID</p>
                  <p className="font-mono text-[12px] break-all text-neo-text">{detailAccount.id}</p>
                </div>
                <button
                  onClick={() => copyAccountId(detailAccount.id)}
                  className="flex items-center gap-1 px-2 py-1.5 bg-neo-surface rounded-md border-2 border-neo-border text-[11px] font-bold text-neo-text shrink-0"
                  title="Copy Account ID"
                >
                  {copiedId ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  {copiedId ? 'Copied' : 'Copy'}
                </button>
              </div>
              {detailExternalId && (
                <div className="bg-neo-bg rounded-lg border-2 border-neo-border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-neo-text/50">External ID</p>
                  <p className="font-mono text-[12px] break-all text-neo-text">{detailExternalId}</p>
                </div>
              )}
              {detailAccount.username && (
                <div className="bg-neo-bg rounded-lg border-2 border-neo-border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-neo-text/50">Username</p>
                  <p className="font-mono text-[12px] break-all text-neo-text">@{detailAccount.username.replace(/^@/, '')}</p>
                </div>
              )}
              {detailAccount.authMethod && (
                <div className="bg-neo-bg rounded-lg border-2 border-neo-border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-neo-text/50">Connection</p>
                  <p className="text-[12px] font-bold text-neo-text">{detailAccount.authMethod === 'instagram_direct' ? 'Instagram login (no Facebook Page)' : 'Facebook Page'}</p>
                </div>
              )}
              <div className="bg-neo-bg rounded-lg border-2 border-neo-border p-3">
                <p className="text-[10px] font-bold uppercase tracking-widest text-neo-text/50">Connected</p>
                <p className="text-[12px] font-bold text-neo-text">{formatConnectedDate(detailAccount.createdAt)}</p>
              </div>
            </div>

            {detailChannel?.statistics && (
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-neo-bg rounded-lg border-2 border-neo-border p-3">
                  <p className="text-base font-black text-neo-text">{formatNumber(parseInt(detailChannel.statistics.videoCount || '0'))}</p>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-neo-text/50">Videos</p>
                </div>
                <div className="bg-neo-bg rounded-lg border-2 border-neo-border p-3">
                  <p className="text-base font-black text-neo-text">{formatNumber(parseInt(detailChannel.statistics.subscriberCount || '0'))}</p>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-neo-text/50">Subscribers</p>
                </div>
                <div className="bg-neo-bg rounded-lg border-2 border-neo-border p-3">
                  <p className="text-base font-black text-neo-text">{formatNumber(parseInt(detailChannel.statistics.viewCount || '0'))}</p>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-neo-text/50">Views</p>
                </div>
              </div>
            )}

            {detailChannel?.snippet?.description && (
              <div className="bg-neo-bg rounded-lg border-2 border-neo-border p-3">
                <p className="text-[10px] font-bold uppercase tracking-widest text-neo-text/50 mb-1">Bio</p>
                <p className="text-[12px] leading-snug text-neo-text/70 line-clamp-3">{detailChannel.snippet.description}</p>
              </div>
            )}

            <div className="flex gap-3 pt-1">
              {detailProfileUrl && (
                <a
                  href={detailProfileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-3 bg-neo-bg hover:bg-brand-lime/10 text-neo-text font-black rounded-lg border-3 border-neo-border transition-all flex items-center justify-center gap-2 text-xs uppercase tracking-widest"
                  style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
                >
                  <ExternalLink size={14} /> View profile
                </a>
              )}
              <button
                onClick={async () => {
                  const id = detailAccount.id;
                  const platform = detailAccount.platform;
                  setDetailAccount(null);
                  await handleDisconnect(id, platform);
                }}
                className="flex-1 py-3 bg-rose-200 hover:bg-rose-300 text-rose-700 font-black rounded-lg border-3 border-rose-400 transition-all flex items-center justify-center gap-2 text-xs uppercase tracking-widest"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              >
                <Power size={14} /> Disconnect
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* "+ Add Account" platform picker (Wahdx-style single door). */}
      <Modal
        isOpen={addPickerOpen}
        onClose={() => setAddPickerOpen(false)}
        title="Add Account"
        maxWidth="max-w-lg"
      >
        <div className="space-y-2">
          <p className="text-[12px] text-neo-text/60 leading-snug">Pick a platform to connect. You can add as many accounts per platform as you like.</p>
          {(Object.entries(platformInfo) as [Platform, { icon: any; label: string }][]).map(([key, info]) => {
            const Icon = info.icon;
            return (
              <button
                key={key}
                onClick={() => { setAddPickerOpen(false); handleConnect(key); }}
                disabled={isLinking}
                className="w-full flex items-center gap-3 p-4 rounded-lg border-2 border-neo-border bg-neo-bg hover:bg-brand-lime/10 text-left transition-all disabled:opacity-50"
              >
                <Icon size={20} className="text-neo-text shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block font-black text-sm text-neo-text">{info.label}</span>
                  <span className="block text-[11px] text-neo-text/50">Connect a {info.label} account</span>
                </span>
                <Plus size={16} className="text-neo-text/60 shrink-0" />
              </button>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}
