import { useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { formatDuration } from '../lib/validation';
import { MediaImage } from './MediaFallback';

interface CinemaReelPlayerProps {
  mediaUrl: string;
  posterUrl?: string;
  caption: string;
  durationSec?: number;
  aspectRatio?: '9:16' | '4:3' | '1:1' | '16:9';
  autoPlay?: boolean;
  onExpand?: () => void;
  compact?: boolean;
}

function isVideoFileUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.endsWith('.mp4') ||
    lower.endsWith('.webm') ||
    lower.endsWith('.mov') ||
    lower.startsWith('blob:')
  );
}

export function CinemaReelPlayer({
  mediaUrl,
  posterUrl,
  caption,
  durationSec = 18,
  aspectRatio = '9:16',
  autoPlay = false,
  onExpand,
  compact = false,
}: CinemaReelPlayerProps) {
  const isNativeVideo = isVideoFileUrl(mediaUrl);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(autoPlay);
  const [muted, setMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(durationSec > 0 ? durationSec : 18);

  useEffect(() => {
    setPlaying(autoPlay);
  }, [autoPlay, mediaUrl]);

  // Native <video> playback control
  useEffect(() => {
    if (!isNativeVideo || !videoRef.current) return;
    const vid = videoRef.current;
    vid.muted = muted;
    if (playing) {
      void vid.play().catch(() => setPlaying(false));
    } else {
      vid.pause();
    }
  }, [isNativeVideo, playing, muted]);

  // Motion-reel playback timer for photographic reel frames
  useEffect(() => {
    if (isNativeVideo || !playing) return;
    const interval = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.1;
        return next >= totalDuration ? 0 : next;
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [isNativeVideo, playing, totalDuration]);

  const togglePlay = () => {
    setPlaying((p) => !p);
  };

  const toggleMute = () => {
    setMuted((m) => !m);
  };

  const handleScrub = (val: number) => {
    setCurrentTime(val);
    if (isNativeVideo && videoRef.current) {
      videoRef.current.currentTime = val;
    }
  };

  const progressPct = totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;
  const aspectClass =
    aspectRatio === '9:16'
      ? compact
        ? 'aspect-[4/5]'
        : 'aspect-[9/16]'
      : aspectRatio === '16:9'
        ? 'aspect-video'
        : aspectRatio === '1:1'
          ? 'aspect-square'
          : 'aspect-[4/3]';

  return (
    <div
      className={`relative overflow-hidden bg-zinc-950 select-none group ${aspectClass} w-full`}
    >
      {isNativeVideo ? (
        <video
          ref={videoRef}
          src={mediaUrl}
          poster={posterUrl || undefined}
          loop
          playsInline
          muted={muted}
          onLoadedMetadata={() => {
            if (videoRef.current && Number.isFinite(videoRef.current.duration)) {
              setTotalDuration(Math.max(1, videoRef.current.duration));
            }
          }}
          onTimeUpdate={() => {
            if (videoRef.current) {
              setCurrentTime(videoRef.current.currentTime);
            }
          }}
          onClick={togglePlay}
          className="w-full h-full object-cover cursor-pointer"
        />
      ) : (
        <div
          onClick={togglePlay}
          className="w-full h-full cursor-pointer overflow-hidden"
        >
          <div
            className="w-full h-full transition-transform duration-700 ease-out"
            style={{
              transform: playing
                ? `scale(${1.04 + (progressPct / 100) * 0.06}) translateY(${-(progressPct / 100) * 1.5}%)`
                : 'scale(1)',
            }}
          >
            <MediaImage
              src={mediaUrl}
              alt={caption}
              className="w-full h-full object-cover"
              fallbackTitle={caption}
            />
          </div>
        </div>
      )}

      {/* Measured contrast scrim for controls */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/50 to-transparent" />

      {/* Center play affordance when paused */}
      {!playing && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Play video reel"
          className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white flex items-center justify-center hover:scale-105 transition-transform"
        >
          <Play className="w-6 h-6 fill-white ml-0.5" />
        </button>
      )}

      {/* Top right sound & expand controls */}
      <div className="absolute top-3 right-3 flex items-center gap-2 z-10">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleMute();
          }}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="min-w-[40px] min-h-[40px] rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white flex items-center justify-center hover:bg-black/75 transition-colors"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        {onExpand && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onExpand();
            }}
            aria-label="Expand video"
            className="min-w-[40px] min-h-[40px] rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white flex items-center justify-center hover:bg-black/75 transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Bottom scrubber & timecode */}
      <div className="absolute inset-x-0 bottom-0 px-4 pb-3 pt-6 flex flex-col gap-2 z-10">
        <input
          type="range"
          min={0}
          max={totalDuration}
          step={0.1}
          value={currentTime}
          aria-label="Seek video timeline"
          onChange={(e) => handleScrub(Number(e.target.value))}
          onClick={(e) => e.stopPropagation()}
          className="w-full h-1.5 accent-rose-500 cursor-pointer bg-white/25 rounded-full"
        />
        <div className="flex items-center justify-between text-xs text-white/90">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
            className="flex items-center gap-1.5 font-medium hover:text-white min-h-[32px]"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>
          <span className="font-mono text-[11px] text-white/80">
            {formatDuration(currentTime)} / {formatDuration(totalDuration)}
          </span>
        </div>
      </div>
    </div>
  );
}
