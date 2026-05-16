import React from 'react';
import { useStore } from '../store/useStore';
import { Zap, ShieldAlert, Clock, RefreshCw } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';

export const QuotaMonitor: React.FC = () => {
  const { quotaStatus, lastRefresh, isLoading, refreshUnifiedAnalytics } = useStore();

  if (!quotaStatus) return null;

  const percentage = Math.min(100, (quotaStatus.estimatedUsed / quotaStatus.limit) * 100);
  const isHigh = percentage > 80;

  return (
    <div className="bg-slate-900/40 border border-white/5 rounded-xl p-4 overflow-hidden relative">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={cn(
            "p-1.5 rounded-lg",
            isHigh ? "bg-rose-500/20 text-rose-400" : "bg-cyan-500/20 text-cyan-400"
          )}>
            {isHigh ? <ShieldAlert size={14} /> : <Zap size={14} />}
          </div>
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">YouTube Quota</h4>
            <p className="text-[10px] text-slate-400 font-medium">Daily API Usage Estimate</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          {lastRefresh && (
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-500">
              <Clock size={10} />
              <span>{new Date(lastRefresh).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          )}
          <button 
            onClick={() => refreshUnifiedAnalytics()}
            disabled={isLoading}
            className={cn(
              "p-1.5 rounded-lg transition-all",
              isLoading ? "bg-white/5 text-slate-400" : "bg-white/10 text-white hover:bg-white/20"
            )}
          >
            <RefreshCw size={14} className={cn(isLoading && "animate-spin")} />
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${percentage}%` }}
            className={cn(
              "h-full rounded-full transition-colors",
              percentage > 90 ? "bg-rose-500" : percentage > 70 ? "bg-amber-500" : "bg-cyan-500"
            )}
          />
        </div>
        
        <div className="flex justify-between items-end">
          <div className="flex flex-col">
             <span className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">Status</span>
             <span className={cn(
               "text-[10px] font-black uppercase",
               quotaStatus.safeMode ? "text-amber-400" : "text-emerald-400"
             )}>
               {quotaStatus.safeMode ? "Quota-Safe Mode" : "Realtime Active"}
             </span>
          </div>
          
          <div className="text-right">
            <span className="text-xs font-mono font-bold text-white">
              {quotaStatus.estimatedUsed.toLocaleString()} / {quotaStatus.limit.toLocaleString()}
            </span>
            <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest leading-none">Units</p>
          </div>
        </div>
      </div>

      {quotaStatus.safeMode && (
        <div className="mt-3 px-2 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg flex items-center gap-2">
           <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
           <p className="text-[9px] text-amber-500 font-bold uppercase">Background sync disabled to save quota</p>
        </div>
      )}
    </div>
  );
};
