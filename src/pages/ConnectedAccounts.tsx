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
  MoreVertical, 
  ShieldCheck, 
  RefreshCw, 
  Power,
  ExternalLink,
  AlertTriangle
} from 'lucide-react';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { cn, formatNumber } from '../lib/utils';
import { ConnectedAccount, Platform } from '../types';
import toast from 'react-hot-toast';
import FacebookPageSelectionModal from '../components/FacebookPageSelectionModal';

export default function ConnectedAccounts() {
  const { accounts, connectAccount, disconnectAccount, fetchYouTubeAccount, fetchInitialData, isBackendOnline } = useStore();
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
      toast.error('TikTok authorization failed. Please try again.', { id: 'tiktok-auth-failed' });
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
      toast.error('Facebook Reels authorization was denied. Please try again.', { id: 'fb-reels-auth-denied' });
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

export default function ConnectedAccounts() {
  const { accounts, connectAccount, disconnectAccount, fetchYouTubeAccount, isBackendOnline } = useStore();
  const [isLinking, setIsLinking] = useState(false);
  const [ytChannelInfo, setYtChannelInfo] = useState<Record<string, any>>({});

  React.useEffect(() => {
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
    if ((platform === 'youtube' || platform === 'tiktok' || platform === 'instagram' || platform === 'facebook_reels') && isBackendOnline === false) {
      toast.error(`Backend server is offline. Connection is unavailable.`);
      return;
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

  return (
    <div className="space-y-8">
      <SectionHeader 
        title="Connected Accounts" 
        description="Manage your social logins and API authorizations. ClipForge AI requires these permissions to auto-post on your behalf."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {Object.entries(platformInfo).map(([key, info]) => {
          const platform = key as Platform;
          const account = accounts.find(a => {
            if (a.platform !== platform) return false;
            // TikTok, Instagram, and Facebook Reels must have a real access token to be considered connected
            if ((platform === 'tiktok' || platform === 'instagram' || platform === 'facebook_reels') && !a.accessToken) return false;
            return true;
          });
          const Icon = info.icon;
          const channel = account ? ytChannelInfo[account.id] : null;

          return (
            <div 
              key={platform} 
              className={cn(
                "bg-neo-surface border-3 border-neo-border rounded-lg p-8",
                account ? "opacity-100" : "opacity-60 grayscale hover:grayscale-0"
              )}
              style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
            >
              <div className="flex items-start justify-between mb-8">
                <div className={cn(
                    "p-4 rounded-lg border-2 border-neo-border transition-all",
                    platform === 'youtube' ? 'bg-rose-200 text-rose-700' : 
                    platform === 'tiktok' ? 'bg-cyan-200 text-cyan-700' :
                    platform === 'facebook_reels' ? 'bg-blue-200 text-blue-700' :
                    'bg-purple-200 text-purple-700'
                )}>
                  <Icon size={32} />
                </div>
                {account ? (
                  <Badge variant={account?.status === 'active' || account?.status === 'connected' ? 'success' : 'error'}>
                    {account?.status ?? 'unknown'}
                  </Badge>
                ) : (
                  <Badge variant="default">Not Linked</Badge>
                )}
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-black text-neo-text mb-1">{info.label}</h3>
                {account ? (
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-neo-text">{channel?.snippet?.title || account.accountName}</p>
                    {channel?.id && (
                        <p className="text-[10px] font-mono text-neo-text/50 truncate">ID: {channel.id}</p>
                    )}
                    {channel?.statistics?.subscriberCount && (
                        <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-widest">{formatNumber(parseInt(channel.statistics.subscriberCount))} Subscribers</p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-neo-text/50">Connect your channel to start automating content.</p>
                )}
              </div>

              {account ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 bg-neo-bg rounded-lg border-2 border-neo-border">
                    <ShieldCheck size={16} className="text-emerald-600" />
                    <span className="text-[10px] font-bold text-neo-text/70 uppercase tracking-widest">API v3 Authorized</span>
                  </div>
                  {account?.status === 'expired' && (
                    <div className="flex items-center gap-3 p-3 bg-rose-100 rounded-lg border-2 border-rose-400">
                      <AlertTriangle size={16} className="text-rose-600" />
                      <span className="text-[10px] font-bold text-rose-700 uppercase tracking-widest">Token Expired</span>
                    </div>
                  )}
                  <div className="flex gap-2 pt-2">
                    <button 
                      onClick={() => handleConnect(platform)}
                      className="flex-1 py-3 bg-neo-bg hover:bg-brand-lime/20 rounded-lg text-xs font-bold text-neo-text border-2 border-neo-border flex items-center justify-center gap-2 transition-all active:translate-y-[1px]"
                    >
                      <RefreshCw size={14} className={cn(isLinking && "animate-spin")} /> {account?.status === 'expired' ? 'Re-auth' : 'Refresh'}
                    </button>
                    <button 
                      onClick={() => handleDisconnect(account.id, platform)}
                      className="p-3 bg-rose-200 hover:bg-rose-300 text-rose-700 rounded-lg border-2 border-rose-400 transition-all"
                    >
                      <Power size={18} />
                    </button>
                  </div>
                </div>
                  ) : (
                    <div className="space-y-4">
                      {(platform === 'youtube' || platform === 'tiktok' || platform === 'instagram' || platform === 'facebook_reels') && isBackendOnline === false && (
                        <div className="bg-rose-100 border-2 border-rose-400 rounded-lg p-3 flex items-center gap-2">
                          <AlertTriangle className="text-rose-600" size={14} />
                          <p className="text-[10px] text-rose-700 font-bold uppercase tracking-widest leading-none">Backend Offline</p>
                        </div>
                      )}
                      <button 
                        onClick={() => handleConnect(platform)}
                        disabled={isLinking || ((platform === 'youtube' || platform === 'tiktok' || platform === 'instagram' || platform === 'facebook_reels') && isBackendOnline === false)}
                        className="w-full py-4 bg-neo-bg hover:bg-brand-lime/20 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg text-neo-text font-bold flex items-center justify-center gap-2 border-2 border-neo-border transition-all hover:translate-y-[-1px] active:translate-y-[1px]"
                        style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                      >
                        <Plus size={18} /> Connect {info.label}
                      </button>
                    </div>
                  )}
            </div>
          );
        })}
      </div>

      <div className="bg-purple-100 border-3 border-purple-400 rounded-lg p-10" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
         <div className="flex flex-col md:flex-row gap-10 items-center">
            <div className="flex-1 space-y-4">
               <h3 className="text-2xl font-black text-neo-text">OAuth & Security Architecture</h3>
               <p className="text-neo-text/70 leading-relaxed font-medium">
                  ClipForge AI uses secure industry-standard OAuth 2.0 protocols. <span className="text-neo-text font-bold">Safety Mode is active:</span> We never delete your published videos, reels, or shorts. Our API permissions are restricted to uploading, reading analytics, and managing local metadata.
               </p>
               <button className="flex items-center gap-2 text-purple-700 font-bold hover:underline">
                  Read our Security Whitepaper <ExternalLink size={16} />
               </button>
            </div>
            <div className="grid grid-cols-2 gap-4 w-full md:w-auto shrink-0">
               <div className="p-6 bg-neo-surface rounded-lg border-3 border-neo-border text-center" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                  <p className="text-2xl font-black text-neo-text mb-1">AES-256</p>
                  <p className="text-[10px] text-neo-text/50 uppercase font-black tracking-widest">Encryption</p>
               </div>
               <div className="p-6 bg-neo-surface rounded-lg border-3 border-neo-border text-center" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                  <p className="text-2xl font-black text-neo-text mb-1">2FA</p>
                  <p className="text-[10px] text-neo-text/50 uppercase font-black tracking-widest">Mandatory</p>
               </div>
            </div>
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
