import { useState } from 'react';

interface AvatarProps {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

export function Avatar({ src, name, size = 'sm', className = '' }: AvatarProps) {
  const [errored, setErrored] = useState(false);
  const initials = (name || 'V')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'V';

  if (!src || errored) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-display font-semibold flex items-center justify-center shrink-0 select-none border border-zinc-300/60 dark:border-zinc-700/60 ${className}`}
        aria-label={name}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={`${SIZE_CLASSES[size]} rounded-full object-cover shrink-0 border border-zinc-200 dark:border-zinc-800 ${className}`}
    />
  );
}
