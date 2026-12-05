import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Heart, MessageSquare, Send, Share2 } from 'lucide-react';
import {
  addPostComment,
  checkUserLikedPost,
  fetchPostComments,
  togglePostLike,
} from '../lib/vybzService';
import { BLUEPRINT_LIMITS, formatRelativeTime } from '../lib/validation';
import type { Post, PostComment, UserPublic } from '../types/vybz';
import { Avatar } from './Avatar';
import { CinemaReelPlayer } from './CinemaReelPlayer';

interface ReelsViewProps {
  reels: Post[];
  currentUser: UserPublic | null;
  onRequireSignIn: () => void;
  onShareToChat: (post: Post) => void;
}

export function ReelsView({
  reels,
  currentUser,
  onRequireSignIn,
  onShareToChat,
}: ReelsViewProps) {
  const [index, setIndex] = useState(0);
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeReel = reels[index] || reels[0];

  useEffect(() => {
    if (index >= reels.length && reels.length > 0) {
      setIndex(0);
    }
  }, [reels.length, index]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        setIndex((i) => Math.min(reels.length - 1, i + 1));
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reels.length]);

  useEffect(() => {
    if (!activeReel) return;
    setComments([]);
    if (activeReel.isShowcase || !currentUser) return;
    let mounted = true;
    void checkUserLikedPost(activeReel.id, currentUser.uid).then((res) => {
      if (mounted) {
        setLikedMap((prev) => ({ ...prev, [activeReel.id]: res }));
      }
    });
    void fetchPostComments(activeReel.id).then((list) => {
      if (mounted) setComments(list);
    });
    return () => {
      mounted = false;
    };
  }, [activeReel, currentUser]);

  if (!activeReel) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h2 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          No video reels yet
        </h2>
        <p className="mt-2 text-sm text-zinc-500">
          Upload an MP4 or WebM clip using Create to launch the reel theater.
        </p>
      </div>
    );
  }

  const isLiked = Boolean(likedMap[activeReel.id]);
  const displayLikes = activeReel.likesCount + (activeReel.isShowcase && isLiked ? 1 : 0);

  const handleLike = async () => {
    if (activeReel.isShowcase) {
      setLikedMap((prev) => ({ ...prev, [activeReel.id]: !isLiked }));
      return;
    }
    if (!currentUser) {
      onRequireSignIn();
      return;
    }
    const prev = isLiked;
    setLikedMap((m) => ({ ...m, [activeReel.id]: !prev }));
    try {
      await togglePostLike(currentUser.uid, activeReel.id, prev);
    } catch {
      setLikedMap((m) => ({ ...m, [activeReel.id]: prev }));
    }
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    if (activeReel.isShowcase) {
      setComments((prev) => [
        ...prev,
        {
          id: `local_${Date.now()}`,
          postId: activeReel.id,
          authorId: currentUser?.uid || 'guest',
          authorName: currentUser?.displayName || 'Guest',
          authorHandle: currentUser?.handle || 'guest',
          authorAvatar: currentUser?.avatarUrl || '',
          text: trimmed.slice(0, BLUEPRINT_LIMITS.COMMENT_MAX),
        },
      ]);
      setCommentText('');
      return;
    }
    if (!currentUser) {
      onRequireSignIn();
      return;
    }
    setSubmitting(true);
    try {
      const added = await addPostComment(currentUser, activeReel.id, trimmed);
      setComments((prev) => [...prev, added]);
      setCommentText('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 md:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left/Center: 9:16 Video Theater */}
        <div className="lg:col-span-7 flex items-center justify-center gap-4">
          <div className="w-full max-w-[400px] rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-950 shadow-2xl">
            <CinemaReelPlayer
              mediaUrl={activeReel.mediaUrl}
              posterUrl={activeReel.posterUrl}
              caption={activeReel.caption}
              durationSec={activeReel.durationSec}
              aspectRatio="9:16"
              autoPlay
            />
          </div>

          {/* Vertical Reel Switcher */}
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              aria-label="Previous reel"
              className="min-w-[44px] min-h-[44px] rounded-full border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#131317] text-zinc-700 dark:text-zinc-200 disabled:opacity-30 flex items-center justify-center hover:border-rose-500 transition-colors cursor-pointer"
            >
              <ChevronUp className="w-5 h-5" />
            </button>
            <span className="font-mono text-xs text-zinc-500">
              {index + 1}/{reels.length}
            </span>
            <button
              type="button"
              disabled={index >= reels.length - 1}
              onClick={() => setIndex((i) => Math.min(reels.length - 1, i + 1))}
              aria-label="Next reel"
              className="min-w-[44px] min-h-[44px] rounded-full border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#131317] text-zinc-700 dark:text-zinc-200 disabled:opacity-30 flex items-center justify-center hover:border-rose-500 transition-colors cursor-pointer"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Right: Reel Context, Likes & Live Comments */}
        <div className="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#131317] flex flex-col max-h-[680px]">
          <div className="p-5 border-b border-zinc-200 dark:border-zinc-800/80">
            <div className="flex items-center gap-3">
              <Avatar src={activeReel.authorAvatar} name={activeReel.authorName} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {activeReel.authorName}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  @{activeReel.authorHandle} · {formatRelativeTime(activeReel.createdAt, activeReel.timeLabel)} · {activeReel.category}
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
              {activeReel.caption}
            </p>

            <div className="mt-4 flex items-center gap-5">
              <button
                type="button"
                onClick={handleLike}
                className={`min-h-[40px] inline-flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer ${
                  isLiked ? 'text-rose-500' : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Heart className={`w-4 h-4 ${isLiked ? 'fill-rose-500' : ''}`} />
                <span className="font-mono text-xs">{displayLikes}</span>
              </button>
              <div className="inline-flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                <MessageSquare className="w-4 h-4" />
                <span className="font-mono text-xs">
                  {activeReel.commentsCount + (activeReel.isShowcase ? comments.length : 0)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onShareToChat(activeReel)}
                className="ml-auto min-h-[40px] inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-rose-500 transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>
          </div>

          {/* Comments List */}
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {comments.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No comments yet. Drop a note on this reel.
              </p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2.5">
                  <Avatar src={c.authorAvatar} name={c.authorName} size="xs" className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {c.authorName}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-500">
                        {formatRelativeTime(c.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 mt-0.5 break-words">
                      {c.text}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Comment Input */}
          <form
            onSubmit={handleSendComment}
            className="p-4 border-t border-zinc-200 dark:border-zinc-800/80 flex items-center gap-2"
          >
            <input
              type="text"
              value={commentText}
              maxLength={BLUEPRINT_LIMITS.COMMENT_MAX}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a comment…"
              className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-rose-500"
            />
            <button
              type="submit"
              disabled={submitting || !commentText.trim()}
              aria-label="Send comment"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
