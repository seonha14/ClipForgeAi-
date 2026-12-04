import { useEffect, useState, type ReactNode } from 'react';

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
 *
 * v1.4.3: when no frame can be produced at all — the signed-URL mint
 * fails (e.g. the source file was auto-deleted after publishing) or the
 * video itself errors on load — the component used to render `null`
 * forever, leaving a blank box in Queue/Library. Now it renders the
 * `fallback` node instead, so callers always show a clean placeholder
 * (Play icon) rather than an empty square.
 */
export default function SignedVideo({
  src,
  className,
  preload = 'metadata',
  fallback,
}: {
  src: string;
  className?: string;
  preload?: 'metadata' | 'none' | 'auto';
  fallback?: ReactNode;
}) {
  const [freshSrc, setFreshSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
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
        if (cancelled) return;
        // A null body means the mint failed (non-OK response) — the file
        // is gone (auto-deleted after publishing) or the bucket is
        // unreachable. There is no frame to show.
        if (data?.url) setFreshSrc(data.url);
        else setFailed(true);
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

  if (failed) return <>{fallback ?? null}</>;
  if (!freshSrc) return null;
  return (
    <video
      src={freshSrc}
      className={className}
      preload={preload}
      muted
      playsInline
      onError={() => setFailed(true)}
    />
  );
}
