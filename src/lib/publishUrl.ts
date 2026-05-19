/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ScheduledUpload } from '../types';

/**
 * Resolve a public live URL from a ScheduledUpload's persisted publishResult,
 * or null when the post exists on-platform but has no public/share URL we
 * can link to (e.g. TikTok app-unaudited Direct Post lands as SELF_ONLY /
 * private and only the creator can see it inside the app).
 *
 * This must stay in sync with how the backend writes publish_result. The
 * Distribution Queue ("View Live" button) and the Content Calendar (inline
 * status pill) both depend on it, so it's lifted out of the queue page to
 * keep behavior identical and avoid drift.
 *
 * Accepts a loosely-typed input so calendar code can pass any object with a
 * `publishResult`/`publish_result` field without forcing a full
 * ScheduledUpload reconstruction. Also accepts a `platform` hint (from the
 * parent ScheduledUpload row) so we can construct fallback URLs for platforms
 * that have a known permalink pattern even when the explicit URL field wasn't
 * persisted (e.g. legacy Facebook Reels rows from before PR #47).
 */
export function getPublicLiveUrl(
  item: Pick<ScheduledUpload, 'publishResult'> | { publish_result?: unknown; platform?: string } | null | undefined
): string | null {
  if (!item || typeof item !== 'object') return null;

  const result: any =
    (item as any).publishResult ?? (item as any).publish_result ?? null;
  if (!result || typeof result !== 'object') return null;

  // 1. Check explicit URL fields (order: most specific → generic)
  const direct =
    result.permalink_url ||
    result.permalink ||
    result.videoUrl ||
    result.video_url ||
    result.shareUrl ||
    result.share_url ||
    result.publicUrl ||
    result.public_url;
  if (typeof direct === 'string' && /^https?:\/\//i.test(direct)) return direct;

  // 2. Check nested raw object (TikTok status/fetch response)
  const raw = result.raw;
  if (raw && typeof raw === 'object') {
    const rawShare = raw.share_url || raw.shareUrl;
    if (typeof rawShare === 'string' && /^https?:\/\//i.test(rawShare)) {
      return rawShare;
    }
  }

  // 3. Construct fallback permalink from videoId for Facebook Reels.
  //    Facebook Reels are accessible at https://www.facebook.com/reel/{videoId}
  //    when published with video_state=PUBLISHED. This covers legacy rows
  //    from before PR #47 added explicit permalink_url verification.
  const platform: string | undefined = (item as any).platform;
  if (platform === 'facebook_reels' && result.videoId) {
    return `https://www.facebook.com/reel/${result.videoId}`;
  }

  return null;
}
