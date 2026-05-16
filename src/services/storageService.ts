/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Storage Service Abstraction
 * Currently simulates a Cloudflare R2 (S3-compatible) upload flow.
 * In production, this would use S3 Presigned URLs or the AWS SDK.
 */

export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export type ProgressCallback = (progress: UploadProgress) => void;

class StorageService {
  private bucketUrl = 'https://assets.clipforge.ai';

  /**
   * Simulates uploading a file to an object storage bucket (e.g., Cloudflare R2)
   * 
   * @param file The file to upload
   * @param onProgress Callback for upload progress updates
   * @returns The public URL of the uploaded file
   */
  async uploadVideo(file: File, onProgress?: ProgressCallback): Promise<string> {
    const totalSize = file.size;
    let loaded = 0;

    // Simulate pre-signed URL generation delay
    await new Promise(resolve => setTimeout(resolve, 500));

    return new Promise((resolve, reject) => {
      const interval = setInterval(() => {
        // Increase progress by 5-15% each step
        const step = Math.floor(Math.random() * (totalSize * 0.15)) + (totalSize * 0.05);
        loaded = Math.min(loaded + step, totalSize);
        
        if (onProgress) {
          onProgress({
            loaded,
            total: totalSize,
            percentage: Math.round((loaded / totalSize) * 100)
          });
        }

        if (loaded >= totalSize) {
          clearInterval(interval);
          
          // Generate a unique path for the video
          const fileExtension = file.name.split('.').pop() || 'mp4';
          const uniqueId = Math.random().toString(36).substring(2, 11);
          const videoUrl = `${this.bucketUrl}/v/${uniqueId}.${fileExtension}`;
          
          resolve(videoUrl);
        }
      }, 300);

      // Simulate a random failure (1% chance)
      if (Math.random() < 0.01) {
        clearInterval(interval);
        reject(new Error('Storage connection lost during upload.'));
      }
    });
  }

  /**
   * Simulated thumbnail generation from a video file
   */
  async generateThumbnail(videoFile: File): Promise<string> {
    // In a real app, you might use a canvas to capture a frame or a server-side worker
    // For now, we return a nice placeholder that looks related
    await new Promise(resolve => setTimeout(resolve, 800));
    return `https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=800&q=80`;
  }
}

export const storageService = new StorageService();
