/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Settings as SettingsIcon, 
  Lock, 
  HelpCircle, 
  Clock,
  Youtube,
  Music,
  Instagram,
  Facebook,
  Trash2,
  ShieldCheck
} from 'lucide-react';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { version as APP_VERSION } from '../../package.json';
import toast from 'react-hot-toast';
import { useStore } from '../store/useStore';
import { useIsOwner } from '../lib/useIsOwner';
import { cn } from '../lib/utils';

export default function Settings() {
  const navigate = useNavigate();
  const { accounts, connectPlatform, connectInstagramDirect, disconnectAccount, fetchInitialData } = useStore();
  // Admin card below is owner-only (hidden for non-owner sessions).
  const isOwner = useIsOwner();

  // 10-minute stagger ON/OFF (user 2026-12-03 10:22 WIB) — server-persisted
  // setting in Supabase app_settings. Loaded once here; the switch below
  // writes it back immediately. Defaults ON until the server answers.
  const [staggerEnabled, setStaggerEnabled] = useState<boolean>(true);
  const [staggerLoaded, setStaggerLoaded] = useState(false);
  const [staggerSaving, setStaggerSaving] = useState(false);

  useEffect(() => {
    async function loadStagger() {
      try {
        const res = await fetch('/api/settings/stagger');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setStaggerEnabled(data.stagger_enabled !== false);
      } catch (err) {
        // Fail-silent: the server defaults ON too, so the switch just
        // shows ON until the setting can be read.
        console.error('Stagger setting load failed (defaulting ON):', err);
      } finally {
        setStaggerLoaded(true);
      }
    }
    loadStagger();
  }, []);

  const handleStaggerToggle = async () => {
    const next = !staggerEnabled;
    setStaggerEnabled(next); // optimistic
    setStaggerSaving(true);
    try {
      const res = await fetch('/api/settings/stagger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stagger_enabled: next }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setStaggerEnabled(data.stagger_enabled === true);
      toast.success(next ? 'Delay 10 menit diaktifkan.' : 'Delay 10 menit dimatikan — publish tanpa jeda.');
    } catch (err) {
      setStaggerEnabled(!next); // revert on failure
      toast.error('Gagal menyimpan pengaturan delay.');
    } finally {
      setStaggerSaving(false);
    }
  };

  // 7-day Library retention ON/OFF (user 2026-12-03 19:03 WIB) — same
  // server-persisted app_settings pattern as the stagger toggle above.
  // Defaults ON until the server answers.
  const [retentionEnabled, setRetentionEnabled] = useState<boolean>(true);
  const [retentionLoaded, setRetentionLoaded] = useState(false);
  const [retentionSaving, setRetentionSaving] = useState(false);

  useEffect(() => {
    async function loadRetention() {
      try {
        const res = await fetch('/api/settings/retention');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setRetentionEnabled(data.library_retention_7d !== false);
      } catch (err) {
        // Fail-silent: the server defaults ON too, so the switch just
        // shows ON until the setting can be read.
        console.error('Retention setting load failed (defaulting ON):', err);
      } finally {
        setRetentionLoaded(true);
      }
    }
    loadRetention();
  }, []);

  const handleRetentionToggle = async () => {
    const next = !retentionEnabled;
    setRetentionEnabled(next); // optimistic
    setRetentionSaving(true);
    try {
      const res = await fetch('/api/settings/retention', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ library_retention_7d: next }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setRetentionEnabled(data.library_retention_7d === true);
      toast.success(next ? 'Konten Library disimpan 7 hari setelah publish.' : 'File video dihapus langsung setelah semua publish selesai.');
    } catch (err) {
      setRetentionEnabled(!next); // revert on failure
      toast.error('Gagal menyimpan pengaturan retensi.');
    } finally {
      setRetentionSaving(false);
    }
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
             * Only General and API Keys are shown. The other SaaS tabs
             * (Profile, Automation, Notifications, Security, Billing,
             * Database) are hidden until they actually work — the API Keys
             * tab stays visible as the locked "Future SaaS" placeholder.
             */}
           {(
             [
               { key: 'general',       label: 'General',          icon: SettingsIcon, available: true,  tag: null },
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
           {/* Admin — the mobile path to it: the bottom bar has no Admin
               item, so phones reach Admin from here (Settings is one tap
               away via the header gear). Desktop has the sidebar item.
               Owner-only: hidden for non-owner sessions. */}
           {isOwner && (
           <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-8" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
              <div className="flex items-center justify-between gap-6">
                 <div className="flex items-center gap-4 min-w-0">
                    <div className="p-3 bg-neo-bg rounded-lg border-2 border-neo-border text-neo-text/70 shrink-0">
                       <ShieldCheck size={20} />
                    </div>
                    <div className="min-w-0">
                       <h3 className="text-lg font-black text-neo-text">AdminWok</h3>
                       <p className="text-xs text-neo-text/60 font-medium">Users, connected accounts and recent activity.</p>
                    </div>
                 </div>
                 <button
                    type="button"
                    onClick={() => navigate('/app/adminwok')}
                    className="shrink-0 px-4 py-2 bg-brand-yellow text-neo-text text-xs font-black rounded-lg border-3 border-neo-border hover:translate-y-[-2px] active:translate-y-[1px] transition-all"
                    style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                 >
                    Open AdminWok
                 </button>
              </div>
           </div>
           )}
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
                              @{account.username || account.accountName || account.platform_account_id}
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

           <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-8" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
              <h3 className="text-xl font-black text-neo-text mb-8 border-b-2 border-neo-border pb-4">Publish Delay</h3>
              <div className="flex items-start justify-between gap-6">
                 <div>
                    <p className="text-sm font-black text-neo-text flex items-center gap-2">
                       <Clock size={14} /> Delay 10 menit antar publish
                    </p>
                    <p className="text-xs text-neo-text/65 mt-2 leading-relaxed">
                       <span className="font-black text-neo-text">ON</span> — aman buat mesin trial: tiap platform dijeda 10 menit supaya publish tidak mati di tengah jalan saat mesin ke-stop.
                       {' '}<span className="font-black text-neo-text">OFF</span> — tanpa jeda, buat post manual atau infra yang sudah capable (tanpa batas 5 menit). Risiko: publish bisa mati di tengah jalan kalau mesin trial ke-stop.
                    </p>
                    {!staggerLoaded && <p className="text-[10px] text-neo-text/50 mt-2 italic">Memuat pengaturan…</p>}
                 </div>
                 <button
                    role="switch"
                    aria-checked={staggerEnabled}
                    aria-label="Delay 10 menit antar publish"
                    disabled={!staggerLoaded || staggerSaving}
                    onClick={handleStaggerToggle}
                    className={`shrink-0 w-14 h-8 rounded-full border-2 border-neo-border relative transition-all disabled:opacity-50 disabled:cursor-not-allowed ${staggerEnabled ? 'bg-brand-yellow' : 'bg-neo-bg'}`}
                    style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                 >
                    <span className={`absolute top-[3px] w-5 h-5 rounded-full bg-neo-text border-2 border-neo-border transition-all ${staggerEnabled ? 'left-[29px]' : 'left-[3px]'}`} />
                 </button>
              </div>
           </div>

           <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-8" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
              <h3 className="text-xl font-black text-neo-text mb-8 border-b-2 border-neo-border pb-4">Library Retention</h3>
              <div className="flex items-start justify-between gap-6">
                 <div>
                    <p className="text-sm font-black text-neo-text flex items-center gap-2">
                       <Trash2 size={14} /> Simpan konten Library 7 hari
                    </p>
                    <p className="text-xs text-neo-text/65 mt-2 leading-relaxed">
                       <span className="font-black text-neo-text">ON</span> — file video di Supabase tidak langsung dihapus setelah semua publish selesai; baru dihapus 7 hari setelah publish, supaya masih bisa di-republish dari Library.
                       {' '}<span className="font-black text-neo-text">OFF</span> — hapus langsung setelah semua publish selesai (hemat storage, tapi republish butuh re-upload file).
                    </p>
                    {!retentionLoaded && <p className="text-[10px] text-neo-text/50 mt-2 italic">Memuat pengaturan…</p>}
                 </div>
                 <button
                    role="switch"
                    aria-checked={retentionEnabled}
                    aria-label="Simpan konten Library 7 hari"
                    disabled={!retentionLoaded || retentionSaving}
                    onClick={handleRetentionToggle}
                    className={`shrink-0 w-14 h-8 rounded-full border-2 border-neo-border relative transition-all disabled:opacity-50 disabled:cursor-not-allowed ${retentionEnabled ? 'bg-brand-yellow' : 'bg-neo-bg'}`}
                    style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                 >
                    <span className={`absolute top-[3px] w-5 h-5 rounded-full bg-neo-text border-2 border-neo-border transition-all ${retentionEnabled ? 'left-[29px]' : 'left-[3px]'}`} />
                 </button>
              </div>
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
              <p className="text-[10px] text-neo-text/30 font-bold uppercase tracking-widest">Version v{APP_VERSION}</p>
           </div>
        </div>
      </div>
    </div>
  );
}
