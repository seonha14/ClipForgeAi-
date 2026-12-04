/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Backend-only error classification for publish/scheduling failures.
 *
 * Centralizes the logic for determining whether a publish error is:
 *   - RETRYABLE: transient/network issues that may resolve on retry
 *   - NON_RETRYABLE: permanent/policy failures where retrying is pointless
 *     or harmful (e.g., quota exceeded, account revoked)
 *   - UNKNOWN: unrecognized errors that fall back to existing behavior
 *
 * This module is consumed by the scheduler retry handler in server.ts.
 * It does NOT affect frontend UI — classification is for backend operational
 * logic and structured logging only.
 */

export type ErrorCategory = 'RETRYABLE' | 'NON_RETRYABLE' | 'UNKNOWN';

export interface ClassifiedError {
  category: ErrorCategory;
  reason: string;
  /** Original error message preserved for logging/last_error persistence */
  originalMessage: string;
}

// ---------------------------------------------------------------------------
// Pattern lists — case-insensitive substring/regex matching against
// error.message (and optionally error.code from googleapis / TikTok SDK).
// ---------------------------------------------------------------------------

const NON_RETRYABLE_PATTERNS: Array<string | RegExp> = [
  // Quota / rate-limit (platform won't clear within a retry window)
  'quota',
  'exceeded the number of videos',
  'upload limit',
  'rate limit',
  'rateLimitExceeded',
  'dailyLimitExceeded',
  'uploadLimitExceeded',
  'userRateLimitExceeded',
  'too many requests',

  // Auth / permission (requires user action to fix)
  'invalid_grant',
  'invalid_client',
  'access_token_invalid',
  'unauthorized_user',
  'scope_not_authorized',
  'permission denied',
  'permission_denied',
  'forbidden',
  'oauth',
  'revoked',
  'token has been expired or revoked',
  'please reconnect',

  // Account / resource issues
  'account not found',
  'account suspended',
  'channel not found',
  'not found',
  'invalid account',
  'account_id',

  // Content policy / validation (video won't ever be accepted as-is)
  'policy',
  'violat',                   // "violation", "violates"
  'rejected',
  'content id',
  'copyright',
  'invalid_param',
  'invalid visibility',
  'file_format_check_failed',
  'video_format',
  'unsupported platform',
  'spam_risk',
  'selfDeclaredMadeForKids',
  // TikTok audit gate: unaudited app + public target account. Retrying
  // never helps — needs the account set to Private or the audit to pass.
  'unaudited_client_can_only_post_to_private_accounts',

  // Simulated URL guard
  'simulated video url',
  'please upload a real video',

  // DEF-10: a deleted/expired video source fails fast instead of burning
  // 3 retries — the file will not come back on its own.
  'video fetch failed',
  'could not re-sign video url',
];

const RETRYABLE_PATTERNS: Array<string | RegExp> = [
  // Network / connectivity
  'econnreset',
  'econnrefused',
  'etimedout',
  'enotfound',
  'epipe',
  'enetunreach',
  'socket hang up',
  'network',
  'timeout',
  'timed out',
  'connection reset',
  'dns',

  // Transient server errors from providers
  /5\d{2}/,                   // 500, 502, 503, 504 etc.
  'internal server error',
  'service unavailable',
  'bad gateway',
  'gateway timeout',
  'temporarily unavailable',
  'try again',
  'retry',

  // Transient TikTok processing states
  'still processing',
  'processing',
];

// ---------------------------------------------------------------------------
// Core classification function
// ---------------------------------------------------------------------------

/**
 * Classify a publish/scheduling error for retry decision-making.
 *
 * Priority: NON_RETRYABLE wins over RETRYABLE if both match (a quota error
 * phrased as "temporarily unavailable" is still permanent within our window).
 *
 * @param error - The caught Error (or any thrown value)
 * @returns ClassifiedError with category, short reason, and original message
 */
export function classifyPublishError(error: unknown): ClassifiedError {
  const message = extractMessage(error);
  const lowerMsg = message.toLowerCase();

  // Check NON_RETRYABLE first (takes priority)
  for (const pattern of NON_RETRYABLE_PATTERNS) {
    if (matches(lowerMsg, pattern)) {
      return {
        category: 'NON_RETRYABLE',
        reason: typeof pattern === 'string' ? pattern : pattern.source,
        originalMessage: message,
      };
    }
  }

  // Check RETRYABLE
  for (const pattern of RETRYABLE_PATTERNS) {
    if (matches(lowerMsg, pattern)) {
      return {
        category: 'RETRYABLE',
        reason: typeof pattern === 'string' ? pattern : pattern.source,
        originalMessage: message,
      };
    }
  }

  // Fallback
  return {
    category: 'UNKNOWN',
    reason: 'unrecognized error pattern',
    originalMessage: message,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function extractMessage(error: unknown): string {
  if (error instanceof Error) return error.message || '';
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object') {
    // googleapis errors often nest under response.data.error.message
    const any = error as any;
    return (
      any.message ||
      any.response?.data?.error?.message ||
      any.error?.message ||
      JSON.stringify(error)
    );
  }
  return String(error ?? '');
}

function matches(lowerMsg: string, pattern: string | RegExp): boolean {
  if (typeof pattern === 'string') {
    return lowerMsg.includes(pattern.toLowerCase());
  }
  return pattern.test(lowerMsg);
}
