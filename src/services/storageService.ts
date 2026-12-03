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
   * video on the client. Returns a data: URL on success, or a stable
   * placeholder if frame capture fails (e.g. unsupported codec).
   *
   * No new dependencies — uses the platform <video> + <canvas> APIs.
   */
  async generateThumbnail(videoFile: File): Promise<string> {
    const fallback =
      'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=800&q=80';

    if (typeof document === 'undefined') return fallback;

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

        video.onloadeddata = () => {
          // Seek slightly past 0 to avoid all-black opening frames.
          try {
            video.currentTime = Math.min(0.5, (video.duration || 1) / 4);
          } catch {
            // Some browsers fire seeked synchronously off currentTime=0.
          }
        };

        video.onseeked = () => {
          try {
            const canvas = document.createElement('canvas');
            // Downscale to max 320px wide: the thumbnail is display-only
            // (publishers never use it), so full-res is pure payload.
            const srcW = video.videoWidth || 640;
            const srcH = video.videoHeight || 360;
            const scale = Math.min(1, 320 / srcW);
            canvas.width = Math.round(srcW * scale);
            canvas.height = Math.round(srcH * scale);
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              cleanup();
              resolve(fallback);
              return;
            }
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
            cleanup();
            // Cap the payload: a full-res data URL is 100-400KB and blows
            // past Express's 100kb JSON limit (HTTP 413 on schedule). A
            // 320px thumb is ~8-20KB and is all the UI ever displays.
            if (!dataUrl || dataUrl.length > 60000) {
              resolve(fallback);
              return;
            }
            resolve(dataUrl);
          } catch {
            cleanup();
            resolve(fallback);
          }
        };

        video.onerror = () => {
          cleanup();
          resolve(fallback);
        };
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

export const storageService = new StorageService();
