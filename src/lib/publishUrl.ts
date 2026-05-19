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
 * ScheduledUpload reconstruction.
 */
export function getPublicLiveUrl(
  item: Pick<ScheduledUpload, 'publishResult'> | { publish_result?: unknown } | null | undefined
): string | null {
  if (!item || typeof item !== 'object') return null;

  const result: any =
    (item as any).publishResult ?? (item as any).publish_result ?? null;
  if (!result || typeof result !== 'object') return null;

  const direct =
    result.videoUrl ||
    result.video_url ||
    result.shareUrl ||
    result.share_url ||
    result.publicUrl ||
    result.public_url ||
    result.permalink_url ||
    result.permalink;
  if (typeof direct === 'string' && /^https?:\/\//i.test(direct)) return direct;

  const raw = result.raw;
  if (raw && typeof raw === 'object') {
    const rawShare = raw.share_url || raw.shareUrl;
    if (typeof rawShare === 'string' && /^https?:\/\//i.test(rawShare)) {
      return rawShare;
    }
  }

  return null;
}
