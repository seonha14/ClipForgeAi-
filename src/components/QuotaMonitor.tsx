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
    <div 
      className="bg-neo-surface border-3 border-neo-border rounded-lg p-4 overflow-hidden relative"
      style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={cn(
            "p-1.5 rounded-lg border-2 border-neo-border",
            isHigh ? "bg-rose-200 text-rose-700" : "bg-cyan-200 text-cyan-700"
          )}
            style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
          >
            {isHigh ? <ShieldAlert size={14} /> : <Zap size={14} />}
          </div>
          <div>
            <h4 className="text-xs font-black text-neo-text uppercase tracking-wider">YouTube Quota</h4>
            <p className="text-[10px] text-neo-text/60 font-bold">Daily API Usage Estimate</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          {lastRefresh && (
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-neo-text/50">
              <Clock size={10} />
              <span>{new Date(lastRefresh).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          )}
          <button 
            onClick={() => refreshUnifiedAnalytics()}
            disabled={isLoading}
            className={cn(
              "p-1.5 rounded-lg transition-all border-2 border-neo-border",
              isLoading ? "bg-neo-bg text-neo-text/40" : "bg-brand-yellow text-neo-text hover:bg-brand-orange"
            )}
            style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
          >
            <RefreshCw size={14} className={cn(isLoading && "animate-spin")} />
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <div className="h-3 w-full bg-neo-bg border-2 border-neo-border rounded-sm overflow-hidden">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${percentage}%` }}
            className={cn(
              "h-full transition-colors",
              percentage > 90 ? "bg-rose-400" : percentage > 70 ? "bg-amber-400" : "bg-brand-cyan"
            )}
          />
        </div>
        
        <div className="flex justify-between items-end">
          <div className="flex flex-col">
             <span className="text-[10px] text-neo-text/50 font-black uppercase tracking-tighter">Status</span>
             <span className={cn(
               "text-[10px] font-black uppercase",
               quotaStatus.safeMode ? "text-amber-700" : "text-emerald-700"
             )}>
               {quotaStatus.safeMode ? "Quota-Safe Mode" : "Realtime Active"}
             </span>
          </div>
          
          <div className="text-right">
            <span className="text-xs font-mono font-black text-neo-text">
              {quotaStatus.estimatedUsed.toLocaleString()} / {quotaStatus.limit.toLocaleString()}
            </span>
            <p className="text-[9px] text-neo-text/50 font-black uppercase tracking-widest leading-none">Units</p>
          </div>
        </div>
      </div>

      {quotaStatus.safeMode && (
        <div 
          className="mt-3 px-2 py-1.5 bg-amber-100 border-2 border-neo-border rounded-lg flex items-center gap-2"
          style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
        >
           <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
           <p className="text-[9px] text-amber-800 font-black uppercase">Background sync disabled to save quota</p>
        </div>
      )}
    </div>
  );
};
