import { useEffect } from 'react';
import { Share2, X } from 'lucide-react';
import { formatRelativeTime } from '../lib/validation';
import type { Post } from '../types/vybz';
import { Avatar } from './Avatar';
import { CinemaReelPlayer } from './CinemaReelPlayer';
import { MediaImage } from './MediaFallback';

interface MediaLightboxProps {
  post: Post | null;
  onClose: () => void;
  onShareToChat: (post: Post) => void;
}

export function MediaLightbox({
  post,
  onClose,
  onShareToChat,
}: MediaLightboxProps) {
  useEffect(() => {
    if (!post) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [post, onClose]);

  if (!post) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Media lightbox"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close lightbox"
        className="fixed top-4 right-4 z-50 min-w-[44px] min-h-[44px] rounded-full bg-zinc-900/90 border border-white/15 text-white flex items-center justify-center hover:bg-zinc-800 transition-colors cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>

      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-zinc-800 bg-[#111114] max-h-[90vh]"
      >
        <div className="lg:col-span-8 bg-black flex items-center justify-center max-h-[65vh] lg:max-h-[85vh] overflow-hidden">
          {post.mediaType === 'video' ? (
            <div className="w-full max-w-md mx-auto">
              <CinemaReelPlayer
                mediaUrl={post.mediaUrl}
                posterUrl={post.posterUrl}
                caption={post.caption}
                durationSec={post.durationSec}
                aspectRatio={post.aspectRatio}
                autoPlay
              />
            </div>
          ) : (
            <MediaImage
              src={post.mediaUrl}
              alt={post.caption}
              fallbackTitle={post.caption}
              className="max-h-[85vh] w-full object-contain"
            />
          )}
        </div>

        <div className="lg:col-span-4 p-6 flex flex-col justify-between gap-6 border-t lg:border-t-0 lg:border-l border-zinc-800">
          <div>
            <div className="flex items-center gap-3">
              <Avatar src={post.authorAvatar} name={post.authorName} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {post.authorName}
                </p>
                <p className="text-xs text-zinc-400 truncate">
                  @{post.authorHandle} · {formatRelativeTime(post.createdAt, post.timeLabel)} · {post.category}
                </p>
              </div>
            </div>

            {post.caption && (
              <p className="mt-5 text-sm leading-relaxed text-zinc-200">
                {post.caption}
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
            <span className="font-mono">
              {post.likesCount} likes · {post.commentsCount} comments
            </span>
            <button
              type="button"
              onClick={() => {
                onShareToChat(post);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 text-rose-400 hover:text-rose-300 font-medium cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share to Chat</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
