import { useEffect, useState } from 'react';
import {
  Heart,
  MessageSquare,
  Send,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  addPostComment,
  checkUserLikedPost,
  deletePost,
  fetchPostComments,
  togglePostLike,
} from '../lib/vybzService';
import { BLUEPRINT_LIMITS, formatRelativeTime } from '../lib/validation';
import type { Post, PostComment, UserPublic } from '../types/vybz';
import { Avatar } from './Avatar';
import { CinemaReelPlayer } from './CinemaReelPlayer';
import { MediaImage } from './MediaFallback';

interface PostCardProps {
  post: Post;
  currentUser: UserPublic | null;
  onRequireSignIn: () => void;
  onShareToChat?: (post: Post) => void;
  onOpenLightbox?: (post: Post) => void;
  onDeleted?: (postId: string) => void;
}

export function PostCard({
  post,
  currentUser,
  onRequireSignIn,
  onShareToChat,
  onOpenLightbox,
  onDeleted,
}: PostCardProps) {
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likesCount);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [likePending, setLikePending] = useState(false);

  useEffect(() => {
    setLikesCount(post.likesCount);
    setCommentsCount(post.commentsCount);
  }, [post.likesCount, post.commentsCount]);

  useEffect(() => {
    if (!currentUser || post.isShowcase) return;
    let active = true;
    void checkUserLikedPost(post.id, currentUser.uid).then((res) => {
      if (active) setLiked(res);
    });
    return () => {
      active = false;
    };
  }, [currentUser, post.id, post.isShowcase]);

  const handleToggleLike = async () => {
    if (post.isShowcase) {
      const next = !liked;
      setLiked(next);
      setLikesCount((c) => c + (next ? 1 : -1));
      return;
    }
    if (!currentUser) {
      onRequireSignIn();
      return;
    }
    if (likePending) return;

    const prevLiked = liked;
    const nextLiked = !prevLiked;
    setLikePending(true);
    setLiked(nextLiked);
    setLikesCount((c) => Math.max(0, c + (nextLiked ? 1 : -1)));

    try {
      await togglePostLike(currentUser.uid, post.id, prevLiked);
    } catch {
      setLiked(prevLiked);
      setLikesCount((c) => Math.max(0, c + (prevLiked ? 1 : -1)));
    } finally {
      setLikePending(false);
    }
  };

  const handleToggleComments = async () => {
    const next = !showComments;
    setShowComments(next);
    if (next && !post.isShowcase && currentUser && comments.length === 0) {
      setLoadingComments(true);
      try {
        const list = await fetchPostComments(post.id);
        setComments(list);
      } finally {
        setLoadingComments(false);
      }
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;

    if (post.isShowcase) {
      const localCmt: PostComment = {
        id: `local_${Date.now()}`,
        postId: post.id,
        authorId: currentUser?.uid || 'guest',
        authorName: currentUser?.displayName || 'Guest',
        authorHandle: currentUser?.handle || 'guest',
        authorAvatar: currentUser?.avatarUrl || '',
        text: trimmed.slice(0, BLUEPRINT_LIMITS.COMMENT_MAX),
      };
      setComments((prev) => [...prev, localCmt]);
      setCommentsCount((c) => c + 1);
      setCommentText('');
      return;
    }

    if (!currentUser) {
      onRequireSignIn();
      return;
    }

    setSubmittingComment(true);
    try {
      const created = await addPostComment(currentUser, post.id, trimmed);
      setComments((prev) => [...prev, created]);
      setCommentsCount((c) => c + 1);
      setCommentText('');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDelete = async () => {
    if (!currentUser || currentUser.uid !== post.authorId || post.isShowcase) return;
    setDeleting(true);
    try {
      await deletePost(post.id);
      onDeleted?.(post.id);
    } finally {
      setDeleting(false);
    }
  };

  const isAuthor = Boolean(currentUser && currentUser.uid === post.authorId && !post.isShowcase);

  return (
    <article className="rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#131317] overflow-hidden">
      {/* Post Header */}
      <div className="px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar src={post.authorAvatar} name={post.authorName} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {post.authorName}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 truncate">
              <span className="truncate">@{post.authorHandle}</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">
                {formatRelativeTime(post.createdAt, post.timeLabel)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">{post.category}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
            {post.mediaType === 'video' ? 'Reel' : 'Photo'}
          </span>
          {isAuthor && (
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              aria-label="Delete post"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Media Viewport */}
      {post.mediaType === 'video' ? (
        <div className="bg-zinc-950">
          <CinemaReelPlayer
            mediaUrl={post.mediaUrl}
            posterUrl={post.posterUrl}
            caption={post.caption}
            durationSec={post.durationSec}
            aspectRatio={post.aspectRatio}
            compact
            onExpand={onOpenLightbox ? () => onOpenLightbox(post) : undefined}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onOpenLightbox?.(post)}
          className="block w-full bg-zinc-950 overflow-hidden cursor-pointer group"
        >
          <div className="aspect-[4/3] w-full overflow-hidden">
            <MediaImage
              src={post.mediaUrl}
              alt={post.caption || `Photo by ${post.authorName}`}
              fallbackTitle={post.caption}
              className="w-full h-full object-cover group-hover:scale-[1.015] transition-transform duration-300"
            />
          </div>
        </button>
      )}

      {/* Caption & Actions */}
      <div className="px-5 py-4">
        {post.caption && (
          <p className="text-[15px] leading-relaxed text-zinc-800 dark:text-zinc-200">
            {post.caption}
          </p>
        )}

        <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={handleToggleLike}
              className={`min-h-[40px] flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer ${
                liked
                  ? 'text-rose-500'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? 'fill-rose-500' : ''}`} />
              <span className="font-mono text-xs">{likesCount}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleComments}
              className="min-h-[40px] flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span className="font-mono text-xs">{commentsCount}</span>
            </button>
          </div>

          {onShareToChat && (
            <button
              type="button"
              onClick={() => onShareToChat(post)}
              className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-rose-500 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share to Chat</span>
            </button>
          )}
        </div>

        {/* Inline Comments Drawer */}
        {showComments && (
          <div className="mt-4 pt-4 border-t border-zinc-100 dark:border-zinc-800/80 space-y-3">
            {loadingComments ? (
              <p className="text-xs text-zinc-500">Loading comments…</p>
            ) : comments.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No comments yet. Start the conversation below.
              </p>
            ) : (
              <ul className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {comments.map((cmt) => (
                  <li key={cmt.id} className="flex items-start gap-2.5 text-sm">
                    <Avatar src={cmt.authorAvatar} name={cmt.authorName} size="xs" className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-semibold text-xs text-zinc-900 dark:text-zinc-100">
                          {cmt.authorName}
                        </span>
                        <span className="text-[11px] text-zinc-500 font-mono">
                          {formatRelativeTime(cmt.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-700 dark:text-zinc-300 mt-0.5 break-words">
                        {cmt.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={handleAddComment} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={commentText}
                maxLength={BLUEPRINT_LIMITS.COMMENT_MAX}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={
                  currentUser || post.isShowcase
                    ? 'Add a comment…'
                    : 'Sign in to comment…'
                }
                className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-rose-500"
              />
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                aria-label="Send comment"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </article>
  );
}
