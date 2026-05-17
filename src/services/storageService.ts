/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Storage Service
 *
 * Streams a user-selected video file to the backend's
 * `POST /api/uploads/video` endpoint, which in turn persists it to Supabase
 * Storage and returns a public HTTPS URL. The exported API surface
 * (`uploadVideo`, `generateThumbnail`, `UploadProgress`,
 * `ProgressCallback`) is intentionally unchanged so existing callers like
 * `UploadCenter.tsx` keep working without modification.
 */

export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export type ProgressCallback = (progress: UploadProgress) => void;

class StorageService {
  /**
   * Upload a video file to the backend and resolve with the public URL of
   * the stored file. Uses XMLHttpRequest specifically because we need real
   * `xhr.upload.onprogress` events to drive the existing UI progress bar -
   * `fetch()` does not yet expose upload progress.
   */
  async uploadVideo(file: File, onProgress?: ProgressCallback): Promise<string> {
    const backendBase = (import.meta.env.VITE_BACKEND_URL || '').replace(/\/$/, '');
    const endpoint = `${backendBase}/api/uploads/video`;

    return new Promise<string>((resolve, reject) => {
      const formData = new FormData();
      formData.append('video', file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', endpoint, true);

      if (onProgress) {
        xhr.upload.onprogress = (event) => {
          if (!event.lengthComputable) return;
          const total = event.total || file.size;
          const loaded = event.loaded;
          const percentage = total > 0 ? Math.round((loaded / total) * 100) : 0;
          onProgress({ loaded, total, percentage });
        };
      }

      xhr.onload = () => {
        const status = xhr.status;
        const rawBody = xhr.responseText;
        let parsed: any = null;
        try {
          parsed = rawBody ? JSON.parse(rawBody) : null;
        } catch {
          parsed = null;
        }

        if (status >= 200 && status < 300) {
          const videoUrl = parsed?.videoUrl;
          if (typeof videoUrl === 'string' && videoUrl.length > 0) {
            resolve(videoUrl);
          } else {
            reject(new Error('Upload succeeded but server returned no videoUrl.'));
          }
          return;
        }

        const message =
          (parsed && (parsed.error || parsed.message)) ||
          `Upload failed (${status})`;
        reject(new Error(message));
      };

      xhr.onerror = () => {
        reject(new Error('Network error during video upload'));
      };

      xhr.send(formData);
    });
  }

  /**
   * Returns a placeholder thumbnail URL. Real frame extraction is out of
   * scope for the upload pipeline feature.
   *
   * TODO: Replace this with real frame extraction (e.g. capture a frame via
   * an offscreen <video>+<canvas>, or hand off to a server-side worker that
   * writes a JPG into the same Supabase Storage bucket).
   */
  async generateThumbnail(_videoFile: File): Promise<string> {
    await new Promise((resolve) => setTimeout(resolve, 100));
    return `https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=800&q=80`;
  }
}

export const storageService = new StorageService();
