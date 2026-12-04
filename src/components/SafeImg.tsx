import { useState, type ReactNode } from 'react';

/**
 * <img> that never shows a broken-image icon (v1.4.3).
 *
 * Thumbnails and avatars in this app come from hosts outside our own
 * origin — YouTube (i.ytimg.com / yt3.ggpht.com), TikTok/IG/FB CDNs,
 * Supabase Storage signed URLs — and any of them can 404, expire, or be
 * blocked. A plain <img> then renders the browser's broken-image glyph
 * (seen 2026-12-04 on Analytics avatars + Top-videos thumbnails). On load
 * error this renders `fallback` instead, so the UI always degrades to a
 * clean placeholder.
 */
export default function SafeImg({
  src,
  alt = '',
  className,
  fallback,
  loading = 'lazy',
}: {
  src: string;
  alt?: string;
  className?: string;
  fallback?: ReactNode;
  loading?: 'lazy' | 'eager';
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback ?? null}</>;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={loading}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
