import { useMemo, useState } from 'react';
import { MessageCircle, Plus, UserCheck, UserPlus } from 'lucide-react';
import { formatRelativeTime } from '../lib/validation';
import type { ChatRoom, Post, UserPublic } from '../types/vybz';
import { Avatar } from './Avatar';
import { PostCard } from './PostCard';

interface FeedViewProps {
  posts: Post[];
  creators: UserPublic[];
  channels: ChatRoom[];
  followingIds: Set<string>;
  currentUser: UserPublic | null;
  onSignIn: () => void;
  onOpenCreate: () => void;
  onToggleFollow: (targetUid: string) => void;
  onMessageCreator: (creator: UserPublic) => void;
  onOpenChannel: (channel: ChatRoom) => void;
  onShareToChat: (post: Post) => void;
  onOpenLightbox: (post: Post) => void;
  onPostDeleted: (postId: string) => void;
}

const FILTERS = ['All', 'Reels', 'Photos', 'Cinema', 'Architecture', 'Music', 'Street'] as const;

export function FeedView({
  posts,
  creators,
  channels,
  followingIds,
  currentUser,
  onSignIn,
  onOpenCreate,
  onToggleFollow,
  onMessageCreator,
  onOpenChannel,
  onShareToChat,
  onOpenLightbox,
  onPostDeleted,
}: FeedViewProps) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');

  const filteredPosts = useMemo(() => {
    if (filter === 'All') return posts;
    if (filter === 'Reels') return posts.filter((p) => p.mediaType === 'video');
    if (filter === 'Photos') return posts.filter((p) => p.mediaType === 'photo');
    return posts.filter((p) => p.category.toLowerCase() === filter.toLowerCase());
  }, [posts, filter]);

  const otherCreators = creators.filter((c) => c.uid !== currentUser?.uid);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Feed Stream */}
        <div className="lg:col-span-8 space-y-6">
          {/* Editorial Filter Bar */}
          <div className="flex items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800/80 pb-4">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {FILTERS.map((item) => {
                const active = filter === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setFilter(item)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Posts */}
          {filteredPosts.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#131317] p-10 text-center">
              <h3 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                No {filter.toLowerCase()} posts yet
              </h3>
              <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                Share a short video reel or photo frame to start this stream.
              </p>
              <button
                type="button"
                onClick={currentUser ? onOpenCreate : onSignIn}
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{currentUser ? 'Publish Post' : 'Sign in to Post'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {filteredPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUser={currentUser}
                  onRequireSignIn={onSignIn}
                  onShareToChat={onShareToChat}
                  onOpenLightbox={onOpenLightbox}
                  onDeleted={onPostDeleted}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Studio Rail */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          {/* Account Card */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#131317] p-5">
            {currentUser ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={currentUser.avatarUrl} name={currentUser.displayName} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {currentUser.displayName}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      @{currentUser.handle} · <span className="font-mono">{currentUser.postsCount}</span> posts
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenCreate}
                  className="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Upload
                </button>
              </div>
            ) : (
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100 text-balance">
                  Videos, photography, and live creator rooms
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  Sign in with Google to upload reels and photos, follow creators, and join real-time chat channels.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="mt-4 w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  Continue with Google
                </button>
              </div>
            )}
          </div>

          {/* Creators on VYBZ */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#131317] p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Creators
              </h3>
              <span className="text-xs font-mono text-zinc-500">
                {otherCreators.length}
              </span>
            </div>

            <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {otherCreators.slice(0, 6).map((creator) => {
                const isShowcaseCreator = creator.uid.startsWith('showcase_');
                const isFollowing = followingIds.has(creator.uid);
                return (
                  <div
                    key={creator.uid}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={creator.avatarUrl} name={creator.displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {creator.displayName}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                          @{creator.handle} · <span className="font-mono">{creator.followersCount}</span>
                        </p>
                      </div>
                    </div>

                    {!isShowcaseCreator && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            currentUser ? onToggleFollow(creator.uid) : onSignIn()
                          }
                          aria-label={isFollowing ? `Unfollow ${creator.displayName}` : `Follow ${creator.displayName}`}
                          className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                            isFollowing
                              ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200'
                              : 'bg-rose-600/10 text-rose-500 hover:bg-rose-600/20'
                          }`}
                        >
                          {isFollowing ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Following</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>Follow</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            currentUser ? onMessageCreator(creator) : onSignIn()
                          }
                          aria-label={`Message ${creator.displayName}`}
                          className="min-w-[34px] min-h-[34px] rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-rose-500 hover:text-rose-500 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Vibe Channels */}
          {channels.length > 0 && (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#131317] p-5">
              <h3 className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100 mb-3">
                Vibe Channels
              </h3>
              <div className="space-y-2">
                {channels.slice(0, 4).map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => onOpenChannel(ch)}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        # {ch.title}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-500 shrink-0">
                        {formatRelativeTime(ch.updatedAt)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {ch.lastMessageText}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
