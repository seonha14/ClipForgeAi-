/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Shared upload validation helpers.
 *
 * This module is intentionally pure (no imports, no side effects) so that it
 * can be consumed safely from BOTH the React client (e.g.
 * `src/pages/UploadCenter.tsx`) and the Express server (`server.ts`). The
 * server's esbuild bundle inlines this file at build time.
 */

/**
 * Human-readable error message used whenever a simulated/placeholder video URL
 * is encountered where a real, publicly reachable video URL is required.
 *
 * Surface this string in toasts/HTTP error responses so the messaging stays
 * consistent across the client and the server.
 */
export const SIMULATED_VIDEO_ERROR = "Please upload a real video file first.";

/**
 * Stable machine-readable sentinel for a simulated/placeholder video URL
 * rejection. Prefer matching on `(err as any).code === SIMULATED_VIDEO_URL_CODE`
 * (or the typed `SimulatedVideoUrlError` class below) over comparing
 * `err.message` to `SIMULATED_VIDEO_ERROR`. Wrapping the error message anywhere
 * in the call chain (e.g. `new Error('Pre-flight: ' + e.message)`) would
 * silently break the message-equality classifier and downgrade a "terminal,
 * no retry" failure into a "transient, retry up to 3" failure.
 */
export const SIMULATED_VIDEO_URL_CODE = "SIMULATED_VIDEO_URL";

/**
 * Typed Error subclass for simulated/placeholder video URL rejections. Carries
 * the stable `code = SIMULATED_VIDEO_URL_CODE` sentinel so callers can classify
 * the failure without string-matching the human-readable message.
 */
export class SimulatedVideoUrlError extends Error {
  public readonly code: string = SIMULATED_VIDEO_URL_CODE;
  constructor(message: string = SIMULATED_VIDEO_ERROR) {
    super(message);
    this.name = "SimulatedVideoUrlError";
  }
}

/**
 * Returns true when the supplied URL is empty/falsy or is a known
 * simulated/placeholder value that must NOT be persisted as a real
 * `video_url`. Specifically, a URL is considered "simulated" if any of:
 *
 *  - it is null, undefined, or an empty string
 *  - it begins with `https://assets.clipforge.ai/` (the legacy fake CDN host)
 *  - it begins with `blob:` (browser-only URL.createObjectURL handle)
 *  - it begins with `data:` (inline base64/data URL)
 *
 * Downstream consumers (YouTube videos.insert, TikTok PULL_FROM_URL, etc.)
 * require a publicly reachable HTTPS URL to a real file, so any of the above
 * must be rejected before scheduling or publishing.
 */
export function isSimulatedVideoUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  if (typeof url !== "string") return true;
  if (url.startsWith("https://assets.clipforge.ai/")) return true;
  if (url.startsWith("blob:")) return true;
  if (url.startsWith("data:")) return true;
  return false;
}
