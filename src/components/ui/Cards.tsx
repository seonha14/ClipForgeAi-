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
      whileHover={hoverable ? { y: -2 } : {}}
      className={cn(
        "bg-neo-surface border-3 border-neo-border rounded-lg p-6 relative overflow-hidden transition-all duration-150",
        hoverable && "hover:translate-x-[-2px] hover:translate-y-[-2px]",
        className
      )}
      style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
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
    <GlassCard className={cn("p-5", className)}>
      <div className="flex justify-between items-start mb-4">
        <p className="text-neo-text/70 text-xs font-black uppercase tracking-wider">{label}</p>
        <div 
          className="p-2 bg-brand-cyan/20 rounded-lg text-brand-cyan border-2 border-neo-border"
          style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
        >
          <Icon size={16} />
        </div>
      </div>
      <div className="flex items-end gap-2">
        <h3 className="text-2xl font-black text-neo-text tracking-tight">{value}</h3>
        {trend && (
          <span className={cn(
            "text-[10px] font-black pb-1 px-1.5 py-0.5 rounded border-2 border-neo-border",
            trend.isPositive ? "bg-emerald-200 text-emerald-800" : "bg-rose-200 text-rose-800"
          )}>
            {trend.isPositive ? '+' : '-'}{Math.abs(trend.value)}%
          </span>
        )}
      </div>
    </GlassCard>
  );
}

export function SectionHeader({ title, description, badge, activeTab, className }: { title: string; description?: string; badge?: string; activeTab?: string; className?: string }) {
  return (
    <div className={cn("mb-10", className)}>
       <div className="flex items-center gap-3 mb-2">
        {badge && (
          <span 
            className="px-3 py-1 bg-brand-cyan/20 text-neo-text text-[10px] font-black uppercase tracking-widest rounded-md border-2 border-neo-border"
            style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
          >
            {badge}
          </span>
        )}
      </div>
      <h1 className="text-4xl font-black text-neo-text mb-2">{title}</h1>
      {description && <p className="text-neo-text/80 text-lg font-medium max-w-2xl">{description}</p>}
    </div>
  );
}

export function Badge({ children, variant = 'default', className }: { children: React.ReactNode, variant?: 'default' | 'success' | 'warning' | 'error' | 'info', className?: string, key?: React.Key }) {
  const variants = {
    default: 'bg-neo-bg text-neo-text border-neo-border',
    success: 'bg-emerald-200 text-emerald-900 border-neo-border',
    warning: 'bg-amber-200 text-amber-900 border-neo-border',
    error: 'bg-rose-200 text-rose-900 border-neo-border',
    info: 'bg-cyan-200 text-cyan-900 border-neo-border',
  };
  
  return (
    <span 
      className={cn("px-2.5 py-0.5 rounded-md text-xs font-black border-2 uppercase tracking-wider", variants[variant], className)}
      style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
    >
      {children}
    </span>
  );
}
