import SafeImg from './SafeImg';
import SignedVideo from './SignedVideo';
import { Play } from 'lucide-react';

/**
 * Thumbnail chain shared by Queue + Library (v1.4.3).
 *
 * Stored thumbnail -> video first frame -> Play placeholder. Never a
 * blank box, never a broken-image icon:
 * - a stored thumbnail that fails to load (expired signed URL, deleted
 *   file, blocked host) falls through to the video's first frame;
 * - a video whose file is gone (auto-deleted after publishing) falls
 *   through to the Play placeholder instead of the empty square
 *   SignedVideo used to render.
 */
export default function RowThumb({
  thumbnailUrl,
  videoUrl,
  title,
  className,
  playSize = 20,
}: {
  thumbnailUrl?: string | null;
  videoUrl?: string | null;
  title: string;
  className?: string;
  playSize?: number;
}) {
  const play = (
    <div className="w-full h-full flex items-center justify-center text-neo-text/20">
      <Play size={playSize} />
    </div>
  );
  const video = videoUrl ? (
    <SignedVideo src={videoUrl} className={className} preload="metadata" fallback={play} />
  ) : (
    play
  );
  if (!thumbnailUrl) return <>{video}</>;
  return <SafeImg src={thumbnailUrl} alt={title} className={className} fallback={video} />;
}
