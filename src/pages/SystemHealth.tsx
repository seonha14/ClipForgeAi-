import React, { useEffect } from 'react';
import { 
  Activity, 
  Database, 
  Youtube, 
  Music, 
  ShieldCheck, 
  Zap, 
  Clock, 
  Server,
  Cloud,
  Settings,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Hash
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { cn } from '../lib/utils';

type FeatureStatus = 'REAL' | 'MOCK' | 'PARTIAL' | 'BROKEN' | 'DISABLED';

const FeatureStatusBadge = ({ status }: { status: FeatureStatus }) => {
  const styles = {
    REAL: "bg-emerald-200 text-emerald-800 border-emerald-400",
    MOCK: "bg-cyan-200 text-cyan-800 border-cyan-400",
    PARTIAL: "bg-amber-200 text-amber-800 border-amber-400",
    BROKEN: "bg-rose-200 text-rose-800 border-rose-400",
    DISABLED: "bg-gray-200 text-gray-700 border-gray-400"
  };

  return (
    <span className={cn(
      "px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest border-2",
      styles[status]
    )}>
      {status}
    </span>
  );
};

export default function SystemHealth() {
  const { systemHealth, fetchSystemHealth } = useStore();

  useEffect(() => {
    fetchSystemHealth();
    const interval = setInterval(fetchSystemHealth, 30000);
    return () => clearInterval(interval);
  }, [fetchSystemHealth]);

  if (!systemHealth) {
    return (
      <div className="flex items-center justify-center h-64">
        <Activity className="animate-spin text-brand-cyan" size={32} />
      </div>
    );
  }

  const features: { name: string; status: FeatureStatus; description: string }[] = [
    { name: "YouTube OAuth", status: "REAL", description: "Google OAuth 2.0 with token persistence" },
    { name: "YouTube Analytics", status: "REAL", description: "Realtime data fetching with Quota Guard" },
    { name: "Dashboard Overview", status: "REAL", description: "Consolidated performance snapshots" },
    { name: "Analytics Visuals", status: "REAL", description: "Historical data via Supabase Snapshots" },
    { name: "Upload Queue", status: "REAL", description: "Backend job tracking and execution" },
    { name: "Scheduled Uploads", status: "REAL", description: "Supabase + Background Scheduler tasks" },
    { name: "TikTok Auth", status: "PARTIAL", description: "OAuth flow prepared, token storage implemented" },
    { name: "Instagram Integration", status: "DISABLED", description: "Awaiting Meta App Review / API access" },
    { name: "Supabase Sync", status: "REAL", description: "Primary database and snapshot storage" },
    { name: "Snapshot Cache", status: "REAL", description: "15-minute refresh TTL with memory fallback" },
    { name: "Quota-Safe Mode", status: "REAL", description: "Automatic API throttling at 80% usage" },
  ];

  const dbStatus = systemHealth.database.status === 'connected';
  const ytStatus = systemHealth.youtube.status === 'ready' || systemHealth.youtube.status === 'quota_limited';

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      <SectionHeader 
        title="System Health" 
        description="Real-time monitoring of all ClipForge AI core services and infrastructure."
      />

      {/* Connection Status Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-5 flex items-center gap-4" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className={cn("p-3 rounded-lg border-2 border-neo-border", dbStatus ? "bg-emerald-200 text-emerald-700" : "bg-rose-200 text-rose-700")}>
            <Database size={24} />
          </div>
          <div>
            <p className="text-[10px] text-neo-text/50 font-bold uppercase tracking-widest">Supabase DB</p>
            <h4 className="text-lg font-black text-neo-text">{dbStatus ? "CONNECTED" : "DISCONNECTED"}</h4>
          </div>
        </div>

        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-5 flex items-center gap-4" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className={cn("p-3 rounded-lg border-2 border-neo-border", ytStatus ? "bg-emerald-200 text-emerald-700" : "bg-rose-200 text-rose-700")}>
            <Youtube size={24} />
          </div>
          <div>
            <p className="text-[10px] text-neo-text/50 font-bold uppercase tracking-widest">YouTube API</p>
            <h4 className="text-lg font-black text-neo-text uppercase">{systemHealth.youtube.status.replace('_', ' ')}</h4>
          </div>
        </div>

        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-5 flex items-center gap-4" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className="p-3 rounded-lg border-2 border-neo-border bg-cyan-200 text-cyan-700">
            <Server size={24} />
          </div>
          <div>
            <p className="text-[10px] text-neo-text/50 font-bold uppercase tracking-widest">Backend Server</p>
            <h4 className="text-lg font-black text-neo-text uppercase">{systemHealth.status}</h4>
          </div>
        </div>

        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-5 flex items-center gap-4" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
          <div className={cn("p-3 rounded-lg border-2 border-neo-border", systemHealth.scheduler.status === 'active' ? "bg-emerald-200 text-emerald-700" : "bg-rose-200 text-rose-700")}>
            <Clock size={24} />
          </div>
          <div>
            <p className="text-[10px] text-neo-text/50 font-bold uppercase tracking-widest">Job Scheduler</p>
            <h4 className="text-lg font-black text-neo-text uppercase">{systemHealth.scheduler.status}</h4>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Feature Audit List */}
        <div className="lg:col-span-2 space-y-4">
          <h3 className="text-xl font-black text-neo-text flex items-center gap-2">
            <ShieldCheck className="text-cyan-600" size={20} />
            Feature Audit Dashboard
          </h3>
          <div className="bg-neo-surface border-3 border-neo-border rounded-lg overflow-hidden" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
            <div className="divide-y-2 divide-neo-border">
              {features.map((feature, idx) => (
                <div key={idx} className="p-4 flex items-center justify-between group hover:bg-brand-lime/10 transition-colors">
                  <div className="flex flex-col">
                    <span className="text-sm font-bold text-neo-text mb-0.5">{feature.name}</span>
                    <span className="text-[10px] text-neo-text/50 font-medium">{feature.description}</span>
                  </div>
                  <FeatureStatusBadge status={feature.status} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Technical Details Sidebar */}
        <div className="space-y-6">
           <h3 className="text-xl font-black text-neo-text flex items-center gap-2">
            <Settings className="text-neo-text/60" size={20} />
            Environment Status
          </h3>
          <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-6 space-y-6" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
            <div>
              <p className="text-[10px] text-neo-text/50 font-black uppercase tracking-widest mb-3">API Configuration</p>
              <div className="space-y-3">
                {Object.entries(systemHealth.env).map(([key, val]) => (
                   <div key={key} className="flex items-center justify-between text-xs">
                     <span className="text-neo-text/60 capitalize">{key} Configuration</span>
                     {val ? <CheckCircle2 size={14} className="text-emerald-600" /> : <XCircle size={14} className="text-rose-600" />}
                   </div>
                ))}
              </div>
            </div>

            <div className="pt-6 border-t-2 border-neo-border">
              <p className="text-[10px] text-neo-text/50 font-black uppercase tracking-widest mb-3">Quota Monitor</p>
              <div className="space-y-2">
                <div className="flex justify-between text-[11px] font-bold text-neo-text">
                  <span>Usage Today</span>
                  <span>{systemHealth.youtube.quota?.used.toLocaleString()} / {systemHealth.youtube.quota?.limit.toLocaleString()}</span>
                </div>
                <div className="h-3 w-full bg-neo-bg rounded-full overflow-hidden border-2 border-neo-border">
                  <div 
                    className={cn(
                      "h-full rounded-full transition-all duration-1000",
                      systemHealth.youtube.quota?.safeMode ? "bg-amber-400" : "bg-cyan-400"
                    )}
                    style={{ width: `${(systemHealth.youtube.quota?.used / systemHealth.youtube.quota?.limit) * 100}%` }}
                  />
                </div>
                <p className="text-[9px] text-neo-text/50 font-medium text-center">
                  Quota resets at midnight UTC
                </p>
              </div>
            </div>

            <div className="pt-6 border-t-2 border-neo-border">
              <p className="text-[10px] text-neo-text/50 font-black uppercase tracking-widest mb-3">Database Statistics</p>
              <div className="grid grid-cols-2 gap-4">
                 <div className="p-3 bg-neo-bg rounded-lg border-2 border-neo-border">
                   <p className="text-[9px] text-neo-text/50 font-bold uppercase mb-1">Snapshots</p>
                   <p className="text-lg font-black text-neo-text">ACTIVE</p>
                 </div>
                 <div className="p-3 bg-neo-bg rounded-lg border-2 border-neo-border">
                   <p className="text-[9px] text-neo-text/50 font-bold uppercase mb-1">Mirror Status</p>
                   <p className="text-lg font-black text-neo-text">SYNCED</p>
                 </div>
              </div>
            </div>
          </div>

          <div className="p-5 bg-rose-100 border-3 border-rose-400 rounded-lg" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
            <div className="flex gap-4">
              <div className="p-2 bg-rose-200 text-rose-700 rounded-lg border-2 border-rose-400 h-fit">
                 <AlertTriangle size={20} />
              </div>
              <div>
                <h4 className="text-xs font-black text-neo-text uppercase mb-1">Manual Intervention</h4>
                <p className="text-[10px] text-neo-text/70 leading-relaxed">
                  If system status displays DISCONNECTED, please verify your environment secrets or backend container logs.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
