/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  User, 
  Settings as SettingsIcon, 
  Bell, 
  Lock, 
  Code, 
  Upload, 
  HelpCircle, 
  Palette,
  Shield,
  CreditCard,
  Languages,
  Clock,
  Database,
  CheckCircle2,
  AlertCircle,
  Youtube,
  Music,
  Instagram,
  Facebook,
  Trash2
} from 'lucide-react';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useStore } from '../store/useStore';
import { cn } from '../lib/utils';
import FacebookPageSelectionModal from '../components/FacebookPageSelectionModal';

export default function Settings() {
  const { accounts, connectPlatform, disconnectAccount, fetchInitialData } = useStore();
  const [dbStatus, setDbStatus] = useState<'testing' | 'connected' | 'error'>('testing');
  const [searchParams, setSearchParams] = useSearchParams();
  // When the Facebook Reels OAuth callback returns multiple Pages, the
  // backend redirects with ?facebook_reels_select_page=<token>. We capture
  // it once into local state and immediately strip the URL so a refresh
  // doesn't re-open the modal with a token that may already be consumed.
  const [fbPageSelectionToken, setFbPageSelectionToken] = useState<string | null>(null);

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
    } else if (success === 'instagram_connected') {
      toast.success('Instagram account connected successfully!', { id: 'instagram-connected' });
    } else if (success === 'facebook_reels_connected') {
      toast.success('Facebook Reels account connected successfully!', { id: 'fb-reels-connected' });
    } else if (error === 'tiktok_auth_failed') {
      toast.error('TikTok authorization failed. Please try again.', { id: 'tiktok-auth-failed' });
    } else if (error === 'tiktok_token_failed') {
      toast.error('TikTok token exchange failed. Please try again.', { id: 'tiktok-token-failed' });
    } else if (error === 'tiktok_profile_failed') {
      toast.error('Failed to fetch TikTok profile. Please try again.', { id: 'tiktok-profile-failed' });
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

    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    async function checkConnection() {
      try {
        const { error } = await supabase.from('contents').select('id').limit(1);
        if (error) throw error;
        setDbStatus('connected');
      } catch (err) {
        console.error('Connection check failed:', err);
        setDbStatus('error');
      }
    }
    checkConnection();
  }, []);

  const handleSave = () => {
    toast.success('Settings saved successfully!');
  };

  return (
    <div className="space-y-8">
      <SectionHeader 
        title="Settings" 
        description="Customize your profile, preferences, and automation settings."
      />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Settings Navigation */}
        <div className="space-y-2">
           {/*
             * The Settings submenu is intentionally preserved as the SaaS
             * navigation skeleton (auth, subs, billing will land here later).
             * For the current build we only ship the General pane; everything
             * else is gated behind a "coming soon" toast and tagged inline so
             * the items feel intentional rather than broken.
             */}
           {(
             [
               { key: 'general',       label: 'General',          icon: SettingsIcon, available: true,  tag: null },
               { key: 'profile',       label: 'Profile Settings', icon: User,         available: false, tag: 'Planned' },
               { key: 'automation',    label: 'Automation',       icon: Code,         available: false, tag: 'Beta' },
               { key: 'notifications', label: 'Notifications',    icon: Bell,         available: false, tag: 'Planned' },
               { key: 'security',      label: 'Security',         icon: Shield,       available: false, tag: 'Future SaaS' },
               { key: 'billing',       label: 'Billing & Plan',   icon: CreditCard,   available: false, tag: 'Future SaaS' },
               { key: 'database',      label: 'Database',         icon: Database,     available: false, tag: 'Beta' },
               { key: 'api',           label: 'API Keys',         icon: Lock,         available: false, tag: 'Future SaaS' },
             ] as ReadonlyArray<{
               key: string;
               label: string;
               icon: React.ElementType;
               available: boolean;
               tag: string | null;
             }>
           ).map((item) => {
             const isActive = item.available && item.key === 'general';
             return (
               <button
                 key={item.key}
                 type="button"
                 onClick={() => {
                   if (item.available) return;
                   toast(`${item.label} is coming soon`, {
                     id: `settings-coming-soon-${item.key}`,
                     icon: '🛠️',
                     duration: 2200,
                   });
                 }}
                 aria-disabled={!item.available}
                 title={item.available ? item.label : `${item.label} — ${item.tag}`}
                 className={cn(
                   'w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all border-2 text-left',
                   isActive
                     ? 'bg-cyan-200 text-cyan-800 border-cyan-400 font-black'
                     : item.available
                       ? 'text-neo-text/70 hover:text-neo-text hover:bg-brand-lime/20 border-transparent hover:border-neo-border'
                       : 'text-neo-text/40 hover:text-neo-text/70 hover:bg-neo-bg border-transparent hover:border-neo-border cursor-not-allowed'
                 )}
                 style={isActive ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
               >
                 <item.icon size={18} />
                 <span className="font-semibold text-sm flex-1 truncate">{item.label}</span>
                 {!item.available && (
                   <span
                     className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-[0.15em] border-2 border-neo-border bg-neo-bg text-neo-text/60 shrink-0"
                   >
                     {item.tag}
                   </span>
                 )}
               </button>
             );
           })}
        </div>

        {/* Settings Form */}
        <div className="lg:col-span-3 space-y-8">
           {/* Connection Status Card */}
           <div className="bg-neo-surface border-3 border-cyan-400 rounded-lg p-6" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-cyan-200 rounded-lg text-cyan-700 border-2 border-cyan-400">
                    <Database size={20} />
                  </div>
                  <div>
                    <h3 className="font-black text-neo-text">Supabase Connection</h3>
                    <p className="text-xs text-neo-text/50">Real-time database status</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {dbStatus === 'testing' && <span className="text-xs text-neo-text/50 animate-pulse">Checking sync...</span>}
                  {dbStatus === 'connected' && (
                    <div className="flex items-center gap-2 px-3 py-1 bg-emerald-200 text-emerald-800 rounded-lg border-2 border-emerald-400 text-xs font-bold">
                      <CheckCircle2 size={12} /> Live Sync
                    </div>
                  )}
                  {dbStatus === 'error' && (
                    <div className="flex items-center gap-2 px-3 py-1 bg-rose-200 text-rose-800 rounded-lg border-2 border-rose-400 text-xs font-bold">
                      <AlertCircle size={12} /> Sync Failed
                    </div>
                  )}
                </div>
              </div>
              {dbStatus === 'error' && (
                <div className="mt-4 text-[10px] text-rose-700 bg-rose-100 p-4 rounded-lg border-2 border-rose-300 space-y-2">
                  <p className="font-bold uppercase tracking-wider">Troubleshooting:</p>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Add <b>VITE_SUPABASE_URL</b> & <b>VITE_SUPABASE_ANON_KEY</b> in the Settings menu.</li>
                    <li>Ensure you have run the SQL schema in the Supabase Editor.</li>
                    <li>Verify your table names match: <i>contents</i>, <i>connected_accounts</i>, etc.</li>
                  </ul>
                </div>
              )}
           </div>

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
                   // Facebook Reels rows must have a real access_token before
                   // we treat them as connected. A bare placeholder row (which
                   // can briefly exist mid-OAuth) should still surface "Connect".
                   const account = accounts.find(a => {
                     if (a.platform !== platform.id) return false;
                     if (
                       (platform.id === 'tiktok' ||
                         platform.id === 'instagram' ||
                         platform.id === 'facebook_reels') &&
                       !a.accessToken
                     ) {
                       return false;
                     }
                     return true;
                   });
                   const isConnected = !!account;
                   // Both 'connected' (legacy) and 'active' (Meta/TikTok) count
                   // as fully usable for the READY badge.
                   const isReady =
                     isConnected &&
                     (account?.status === 'active' || account?.status === 'connected');
                   const statusLabel = isReady
                     ? 'Ready'
                     : (account?.status ?? 'Pending');
                   
                   return (
                     <div key={platform.id} className="flex items-center justify-between p-4 bg-neo-bg border-2 border-neo-border rounded-lg group hover:border-brand-cyan transition-all">
                       <div className="flex items-center gap-4">
                         <div className={cn("p-3 rounded-lg bg-neo-surface border-2 border-neo-border", platform.color)}>
                           <platform.icon size={24} />
                         </div>
                         <div>
                           <h4 className="font-bold text-neo-text leading-tight">{platform.name}</h4>
                           <p className="text-xs text-neo-text/50 font-medium">
                             {isConnected ? `@${account.username || account.accountName || account.platform_account_id}` : 'Not connected'}
                           </p>
                         </div>
                       </div>
                       
                       {isConnected ? (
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
                            >
                              <Trash2 size={16} />
                            </button>
                         </div>
                       ) : (
                         <button 
                           onClick={() => connectPlatform(platform.id as any)}
                           className="px-4 py-2 bg-neo-bg hover:bg-brand-lime/20 text-neo-text text-xs font-bold rounded-lg border-2 border-neo-border transition-all"
                         >
                           Connect
                         </button>
                       )}
                     </div>
                   );
                 })}
              </div>
           </div>

           <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-8" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
              <h3 className="text-xl font-black text-neo-text mb-8 border-b-2 border-neo-border pb-4">General Preferences</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div className="space-y-6">
                    <div>
                       <label className="text-xs font-black text-neo-text/50 uppercase tracking-widest mb-3 block flex items-center gap-2">
                          <Languages size={14} /> Primary Language
                       </label>
                       <select className="w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan">
                          <option>English (United States)</option>
                          <option>Spanish</option>
                          <option>French</option>
                       </select>
                    </div>
                    <div>
                       <label className="text-xs font-black text-neo-text/50 uppercase tracking-widest mb-3 block flex items-center gap-2">
                          <Clock size={14} /> Timezone
                       </label>
                       <select className="w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan">
                          <option>(UTC-08:00) Pacific Time</option>
                          <option>(UTC+00:00) London</option>
                          <option>(UTC+05:30) Mumbai</option>
                       </select>
                    </div>
                 </div>
                 <div className="space-y-6">
                    <div>
                       <label className="text-xs font-black text-neo-text/50 uppercase tracking-widest mb-3 block flex items-center gap-2">
                          <Palette size={14} /> UI Theme
                       </label>
                       <div className="grid grid-cols-2 gap-3">
                          <button className="py-3 bg-brand-yellow border-2 border-neo-border rounded-lg text-neo-text font-bold text-xs uppercase" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>Neo Brutal</button>
                          <button className="py-3 bg-neo-bg border-2 border-neo-border rounded-lg text-neo-text/50 font-bold text-xs uppercase">Classic</button>
                       </div>
                    </div>
                    <div>
                       <label className="text-xs font-black text-neo-text/50 uppercase tracking-widest mb-3 block flex items-center gap-2">
                          <Upload size={14} /> Default Visibility
                       </label>
                       <div className="flex gap-3">
                          <span className="px-2 py-1 bg-cyan-200 text-cyan-800 text-[10px] font-black uppercase rounded border-2 border-cyan-400">Public</span>
                          <span className="px-2 py-1 bg-neo-bg text-neo-text/40 text-[10px] font-black uppercase rounded border-2 border-neo-border opacity-50">Private</span>
                          <span className="px-2 py-1 bg-neo-bg text-neo-text/40 text-[10px] font-black uppercase rounded border-2 border-neo-border opacity-50">Unlisted</span>
                       </div>
                    </div>
                 </div>
              </div>
           </div>

           <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-8" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
              <h3 className="text-xl font-black text-neo-text mb-8 border-b-2 border-neo-border pb-4">Automation Presets</h3>
              <div className="space-y-6">
                 <div>
                    <label className="text-xs font-black text-neo-text/50 uppercase tracking-widest mb-3 block">Global Default Hashtags</label>
                    <input 
                      type="text" 
                      placeholder="#shorts #trending #clipforge" 
                      className="neo-input w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan"
                    />
                    <p className="text-[10px] text-neo-text/50 mt-2 italic">These will be appended to every new upload unless modified.</p>
                 </div>
                 <div>
                    <label className="text-xs font-black text-neo-text/50 uppercase tracking-widest mb-3 block">Caption Template</label>
                    <textarea 
                       rows={4}
                       placeholder="🔥 Check out the link in bio for more! \n\n {DESCRIPTION_GOES_HERE}"
                       className="neo-input w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan resize-none font-mono text-sm"
                    />
                 </div>
              </div>
           </div>

           <div className="flex justify-end gap-4">
              <button className="px-8 py-3 bg-neo-bg hover:bg-brand-lime/20 text-neo-text font-bold rounded-lg border-2 border-neo-border transition-all">Cancel</button>
              <button 
                onClick={handleSave}
                className="px-8 py-3 bg-brand-yellow text-neo-text font-black rounded-lg border-3 border-neo-border hover:translate-y-[-2px] active:translate-y-[1px] transition-all"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              >
                Save Changes
              </button>
           </div>

           <div className="pt-10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                 <div className="p-2 bg-neo-bg rounded-lg border-2 border-neo-border text-neo-text/60">
                    <HelpCircle size={18} />
                 </div>
                 <div>
                    <p className="text-sm font-bold text-neo-text">Need help?</p>
                    <p className="text-xs text-neo-text/50">Check our documentation or contact support.</p>
                 </div>
              </div>
              <p className="text-[10px] text-neo-text/30 font-bold uppercase tracking-widest">Version v1.2.4-stable</p>
           </div>
        </div>
      </div>

      {/*
        * Facebook Reels manual Page selection modal. Only mounted when the
        * OAuth callback redirected here with ?facebook_reels_select_page=<token>.
        * On success, refresh accounts so the new connected_accounts row
        * appears immediately in both the top summary and the lower
        * Connected Accounts cards.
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
