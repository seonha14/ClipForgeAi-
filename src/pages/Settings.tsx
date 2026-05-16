/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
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
  Trash2
} from 'lucide-react';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useStore } from '../store/useStore';
import { cn } from '../lib/utils';

export default function Settings() {
  const { accounts, connectPlatform, disconnectAccount } = useStore();
  const [dbStatus, setDbStatus] = useState<'testing' | 'connected' | 'error'>('testing');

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
           {[
             { label: 'General', icon: SettingsIcon, active: true },
             { label: 'Profile Settings', icon: User },
             { label: 'Automation', icon: Code },
             { label: 'Notifications', icon: Bell },
             { label: 'Security', icon: Shield },
             { label: 'Billing & Plan', icon: CreditCard },
             { label: 'Database', icon: Database },
             { label: 'API Keys', icon: Lock },
           ].map((item) => (
             <button 
               key={item.label}
               className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${item.active ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'}`}
             >
               <item.icon size={18} />
               <span className="font-semibold text-sm">{item.label}</span>
             </button>
           ))}
        </div>

        {/* Settings Form */}
        <div className="lg:col-span-3 space-y-8">
           {/* Connection Status Card */}
           <GlassCard className="p-6 border-cyan-500/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-cyan-500/10 rounded-lg text-cyan-400">
                    <Database size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-white">Supabase Connection</h3>
                    <p className="text-xs text-slate-500">Real-time database status</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {dbStatus === 'testing' && <span className="text-xs text-slate-500 animate-pulse">Checking sync...</span>}
                  {dbStatus === 'connected' && (
                    <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500/10 text-emerald-400 rounded-full border border-emerald-500/20 text-xs font-bold">
                      <CheckCircle2 size={12} /> Live Sync
                    </div>
                  )}
                  {dbStatus === 'error' && (
                    <div className="flex items-center gap-2 px-3 py-1 bg-rose-500/10 text-rose-400 rounded-full border border-rose-500/20 text-xs font-bold">
                      <AlertCircle size={12} /> Sync Failed
                    </div>
                  )}
                </div>
              </div>
              {dbStatus === 'error' && (
                <div className="mt-4 text-[10px] text-rose-400 bg-rose-500/5 p-4 rounded-xl border border-rose-500/10 space-y-2">
                  <p className="font-bold uppercase tracking-wider">Troubleshooting:</p>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Add <b>VITE_SUPABASE_URL</b> & <b>VITE_SUPABASE_ANON_KEY</b> in the Settings menu.</li>
                    <li>Ensure you have run the SQL schema in the Supabase Editor.</li>
                    <li>Verify your table names match: <i>contents</i>, <i>connected_accounts</i>, etc.</li>
                  </ul>
                </div>
              )}
           </GlassCard>

           <GlassCard className="p-8">
              <h3 className="text-xl font-bold font-display text-white mb-8 border-b border-white/5 pb-4">Connected Accounts</h3>
              <div className="space-y-4">
                 {[
                   { id: 'youtube', name: 'YouTube', icon: Youtube, color: 'text-rose-500' },
                   { id: 'tiktok', name: 'TikTok', icon: Music, color: 'text-white' },
                   { id: 'instagram', name: 'Instagram', icon: Instagram, color: 'text-pink-500' },
                 ].map((platform) => {
                   const account = accounts.find(a => a.platform === platform.id);
                   const isConnected = !!account;
                   
                   return (
                     <div key={platform.id} className="flex items-center justify-between p-4 bg-white/5 border border-white/10 rounded-2xl group hover:border-white/20 transition-all">
                       <div className="flex items-center gap-4">
                         <div className={cn("p-3 rounded-xl bg-black/40", platform.color)}>
                           <platform.icon size={24} />
                         </div>
                         <div>
                           <h4 className="font-bold text-white leading-tight">{platform.name}</h4>
                           <p className="text-xs text-slate-500 font-medium">
                             {isConnected ? `@${account.username || account.accountName || account.platform_account_id}` : 'Not connected'}
                           </p>
                         </div>
                       </div>
                       
                       {isConnected ? (
                         <div className="flex items-center gap-2">
                            <div className="px-3 py-1 bg-emerald-500/10 text-emerald-400 rounded-full border border-emerald-500/20 text-[10px] font-black uppercase tracking-wider">
                              Ready
                            </div>
                            <button 
                              onClick={() => disconnectAccount(account.id, platform.id as any)}
                              className="p-2 text-slate-500 hover:text-rose-400 transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                         </div>
                       ) : (
                         <button 
                           onClick={() => connectPlatform(platform.id as any)}
                           className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl transition-all"
                         >
                           Connect
                         </button>
                       )}
                     </div>
                   );
                 })}
              </div>
           </GlassCard>

           <GlassCard className="p-8">
              <h3 className="text-xl font-bold font-display text-white mb-8 border-b border-white/5 pb-4">General Preferences</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div className="space-y-6">
                    <div>
                       <label className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3 block flex items-center gap-2">
                          <Languages size={14} /> Primary Language
                       </label>
                       <select className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-brand-cyan/50">
                          <option>English (United States)</option>
                          <option>Spanish</option>
                          <option>French</option>
                       </select>
                    </div>
                    <div>
                       <label className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3 block flex items-center gap-2">
                          <Clock size={14} /> Timezone
                       </label>
                       <select className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-brand-cyan/50">
                          <option>(UTC-08:00) Pacific Time</option>
                          <option>(UTC+00:00) London</option>
                          <option>(UTC+05:30) Mumbai</option>
                       </select>
                    </div>
                 </div>
                 <div className="space-y-6">
                    <div>
                       <label className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3 block flex items-center gap-2">
                          <Palette size={14} /> UI Theme
                       </label>
                       <div className="grid grid-cols-2 gap-3">
                          <button className="py-3 bg-brand-cyan/10 border border-brand-cyan/30 rounded-xl text-brand-cyan font-bold text-xs uppercase">Premium Dark</button>
                          <button className="py-3 bg-white/5 border border-white/10 rounded-xl text-slate-500 font-bold text-xs uppercase">Classic Dark</button>
                       </div>
                    </div>
                    <div>
                       <label className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3 block flex items-center gap-2">
                          <Upload size={14} /> Default Visibility
                       </label>
                       <div className="flex gap-3">
                          <Badge variant="info">Public</Badge>
                          <Badge className="opacity-50">Private</Badge>
                          <Badge className="opacity-50">Unlisted</Badge>
                       </div>
                    </div>
                 </div>
              </div>
           </GlassCard>

           <GlassCard className="p-8">
              <h3 className="text-xl font-bold font-display text-white mb-8 border-b border-white/5 pb-4">Automation Presets</h3>
              <div className="space-y-6">
                 <div>
                    <label className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3 block">Global Default Hashtags</label>
                    <input 
                      type="text" 
                      placeholder="#shorts #trending #clipforge" 
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-brand-cyan/50"
                    />
                    <p className="text-[10px] text-slate-500 mt-2 italic">These will be appended to every new upload unless modified.</p>
                 </div>
                 <div>
                    <label className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3 block">Caption Template</label>
                    <textarea 
                       rows={4}
                       placeholder="🔥 Check out the link in bio for more! \n\n {DESCRIPTION_GOES_HERE}"
                       className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-brand-cyan/50 resize-none font-mono text-sm"
                    />
                 </div>
              </div>
           </GlassCard>

           <div className="flex justify-end gap-4">
              <button className="px-8 py-3 bg-white/5 hover:bg-white/10 text-white font-bold rounded-xl transition-all">Cancel</button>
              <button 
                onClick={handleSave}
                className="px-8 py-3 bg-brand-cyan text-slate-950 font-extrabold rounded-xl hover:scale-105 active:scale-95 transition-all shadow-lg shadow-brand-cyan/20"
              >
                Save Changes
              </button>
           </div>

           <div className="pt-10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                 <div className="p-2 bg-slate-800 rounded-lg text-slate-400">
                    <HelpCircle size={18} />
                 </div>
                 <div>
                    <p className="text-sm font-bold text-white">Need help?</p>
                    <p className="text-xs text-slate-500">Check our documentation or contact support.</p>
                 </div>
              </div>
              <p className="text-[10px] text-slate-700 font-bold uppercase tracking-widest">Version v1.2.4-stable</p>
           </div>
        </div>
      </div>
    </div>
  );
}
