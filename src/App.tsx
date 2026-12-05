import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { ChatView } from './components/ChatView';
import { CreatePostModal } from './components/CreatePostModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FeedView } from './components/FeedView';
import { MediaLightbox } from './components/MediaLightbox';
import { Navbar } from './components/Navbar';
import { PhotosView } from './components/PhotosView';
import { ProfileView } from './components/ProfileView';
import { ReelsView } from './components/ReelsView';
import { ShareToChatModal } from './components/ShareToChatModal';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import { SHOWCASE_CREATORS, SHOWCASE_POSTS } from './lib/showcaseData';
import {
  ensureUserProfile,
  toggleFollow,
  updateUserTheme,
} from './lib/vybzService';
import type {
  ChatRoom,
  NavTab,
  Post,
  ThemeMode,
  UserPublic,
} from './types/vybz';

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'number') return ts;
  return 0;
}

function VybzApp() {
  const [activeTab, setActiveTab] = useState<NavTab>('feed');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserPublic | null>(null);
  const [authError, setAuthError] = useState('');

  const [livePosts, setLivePosts] = useState<Post[]>([]);
  const [liveCreators, setLiveCreators] = useState<UserPublic[]>([]);
  const [channels, setChannels] = useState<ChatRoom[]>([]);
  const [dms, setDms] = useState<ChatRoom[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());

  const [createOpen, setCreateOpen] = useState(false);
  const [lightboxPost, setLightboxPost] = useState<Post | null>(null);
  const [sharePost, setSharePost] = useState<Post | null>(null);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setCurrentUser(null);
        setLivePosts([]);
        setLiveCreators([]);
        setChannels([]);
        setDms([]);
        setFollowingIds(new Set());
        setAuthReady(true);
        return;
      }

      try {
        const { publicProfile, privateInfo } = await ensureUserProfile(firebaseUser);
        setCurrentUser(publicProfile);
        if (privateInfo.theme === 'light' || privateInfo.theme === 'dark') {
          setTheme(privateInfo.theme);
        }
        setAuthError('');
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Profile setup failed.');
      } finally {
        setAuthReady(true);
      }
    });

    return unsub;
  }, []);

  // Firestore real-time listeners (strictly gated on authReady && currentUser)
  useEffect(() => {
    const uid = currentUser?.uid;
    if (!authReady || !uid) return;

    const postsQuery = query(
      collection(db, 'posts'),
      where('visibility', '==', 'public'),
      limit(40)
    );
    const unsubPosts = onSnapshot(
      postsQuery,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as Post)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setLivePosts(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'posts')
    );

    const usersQuery = query(
      collection(db, 'users'),
      where('isPublic', '==', true),
      limit(30)
    );
    const unsubUsers = onSnapshot(
      usersQuery,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as UserPublic);
        setLiveCreators(items);
        const me = items.find((u) => u.uid === uid);
        if (me) setCurrentUser(me);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    const channelsQuery = query(
      collection(db, 'chats'),
      where('isPublic', '==', true),
      limit(20)
    );
    const unsubChannels = onSnapshot(
      channelsQuery,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as ChatRoom)
          .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
        setChannels(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chats')
    );

    const dmsQuery = query(
      collection(db, 'chats'),
      where('participantIds', 'array-contains', uid),
      limit(30)
    );
    const unsubDms = onSnapshot(
      dmsQuery,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as ChatRoom)
          .filter((r) => r.type === 'dm')
          .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
        setDms(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chats')
    );

    const followsQuery = query(
      collection(db, 'follows'),
      where('followerId', '==', uid),
      limit(100)
    );
    const unsubFollows = onSnapshot(
      followsQuery,
      (snap) => {
        const nextSet = new Set<string>();
        snap.docs.forEach((d) => {
          const data = d.data() as { followingId?: string };
          if (data.followingId) nextSet.add(data.followingId);
        });
        setFollowingIds(nextSet);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'follows')
    );

    return () => {
      unsubPosts();
      unsubUsers();
      unsubChannels();
      unsubDms();
      unsubFollows();
    };
  }, [authReady, currentUser?.uid]);

  const handleSignIn = useCallback(async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed.');
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setActiveTab('feed');
  }, []);

  const handleToggleTheme = useCallback(async () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (currentUser) {
      await updateUserTheme(currentUser.uid, next);
    }
  }, [theme, currentUser]);

  const handleToggleFollow = useCallback(
    async (targetUid: string) => {
      if (!currentUser) return;
      const isFollowing = followingIds.has(targetUid);
      await toggleFollow(currentUser.uid, targetUid, isFollowing);
    },
    [currentUser, followingIds]
  );

  const handleMessageCreator = useCallback(
    async (creator: UserPublic) => {
      if (!currentUser) {
        await handleSignIn();
        return;
      }
      const { startDirectMessage } = await import('./lib/vybzService');
      const room = await startDirectMessage(currentUser, creator);
      setSelectedChatId(room.id);
      setActiveTab('chat');
    },
    [currentUser, handleSignIn]
  );

  const allPosts = useMemo(
    () => [...livePosts, ...SHOWCASE_POSTS],
    [livePosts]
  );
  const allReels = useMemo(
    () => allPosts.filter((p) => p.mediaType === 'video'),
    [allPosts]
  );
  const allPhotos = useMemo(
    () => allPosts.filter((p) => p.mediaType === 'photo'),
    [allPosts]
  );
  const allCreators = useMemo(
    () => [...liveCreators, ...SHOWCASE_CREATORS],
    [liveCreators]
  );
  const userPosts = useMemo(
    () => (currentUser ? livePosts.filter((p) => p.authorId === currentUser.uid) : []),
    [livePosts, currentUser]
  );

  const handleShareRequest = useCallback(
    (post: Post) => {
      if (!currentUser) {
        void handleSignIn();
        return;
      }
      setSharePost(post);
    },
    [currentUser, handleSignIn]
  );

  return (
    <div className="min-h-screen bg-[#F6F6F4] dark:bg-[#0A0A0C] text-zinc-900 dark:text-zinc-100 pb-16 md:pb-0">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isSignedIn={Boolean(currentUser)}
        onOpenCreate={() => setCreateOpen(true)}
        onSignIn={handleSignIn}
      />

      {authError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
          <div
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-400"
          >
            {authError}
          </div>
        </div>
      )}

      <main>
        {activeTab === 'feed' && (
          <FeedView
            posts={allPosts}
            creators={allCreators}
            channels={channels}
            followingIds={followingIds}
            currentUser={currentUser}
            onSignIn={handleSignIn}
            onOpenCreate={() => setCreateOpen(true)}
            onToggleFollow={handleToggleFollow}
            onMessageCreator={handleMessageCreator}
            onOpenChannel={(ch) => {
              setSelectedChatId(ch.id);
              setActiveTab('chat');
            }}
            onShareToChat={handleShareRequest}
            onOpenLightbox={setLightboxPost}
            onPostDeleted={(id) =>
              setLivePosts((prev) => prev.filter((p) => p.id !== id))
            }
          />
        )}

        {activeTab === 'reels' && (
          <ReelsView
            reels={allReels}
            currentUser={currentUser}
            onRequireSignIn={handleSignIn}
            onShareToChat={handleShareRequest}
          />
        )}

        {activeTab === 'photos' && (
          <PhotosView
            photos={allPhotos}
            onOpenLightbox={setLightboxPost}
            onShareToChat={handleShareRequest}
          />
        )}

        {activeTab === 'chat' && (
          <ChatView
            currentUser={currentUser}
            authReady={authReady}
            channels={channels}
            dms={dms}
            creators={allCreators}
            selectedChatId={selectedChatId}
            onSelectChatId={setSelectedChatId}
            onSignIn={handleSignIn}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            currentUser={currentUser}
            userPosts={userPosts}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onOpenCreate={() => setCreateOpen(true)}
            onOpenLightbox={setLightboxPost}
            onProfileUpdated={(updates) =>
              setCurrentUser((prev) => (prev ? { ...prev, ...updates } : prev))
            }
          />
        )}
      </main>

      {currentUser && (
        <CreatePostModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          currentUser={currentUser}
          onCreated={() => setActiveTab('feed')}
        />
      )}

      <MediaLightbox
        post={lightboxPost}
        onClose={() => setLightboxPost(null)}
        onShareToChat={handleShareRequest}
      />

      <ShareToChatModal
        post={sharePost}
        rooms={[...channels, ...dms]}
        currentUser={currentUser}
        onClose={() => setSharePost(null)}
        onShared={(chatId) => {
          setSelectedChatId(chatId);
          setActiveTab('chat');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <VybzApp />
    </ErrorBoundary>
  );
}
