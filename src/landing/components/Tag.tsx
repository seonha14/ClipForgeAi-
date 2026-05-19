/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { cn } from '../../lib/utils';

type TagVariant = 'default' | 'yellow' | 'orange' | 'pink' | 'purple' | 'cyan' | 'lime' | 'ink';

interface TagProps {
  children: React.ReactNode;
  variant?: TagVariant;
  icon?: React.ReactNode;
  className?: string;
  /** Add a hard ink shadow. Default true — Neo Brutalism baseline. */
  shadow?: boolean;
  /** Slight rotation for sticker-feel. e.g. -3, 4. */
  rotate?: number;
}

const VARIANT_CLASSES: Record<TagVariant, string> = {
  default: 'bg-neo-surface text-neo-text',
  yellow: 'bg-brand-yellow text-neo-text',
  orange: 'bg-brand-orange text-neo-text',
  pink: 'bg-brand-pink text-neo-text',
  purple: 'bg-brand-purple text-white',
  cyan: 'bg-brand-cyan text-neo-text',
  lime: 'bg-brand-lime text-neo-text',
  ink: 'bg-neo-text text-neo-bg',
};

/**
 * Uppercase mono pill — the Neo Brutalism eyebrow tag used on every section.
 * Keeps the visual rhythm consistent across the landing.
 */
export default function Tag({
  children,
  variant = 'default',
  icon,
  className,
  shadow = true,
  rotate,
}: TagProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md',
        'border-2 border-neo-border',
        'font-mono font-bold text-[10px] uppercase tracking-[0.2em] leading-none',
        'whitespace-nowrap',
        VARIANT_CLASSES[variant],
        className,
      )}
      style={{
        boxShadow: shadow ? '2px 2px 0px 0px #1a1a1a' : undefined,
        transform: rotate ? `rotate(${rotate}deg)` : undefined,
      }}
    >
      {icon && <span className="shrink-0 -ml-0.5 flex items-center">{icon}</span>}
      {children}
    </span>
  );
}
