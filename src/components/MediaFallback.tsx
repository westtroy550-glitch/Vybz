import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';

interface MediaFallbackProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function MediaImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
}: MediaFallbackProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-zinc-200 to-zinc-300 dark:from-zinc-800 dark:to-zinc-900 text-zinc-600 dark:text-zinc-400 p-6 text-center ${className}`}
      >
        <ImageIcon className="w-7 h-7 mb-2 opacity-60" />
        <span className="text-xs font-medium line-clamp-2 max-w-[220px]">
          {fallbackTitle || alt || 'Media preview'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
