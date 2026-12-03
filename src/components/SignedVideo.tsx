import { useEffect, useState } from 'react';

/**
 * Video preview that works with a PRIVATE Supabase `videos` bucket.
 *
 * The stored video_url in contents / scheduled_uploads is a signed URL
 * minted at upload time — it expires after 1 hour, and rows uploaded
 * before P1 store a public URL that stops working once the bucket is
 * flipped private. Rendering that stale URL directly gives a broken
 * preview (seen 2026-12-03: the Dec 3 Library card's video would not
 * load). This component mints a FRESH 1-hour signed URL from the server
 * (GET /api/storage/signed-url) whenever the stored URL points at this
 * project's own Supabase Storage, and falls back to the stored URL
 * unchanged for anything else. While the fresh URL loads, nothing is
 * rendered (the callers' placeholder styling stays in place).
 */
export default function SignedVideo({
  src,
  className,
  preload = 'metadata',
}: {
  src: string;
  className?: string;
  preload?: 'metadata' | 'none' | 'auto';
}) {
  const [freshSrc, setFreshSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Only Supabase Storage URLs need refreshing; anything else (a
    // direct https URL, a data: URL) is used as-is.
    if (!src.includes('/storage/v1/object/')) {
      setFreshSrc(src);
      return;
    }
    setFreshSrc(null);
    fetch(`/api/storage/signed-url?url=${encodeURIComponent(src)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.url) setFreshSrc(data.url);
      })
      .catch(() => {
        // Preview only — a failed refresh must not break the page; the
        // stored URL may still work (e.g. still within its 1h window).
        if (!cancelled) setFreshSrc(src);
      });
    return () => {
      cancelled = true;
    };
  }, [src]);

  if (!freshSrc) return null;
  return <video src={freshSrc} className={className} preload={preload} muted playsInline />;
}
