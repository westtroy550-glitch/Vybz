import { useEffect, useState } from 'react';
import { Film, Image as ImageIcon, Upload, X } from 'lucide-react';
import { createPost, uploadMediaFile } from '../lib/vybzService';
import { BLUEPRINT_LIMITS } from '../lib/validation';
import type { AspectRatio, MediaType, UserPublic } from '../types/vybz';

interface CreatePostModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: UserPublic;
  onCreated: () => void;
}

const CATEGORIES = ['Cinema', 'Street', 'Architecture', 'Music', 'Travel', 'Moments'];

export function CreatePostModal({
  open,
  onClose,
  currentUser,
  onCreated,
}: CreatePostModalProps) {
  const [mediaType, setMediaType] = useState<MediaType>('photo');
  const [mediaUrl, setMediaUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState('Cinema');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('4:3');
  const [durationSec, setDurationSec] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);

    const localBlob = URL.createObjectURL(file);
    setPreviewUrl(localBlob);

    if (file.type.startsWith('video/')) {
      setMediaType('video');
      setAspectRatio('9:16');
      const tempVid = document.createElement('video');
      tempVid.preload = 'metadata';
      tempVid.src = localBlob;
      tempVid.onloadedmetadata = () => {
        if (Number.isFinite(tempVid.duration)) {
          setDurationSec(Math.round(tempVid.duration));
        }
      };
    } else {
      setMediaType('photo');
      setAspectRatio('4:3');
      setDurationSec(0);
    }

    try {
      const uploaded = await uploadMediaFile(file);
      setMediaUrl(uploaded.url);
      setMediaType(uploaded.mediaType);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaUrl.trim()) {
      setError('Upload a photo or video file first.');
      return;
    }
    setError('');
    setPublishing(true);
    try {
      await createPost(currentUser, {
        mediaType,
        mediaUrl: mediaUrl.trim(),
        caption,
        category,
        aspectRatio,
        durationSec,
      });
      setMediaUrl('');
      setPreviewUrl('');
      setCaption('');
      setDurationSec(0);
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish post.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Create new post"
        className="w-full max-w-xl rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#131317] overflow-hidden shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
            New Post
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handlePublish} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Media File Upload Zone */}
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">
              Video or Photo File (JPG, PNG, WebP, MP4, WebM, MOV up to 25MB)
            </label>
            <label className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900/50 hover:border-rose-500/70 transition-colors p-6 cursor-pointer text-center">
              {previewUrl ? (
                <div className="w-full max-h-64 overflow-hidden rounded-xl bg-black flex items-center justify-center">
                  {mediaType === 'video' ? (
                    <video
                      src={previewUrl}
                      controls
                      className="max-h-64 w-auto object-contain"
                    />
                  ) : (
                    <img
                      src={previewUrl}
                      alt="Upload preview"
                      className="max-h-64 w-auto object-contain"
                    />
                  )}
                </div>
              ) : (
                <>
                  <div className="w-11 h-11 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center mb-3 text-zinc-700 dark:text-zinc-200">
                    <Upload className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Select a video or photo from your device
                  </p>
                  <p className="text-xs text-zinc-500 mt-1">
                    {uploading ? 'Uploading media…' : 'Click to browse files'}
                  </p>
                </>
              )}
              <input
                type="file"
                accept="image/*,video/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {uploading && (
              <p className="mt-2 text-xs text-rose-500 font-medium">
                Uploading media to server…
              </p>
            )}
          </div>

          {/* Media Type & Aspect Ratio */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Format
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setMediaType('photo')}
                  className={`py-2 px-3 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    mediaType === 'photo'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Photo
                </button>
                <button
                  type="button"
                  onClick={() => setMediaType('video')}
                  className={`py-2 px-3 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    mediaType === 'video'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  Reel
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Caption */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Caption
              </label>
              <span className="text-[11px] font-mono text-zinc-500">
                {caption.length}/{BLUEPRINT_LIMITS.CAPTION_MAX}
              </span>
            </div>
            <textarea
              rows={3}
              value={caption}
              maxLength={BLUEPRINT_LIMITS.CAPTION_MAX}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write something about this shot or reel…"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-rose-500 resize-none"
            />
          </div>

          {error && (
            <p className="text-xs text-rose-500 font-medium" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || publishing || !mediaUrl}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              {publishing ? 'Publishing…' : 'Publish'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
