/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { cn } from '../../lib/utils';
import { motion } from 'motion/react';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  hoverable?: boolean;
}

export function GlassCard({ children, className, id, hoverable = true, ...props }: GlassCardProps) {
  return (
    <motion.div
      id={id}
      whileHover={hoverable ? { y: -2, scale: 1.002 } : {}}
      className={cn(
        "glass rounded-2xl p-6 relative overflow-hidden transition-all duration-300",
        hoverable && "hover:border-slate-700 hover:bg-slate-900/60 shadow-xl shadow-black/20",
        className
      )}
      {...(props as any)}
    >
      {children}
    </motion.div>
  );
}

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ElementType;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  className?: string;
}

export function StatCard({ label, value, icon: Icon, trend, className }: StatCardProps) {
  return (
    <GlassCard className={cn("p-5 border-slate-800/60 backdrop-blur-md", className)}>
      <div className="flex justify-between items-start mb-4">
        <p className="text-slate-400 text-xs font-medium uppercase tracking-wider">{label}</p>
        <div className="p-2 bg-slate-800/50 rounded-lg text-brand-cyan border border-slate-700/50">
          <Icon size={16} />
        </div>
      </div>
      <div className="flex items-end gap-2">
        <h3 className="text-2xl font-bold text-white tracking-tight">{value}</h3>
        {trend && (
          <span className={cn(
            "text-[10px] font-bold pb-1",
            trend.isPositive ? "text-cyan-400" : "text-rose-400"
          )}>
            {trend.isPositive ? '+' : '-'}{Math.abs(trend.value)}%
          </span>
        )}
      </div>
    </GlassCard>
  );
}

export function SectionHeader({ title, description, badge, activeTab }: { title: string; description?: string; badge?: string; activeTab?: string }) {
  return (
    <div className="mb-10">
       <div className="flex items-center gap-3 mb-2">
        {badge && (
          <span className="px-3 py-1 bg-brand-cyan/10 text-brand-cyan text-[10px] font-bold uppercase tracking-widest rounded-full border border-brand-cyan/20">
            {badge}
          </span>
        )}
      </div>
      <h1 className="text-4xl font-display font-bold text-white mb-2">{title}</h1>
      {description && <p className="text-slate-400 text-lg max-w-2xl">{description}</p>}
    </div>
  );
}

export function Badge({ children, variant = 'default', className }: { children: React.ReactNode, variant?: 'default' | 'success' | 'warning' | 'error' | 'info', className?: string, key?: React.Key }) {
  const variants = {
    default: 'bg-white/5 text-slate-300 border-white/10',
    success: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    warning: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    error: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    info: 'bg-brand-cyan/10 text-brand-cyan border-brand-cyan/20',
  };
  
  return (
    <span className={cn("px-2.5 py-0.5 rounded-full text-xs font-medium border", variants[variant], className)}>
      {children}
    </span>
  );
}
