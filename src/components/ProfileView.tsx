import { useState } from 'react';
import { Film, LogOut, Moon, Pencil, Plus, Sun, Upload } from 'lucide-react';
import {
  updateUserProfile,
  uploadMediaFile,
} from '../lib/vybzService';
import { BLUEPRINT_LIMITS } from '../lib/validation';
import type { Post, ThemeMode, UserPublic } from '../types/vybz';
import { Avatar } from './Avatar';
import { MediaImage } from './MediaFallback';

interface ProfileViewProps {
  currentUser: UserPublic | null;
  userPosts: Post[];
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenCreate: () => void;
  onOpenLightbox: (post: Post) => void;
  onProfileUpdated: (updated: Partial<UserPublic>) => void;
}

export function ProfileView({
  currentUser,
  userPosts,
  theme,
  onToggleTheme,
  onSignIn,
  onSignOut,
  onOpenCreate,
  onOpenLightbox,
  onProfileUpdated,
}: ProfileViewProps) {
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState(currentUser?.displayName || '');
  const [handle, setHandle] = useState(currentUser?.handle || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl || '');
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [error, setError] = useState('');

  if (!currentUser) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#131317] p-8 sm:p-10 text-center">
          <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            Your VYBZ Profile
          </h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Sign in with Google to customize your creator profile, manage your uploaded videos and photos, and sync theme preferences.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onSignIn}
              className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Sign in with Google
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-2 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const startEdit = () => {
    setDisplayName(currentUser.displayName);
    setHandle(currentUser.handle);
    setBio(currentUser.bio);
    setAvatarUrl(currentUser.avatarUrl);
    setError('');
    setEditing(true);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    setUploadingAvatar(true);
    setError('');
    try {
      const uploaded = await uploadMediaFile(file);
      setAvatarUrl(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Avatar upload failed.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await updateUserProfile(currentUser.uid, {
        displayName,
        handle,
        bio,
        avatarUrl,
      });
      onProfileUpdated({ displayName, handle, bio, avatarUrl });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 md:py-10 space-y-8">
      {/* Profile Header Card */}
      <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#131317] p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
          <div className="flex items-start gap-5">
            <Avatar
              src={editing ? avatarUrl : currentUser.avatarUrl}
              name={currentUser.displayName}
              size="xl"
            />
            <div>
              <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                {currentUser.displayName}
              </h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                @{currentUser.handle}
              </p>
              <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-300 max-w-lg leading-relaxed">
                {currentUser.bio}
              </p>

              {/* Tabular Stats */}
              <div className="mt-5 flex items-center gap-6 text-sm">
                <div>
                  <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                    {userPosts.length}
                  </span>{' '}
                  <span className="text-zinc-500 dark:text-zinc-400">posts</span>
                </div>
                <div>
                  <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                    {currentUser.followersCount}
                  </span>{' '}
                  <span className="text-zinc-500 dark:text-zinc-400">followers</span>
                </div>
                <div>
                  <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                    {currentUser.followingCount}
                  </span>{' '}
                  <span className="text-zinc-500 dark:text-zinc-400">following</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={editing ? () => setEditing(false) : startEdit}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{editing ? 'Cancel' : 'Edit Profile'}</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:text-rose-500 hover:border-rose-500/40 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        {/* Profile Edit Form */}
        {editing && (
          <form
            onSubmit={handleSave}
            className="mt-6 pt-6 border-t border-zinc-200 dark:border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                maxLength={BLUEPRINT_LIMITS.DISPLAY_NAME_MAX}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                className="w-full min-h-[40px] px-3.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                Handle
              </label>
              <input
                type="text"
                value={handle}
                maxLength={BLUEPRINT_LIMITS.HANDLE_MAX}
                onChange={(e) => setHandle(e.target.value.toLowerCase())}
                required
                className="w-full min-h-[40px] px-3.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                Bio
              </label>
              <textarea
                rows={2}
                value={bio}
                maxLength={BLUEPRINT_LIMITS.BIO_MAX}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500 resize-none"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-4">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-rose-500 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingAvatar ? 'Uploading photo…' : 'Change Avatar Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                disabled={saving || uploadingAvatar}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>

            {error && (
              <p className="sm:col-span-2 text-xs text-rose-500 font-medium" role="alert">
                {error}
              </p>
            )}
          </form>
        )}
      </section>

      {/* User Posts Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
            Your Posts
          </h2>
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-500 hover:text-rose-400 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Post</span>
          </button>
        </div>

        {userPosts.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#131317] p-10 text-center">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              You have not published any videos or photos yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {userPosts.map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => onOpenLightbox(post)}
                className="group relative aspect-square rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-950 cursor-pointer"
              >
                {post.mediaType === 'video' ? (
                  <>
                    {post.posterUrl ? (
                      <MediaImage
                        src={post.posterUrl}
                        alt={post.caption}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <video
                        src={post.mediaUrl}
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center">
                      <Film className="w-3.5 h-3.5" />
                    </div>
                  </>
                ) : (
                  <MediaImage
                    src={post.mediaUrl}
                    alt={post.caption}
                    fallbackTitle={post.caption}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                )}
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
