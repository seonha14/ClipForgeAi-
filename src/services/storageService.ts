/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Storage Service
 *
 * Uploads the user-selected video file to the backend's
 * /api/storage/upload route, which persists it in Supabase Storage and
 * returns a 1-hour signed URL (the `videos` bucket is private since P1).
 * This URL is what flows into contents.video_url and
 * scheduled_uploads.video_url; the publish pipeline mints a FRESH signed
 * URL from the stored path at publish time, so the 1h expiry here only
 * affects previews, never publishing.
 *
 * Replaces the previous in-memory simulated bucket
 * (https://assets.clipforge.ai/v/<id>.<ext>), which the PR #11 guard
 * still rejects post-upload to keep mock URLs out of the publish path.
 */

export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export type ProgressCallback = (progress: UploadProgress) => void;

class StorageService {
  /**
   * Upload a real video file to Supabase Storage via the backend.
   * Returns the public URL persisted in the storage bucket.
   */
  async uploadVideo(file: File, onProgress?: ProgressCallback): Promise<string> {
    // We use XMLHttpRequest rather than fetch() because fetch() does not
    // expose upload progress in browsers — and we still want the existing
    // upload progress UI in UploadCenter to reflect real bytes shipped.
    return new Promise<string>((resolve, reject) => {
      const form = new FormData();
      form.append('video', file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/storage/upload');

      if (onProgress) {
        xhr.upload.onprogress = (event) => {
          if (!event.lengthComputable) return;
          onProgress({
            loaded: event.loaded,
            total: event.total,
            percentage: Math.round((event.loaded / event.total) * 100),
          });
        };
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const body = JSON.parse(xhr.responseText || '{}');
            if (!body?.url || typeof body.url !== 'string') {
              reject(new Error('Upload completed but server returned no URL'));
              return;
            }
            resolve(body.url);
          } catch {
            reject(new Error('Upload completed but server response was not JSON'));
          }
        } else {
          let msg = `Upload failed with status ${xhr.status}`;
          try {
            const body = JSON.parse(xhr.responseText || '{}');
            if (body?.error) msg = body.error;
          } catch { /* ignore */ }
          // 2026-12-03 (P1 verification failure 1): a 502/503/504 here is
          // the Fly proxy — the backend machine was replaced mid-upload by
          // a deploy (two deploys landed inside the 10:18–10:26 WIB upload
          // window) or restarted. The file was NOT saved; say so plainly
          // and tell the user to retry instead of showing a bare status.
          if (xhr.status === 502 || xhr.status === 503 || xhr.status === 504) {
            msg = 'Upload interrupted — the server restarted during the upload (deploy). Your video was not saved; please retry.';
          }
          reject(new Error(msg));
        }
      };
      xhr.onerror = () => reject(new Error('Network error during upload'));
      xhr.onabort = () => reject(new Error('Upload aborted'));

      xhr.send(form);
    });
  }

  /**
   * Generate a thumbnail by capturing the first frame of the selected
   * video on the client. Returns a data: URL on success, or '' if frame
   * capture fails — callers fall back to the video's first frame
   * (Queue/Library render SignedVideo), so an empty string is always
   * better than a remote placeholder: a remote URL cannot load on a
   * slow connection and shows as a broken image.
   *
   * No new dependencies — uses the platform <video> + <canvas> APIs.
   */
  async generateThumbnail(videoFile: File): Promise<string> {
    if (typeof document === 'undefined') return '';

    const objectUrl = URL.createObjectURL(videoFile);
    try {
      return await new Promise<string>((resolve) => {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.muted = true;
        video.playsInline = true;
        video.src = objectUrl;

        const cleanup = () => {
          video.removeAttribute('src');
          video.load();
        };

        // Capture one frame at the given size. Returns '' on any failure
        // (no 2d context, draw error, or empty data URL).
        const tryCapture = (maxWidth: number, quality: number): string => {
          try {
            const canvas = document.createElement('canvas');
            // Downscale: the thumbnail is display-only (publishers never
            // use it), so full-res is pure payload.
            const srcW = video.videoWidth || 640;
            const srcH = video.videoHeight || 360;
            const scale = Math.min(1, maxWidth / srcW);
            canvas.width = Math.round(srcW * scale);
            canvas.height = Math.round(srcH * scale);
            const ctx = canvas.getContext('2d');
            if (!ctx) return '';
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            return canvas.toDataURL('image/jpeg', quality) || '';
          } catch {
            return '';
          }
        };

        video.onloadeddata = () => {
          // Seek slightly past 0 to avoid all-black opening frames.
          try {
            video.currentTime = Math.min(0.5, (video.duration || 1) / 4);
          } catch {
            // Some browsers fire seeked synchronously off currentTime=0.
          }
        };

        video.onseeked = () => {
          // Cap the payload: a full-res data URL is 100-400KB and blows
          // past Express's 100kb JSON limit (HTTP 413 on schedule). A
          // 320px thumb is ~8-20KB and is all the UI ever displays.
          const dataUrl = tryCapture(320, 0.6);
          if (dataUrl && dataUrl.length <= 60000) {
            cleanup();
            resolve(dataUrl);
            return;
          }
          // Oversize (or empty) — retry once at 160px / quality 0.5.
          // If that still fails, return '' so the UI falls back to the
          // video's first frame instead of a remote placeholder.
          const small = tryCapture(160, 0.5);
          cleanup();
          resolve(small && small.length <= 60000 ? small : '');
        };

        video.onerror = () => {
          cleanup();
          resolve('');
        };
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

export const storageService = new StorageService();
