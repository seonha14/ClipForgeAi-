/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Upload } from 'lucide-react';
import { cn } from '../../lib/utils';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Hide the wordmark and only show the icon glyph. Useful in compact spaces. */
  iconOnly?: boolean;
}

const SIZES = {
  sm: { box: 'w-8 h-8', icon: 14, text: 'text-lg', shadow: '2px 2px 0px 0px #1a1a1a' },
  md: { box: 'w-10 h-10', icon: 18, text: 'text-xl', shadow: '3px 3px 0px 0px #1a1a1a' },
  lg: { box: 'w-14 h-14', icon: 26, text: 'text-3xl', shadow: '4px 4px 0px 0px #1a1a1a' },
} as const;

/**
 * Upload in — primary wordmark.
 * Yellow icon block + display wordmark with the "in" set in brand purple.
 */
export default function Logo({ size = 'md', className, iconOnly = false }: LogoProps) {
  const s = SIZES[size];
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div
        className={cn(
          'bg-brand-yellow border-3 border-neo-border rounded-lg flex items-center justify-center shrink-0',
          s.box,
        )}
        style={{ boxShadow: s.shadow }}
        aria-hidden
      >
        <Upload className="text-neo-text" strokeWidth={2.75} size={s.icon} />
      </div>
      {!iconOnly && (
        <span className={cn('font-black tracking-tight text-neo-text leading-none', s.text)}>
          Upload<span className="text-brand-purple">.in</span>
        </span>
      )}
    </div>
  );
}
