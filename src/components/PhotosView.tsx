import { useMemo, useState } from 'react';
import { Heart, MessageSquare, Share2 } from 'lucide-react';
import { formatRelativeTime } from '../lib/validation';
import type { Post } from '../types/vybz';
import { Avatar } from './Avatar';
import { MediaImage } from './MediaFallback';

interface PhotosViewProps {
  photos: Post[];
  onOpenLightbox: (post: Post) => void;
  onShareToChat: (post: Post) => void;
}

export function PhotosView({
  photos,
  onOpenLightbox,
  onShareToChat,
}: PhotosViewProps) {
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(photos.map((p) => p.category).filter(Boolean)));
    return ['All', ...unique];
  }, [photos]);

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return photos;
    return photos.filter((p) => p.category === selectedCategory);
  }, [photos, selectedCategory]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-8 space-y-6">
      {/* Header & Interactive Filter Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800/80 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-zinc-50 text-balance">
            Photography Gallery
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Editorial frames, architectural light, and analog studio studies.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Bento / Masonry Photo Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#131317] p-12 text-center">
          <p className="text-sm text-zinc-500">No photos in this category yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((photo, idx) => {
            const isHeroFeature = idx === 0 && filtered.length >= 3;
            return (
              <article
                key={photo.id}
                className={`group rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#131317] overflow-hidden flex flex-col ${
                  isHeroFeature ? 'md:col-span-2' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => onOpenLightbox(photo)}
                  className="relative w-full aspect-[4/3] overflow-hidden bg-zinc-950 cursor-pointer"
                >
                  <MediaImage
                    src={photo.mediaUrl}
                    alt={photo.caption || `Photo by ${photo.authorName}`}
                    fallbackTitle={photo.caption}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </button>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <Avatar src={photo.authorAvatar} name={photo.authorName} size="xs" />
                      <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {photo.authorName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{photo.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="whitespace-nowrap">
                        {formatRelativeTime(photo.createdAt, photo.timeLabel)}
                      </span>
                    </div>
                    {photo.caption && (
                      <p className="mt-2.5 text-sm text-zinc-800 dark:text-zinc-200 line-clamp-2">
                        {photo.caption}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                    <div className="flex items-center gap-4">
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <Heart className="w-3.5 h-3.5" />
                        {photo.likesCount}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <MessageSquare className="w-3.5 h-3.5" />
                        {photo.commentsCount}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onShareToChat(photo)}
                      className="inline-flex items-center gap-1 hover:text-rose-500 transition-colors cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
