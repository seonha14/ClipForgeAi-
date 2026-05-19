/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Platform } from '../../types';

interface PlatformIconProps {
  name: Platform;
  size?: number;
  className?: string;
  /** Use brand color fill instead of monochrome ink. */
  colored?: boolean;
}

const COLORS: Record<Platform, string> = {
  tiktok: '#000000',
  youtube: '#FF0033',
  instagram: '#E1306C',
  facebook_reels: '#1877F2',
};

/**
 * Brand-accurate (but stylistically simplified) platform glyphs.
 * Inline SVGs — no external dependencies, no asset pipeline.
 */
export default function PlatformIcon({ name, size = 24, className, colored = false }: PlatformIconProps) {
  const fill = colored ? COLORS[name] : 'currentColor';

  switch (name) {
    case 'tiktok':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="TikTok">
          <path
            fill={fill}
            d="M19.6 6.6a5.4 5.4 0 0 1-3.4-1.2V15a5.6 5.6 0 1 1-5.6-5.6h.4v2.7h-.4a2.9 2.9 0 1 0 2.9 2.9V2h2.7a4 4 0 0 0 .07.74A4 4 0 0 0 19.6 5.6Z"
          />
        </svg>
      );
    case 'youtube':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="YouTube Shorts">
          <path
            fill={fill}
            d="M21.6 7.2A2.5 2.5 0 0 0 19.8 5.4C18 5 12 5 12 5s-6 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 9 2 12 2 12s0 3 .4 4.8a2.5 2.5 0 0 0 1.8 1.8C6 19 12 19 12 19s6 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8C22 15 22 12 22 12s0-3-.4-4.8ZM10 15V9l5 3-5 3Z"
          />
        </svg>
      );
    case 'instagram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="Instagram Reels">
          <path
            fill="none"
            stroke={fill}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M3 7.5A4.5 4.5 0 0 1 7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9Z"
          />
          <circle cx="12" cy="12" r="3.5" fill="none" stroke={fill} strokeWidth="2" />
          <circle cx="17.5" cy="6.5" r="1.1" fill={fill} />
        </svg>
      );
    case 'facebook_reels':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-label="Facebook Reels">
          <path
            fill={fill}
            d="M22 12a10 10 0 1 0-11.6 9.9V15h-2.5v-3h2.5V9.8c0-2.5 1.5-3.8 3.7-3.8 1.1 0 2.2.2 2.2.2v2.4H15c-1.2 0-1.6.7-1.6 1.5V12h2.7l-.4 3h-2.3v6.9A10 10 0 0 0 22 12Z"
          />
        </svg>
      );
  }
}

/**
 * Display label for a platform (used in cards and chips).
 */
export const PLATFORM_LABELS: Record<Platform, string> = {
  tiktok: 'TikTok',
  youtube: 'YouTube Shorts',
  instagram: 'Instagram Reels',
  facebook_reels: 'Facebook Reels',
};

/**
 * Brand-aligned tinted background for each platform card (uses our palette,
 * not the platform's exact brand color, so the design stays cohesive).
 */
export const PLATFORM_TINTS: Record<Platform, { bg: string; text: string }> = {
  tiktok: { bg: 'bg-brand-cyan/20', text: 'text-neo-text' },
  youtube: { bg: 'bg-brand-orange/25', text: 'text-neo-text' },
  instagram: { bg: 'bg-brand-pink/25', text: 'text-neo-text' },
  facebook_reels: { bg: 'bg-brand-purple/20', text: 'text-neo-text' },
};
