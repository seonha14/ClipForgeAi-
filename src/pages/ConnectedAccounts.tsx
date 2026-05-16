/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Plus, 
  Youtube, 
  Music, 
  Instagram, 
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
    if (platform === 'youtube' && isBackendOnline === false) {
      toast.error("Backend server is offline. YouTube connection is unavailable.");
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
  };

  return (
    <div className="space-y-8">
      <SectionHeader 
        title="Connected Accounts" 
        description="Manage your social logins and API authorizations. ClipForge AI requires these permissions to auto-post on your behalf."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Object.entries(platformInfo).map(([key, info]) => {
          const platform = key as Platform;
          const account = accounts.find(a => a.platform === platform);
          const Icon = info.icon;
          const channel = account ? ytChannelInfo[account.id] : null;

          return (
            <GlassCard key={platform} className={account ? "opacity-100" : "opacity-60 grayscale hover:grayscale-0"}>
              <div className="flex items-start justify-between mb-8">
                <div className={cn(
                    "p-4 rounded-2xl transition-all",
                    platform === 'youtube' ? 'bg-rose-500/20 text-rose-400' : 
                    platform === 'tiktok' ? 'bg-cyan-500/20 text-cyan-400' :
                    'bg-purple-500/20 text-purple-400'
                )}>
                  <Icon size={32} />
                </div>
                {account ? (
                  <Badge variant={account.status === 'active' || account.status === 'connected' ? 'success' : 'error'}>
                    {account.status}
                  </Badge>
                ) : (
                  <Badge variant="default">Not Linked</Badge>
                )}
              </div>

              <div className="mb-8">
                <h3 className="text-xl font-bold text-white mb-1">{info.label}</h3>
                {account ? (
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-200">{channel?.snippet?.title || account.accountName}</p>
                    {channel?.id && (
                        <p className="text-[10px] font-mono text-slate-500 truncate">ID: {channel.id}</p>
                    )}
                    {channel?.statistics?.subscriberCount && (
                        <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">{formatNumber(parseInt(channel.statistics.subscriberCount))} Subscribers</p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">Connect your channel to start automating content.</p>
                )}
              </div>

              {account ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/5">
                    <ShieldCheck size={16} className="text-emerald-400" />
                    <span className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">API v3 Authorized</span>
                  </div>
                  {account.status === 'expired' && (
                    <div className="flex items-center gap-3 p-3 bg-rose-500/10 rounded-xl border border-rose-500/20">
                      <AlertTriangle size={16} className="text-rose-400" />
                      <span className="text-[10px] font-bold text-rose-400 uppercase tracking-widest">Token Expired</span>
                    </div>
                  )}
                  <div className="flex gap-2 pt-2">
                    <button 
                      onClick={() => handleConnect(platform)}
                      className="flex-1 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-xs font-bold text-slate-300 flex items-center justify-center gap-2 transition-all active:scale-95"
                    >
                      <RefreshCw size={14} className={cn(isLinking && "animate-spin")} /> {account.status === 'expired' ? 'Re-auth' : 'Refresh'}
                    </button>
                    <button 
                      onClick={() => handleDisconnect(account.id, platform)}
                      className="p-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-xl transition-all"
                    >
                      <Power size={18} />
                    </button>
                  </div>
                </div>
                  ) : (
                    <div className="space-y-4">
                      {platform === 'youtube' && isBackendOnline === false && (
                        <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 flex items-center gap-2">
                          <AlertTriangle className="text-rose-400" size={14} />
                          <p className="text-[10px] text-rose-400 font-bold uppercase tracking-widest leading-none">Backend Offline</p>
                        </div>
                      )}
                      <button 
                        onClick={() => handleConnect(platform)}
                        disabled={isLinking || (platform === 'youtube' && isBackendOnline === false)}
                        className="w-full py-4 bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed rounded-xl text-white font-bold flex items-center justify-center gap-2 border border-white/10 transition-all hover:scale-[1.02] active:scale-[0.98]"
                      >
                        <Plus size={18} /> Connect {info.label}
                      </button>
                    </div>
                  )}
            </GlassCard>
          );
        })}
      </div>

      <GlassCard className="p-10 border-brand-purple/20 bg-gradient-to-br from-brand-purple/5 to-transparent">
         <div className="flex flex-col md:flex-row gap-10 items-center">
            <div className="flex-1 space-y-4">
               <h3 className="text-2xl font-bold font-display text-white">OAuth & Security Architecture</h3>
               <p className="text-slate-400 leading-relaxed font-medium">
                  ClipForge AI uses secure industry-standard OAuth 2.0 protocols. <span className="text-white font-bold">Safety Mode is active:</span> We never delete your published videos, reels, or shorts. Our API permissions are restricted to uploading, reading analytics, and managing local metadata.
               </p>
               <button className="flex items-center gap-2 text-brand-cyan font-bold hover:underline">
                  Read our Security Whitepaper <ExternalLink size={16} />
               </button>
            </div>
            <div className="grid grid-cols-2 gap-4 w-full md:w-auto shrink-0">
               <div className="p-6 bg-white/5 rounded-2xl border border-white/5 text-center">
                  <p className="text-2xl font-bold font-display text-white mb-1">AES-256</p>
                  <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest">Encryption</p>
               </div>
               <div className="p-6 bg-white/5 rounded-2xl border border-white/5 text-center">
                  <p className="text-2xl font-bold font-display text-white mb-1">2FA</p>
                  <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest">Mandatory</p>
               </div>
            </div>
         </div>
      </GlassCard>
    </div>
  );
}
