import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  BLUEPRINT_LIMITS,
  generateSafeId,
  sanitizeHandle,
  sanitizeText,
  sanitizeUrl,
} from './validation';
import type {
  AspectRatio,
  ChatRoom,
  MediaType,
  Post,
  PostComment,
  PostVisibility,
  ThemeMode,
  UserPrivate,
  UserPublic,
} from '../types/vybz';

export async function ensureUserProfile(
  firebaseUser: User
): Promise<{ publicProfile: UserPublic; privateInfo: UserPrivate }> {
  const uid = firebaseUser.uid;
  const publicPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;

  let publicSnap;
  try {
    publicSnap = await getDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, publicPath);
  }

  let privateSnap;
  try {
    privateSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, privatePath);
  }

  if (publicSnap.exists() && privateSnap.exists()) {
    return {
      publicProfile: publicSnap.data() as UserPublic,
      privateInfo: privateSnap.data() as UserPrivate,
    };
  }

  const displayName = sanitizeText(
    firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'VYBZ Creator',
    BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
  );
  const rawBaseHandle = (firebaseUser.email?.split('@')[0] || displayName).replace(/\s+/g, '.');
  const handle = sanitizeHandle(`${rawBaseHandle}${uid.slice(0, 3).toLowerCase()}`);
  const avatarUrl = sanitizeUrl(firebaseUser.photoURL || '');
  const email = sanitizeText(firebaseUser.email || '', BLUEPRINT_LIMITS.EMAIL_MAX);

  const newPublic: UserPublic = publicSnap.exists()
    ? (publicSnap.data() as UserPublic)
    : {
        uid,
        handle,
        displayName,
        bio: 'Creating videos, photos, and vibes on VYBZ.',
        avatarUrl,
        isPublic: true,
        postsCount: 0,
        followersCount: 0,
        followingCount: 0,
      };

  const newPrivate: UserPrivate = privateSnap.exists()
    ? (privateSnap.data() as UserPrivate)
    : {
        uid,
        email,
        theme: 'dark',
      };

  try {
    const batch = writeBatch(db);
    if (!publicSnap.exists()) {
      batch.set(doc(db, 'users', uid), {
        ...newPublic,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (!privateSnap.exists()) {
      batch.set(doc(db, 'users', uid, 'private', 'info'), {
        ...newPrivate,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, publicPath);
  }

  return { publicProfile: newPublic, privateInfo: newPrivate };
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    handle: string;
    bio: string;
    avatarUrl: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const cleanName = sanitizeText(updates.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  const cleanHandle = sanitizeHandle(updates.handle);
  const cleanBio = sanitizeText(updates.bio, BLUEPRINT_LIMITS.BIO_MAX);
  const cleanAvatar = sanitizeUrl(updates.avatarUrl);

  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      handle: cleanHandle,
      bio: cleanBio,
      avatarUrl: cleanAvatar,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateUserTheme(uid: string, theme: ThemeMode): Promise<void> {
  const path = `users/${uid}/private/info`;
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
      theme,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function uploadMediaFile(
  file: File
): Promise<{ url: string; mediaType: MediaType }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google before uploading media.');
  }
  const token = await user.getIdToken();
  const res = await fetch('/api/media', {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      Authorization: `Bearer ${token}`,
    },
    body: file,
  });

  const data = (await res.json()) as { url?: string; mediaType?: MediaType; error?: string };
  if (!res.ok || !data.url || !data.mediaType) {
    throw new Error(data.error || 'Failed to upload media file.');
  }
  return { url: data.url, mediaType: data.mediaType };
}

export async function createPost(
  author: UserPublic,
  input: {
    mediaType: MediaType;
    mediaUrl: string;
    posterUrl?: string;
    caption: string;
    category: string;
    aspectRatio: AspectRatio;
    durationSec?: number;
    visibility?: PostVisibility;
  }
): Promise<string> {
  const postId = generateSafeId('post');
  const path = `posts/${postId}`;
  const cleanUrl = sanitizeUrl(input.mediaUrl);
  if (!cleanUrl) {
    throw new Error('A valid media URL is required.');
  }

  const payload = {
    authorId: author.uid,
    authorName: sanitizeText(author.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Creator',
    authorHandle: sanitizeHandle(author.handle),
    authorAvatar: sanitizeUrl(author.avatarUrl),
    mediaType: input.mediaType,
    mediaUrl: cleanUrl,
    posterUrl: sanitizeUrl(input.posterUrl || ''),
    caption: sanitizeText(input.caption, BLUEPRINT_LIMITS.CAPTION_MAX),
    category: sanitizeText(input.category || 'Moments', BLUEPRINT_LIMITS.CATEGORY_MAX) || 'Moments',
    aspectRatio: input.aspectRatio,
    durationSec: Math.min(
      BLUEPRINT_LIMITS.DURATION_MAX,
      Math.max(0, Math.round(input.durationSec || 0))
    ),
    visibility: input.visibility || 'public',
    likesCount: 0,
    commentsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'posts', postId), payload);
    batch.update(doc(db, 'users', author.uid), {
      postsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return postId;
}

export async function deletePost(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function checkUserLikedPost(postId: string, uid: string): Promise<boolean> {
  const path = `posts/${postId}/likes/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'posts', postId, 'likes', uid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function togglePostLike(
  uid: string,
  postId: string,
  currentlyLiked: boolean
): Promise<boolean> {
  const path = `posts/${postId}/likes/${uid}`;
  try {
    const batch = writeBatch(db);
    const likeRef = doc(db, 'posts', postId, 'likes', uid);
    const postRef = doc(db, 'posts', postId);

    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(postRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(likeRef, {
        userId: uid,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return !currentlyLiked;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

function getMillis(ts: unknown): number {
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

export async function fetchPostComments(postId: string): Promise<PostComment[]> {
  const path = `posts/${postId}/comments`;
  try {
    const q = query(
      collection(db, 'posts', postId, 'comments'),
      where('postId', '==', postId),
      limit(50)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as PostComment);
    return items.sort((a, b) => getMillis(a.createdAt) - getMillis(b.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addPostComment(
  author: UserPublic,
  postId: string,
  rawText: string
): Promise<PostComment> {
  const text = sanitizeText(rawText, BLUEPRINT_LIMITS.COMMENT_MAX);
  if (!text) {
    throw new Error('Comment cannot be empty.');
  }
  const commentId = generateSafeId('cmt');
  const path = `posts/${postId}/comments/${commentId}`;

  const commentData = {
    postId,
    authorId: author.uid,
    authorName: sanitizeText(author.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Creator',
    authorHandle: sanitizeHandle(author.handle),
    authorAvatar: sanitizeUrl(author.avatarUrl),
    text,
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'posts', postId, 'comments', commentId), commentData);
    batch.update(doc(db, 'posts', postId), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return {
    id: commentId,
    ...commentData,
    createdAt: new Date(),
  };
}

export async function toggleFollow(
  followerUid: string,
  followingUid: string,
  currentlyFollowing: boolean
): Promise<boolean> {
  const followId = `${followerUid}_${followingUid}`;
  const path = `follows/${followId}`;

  try {
    const batch = writeBatch(db);
    const followRef = doc(db, 'follows', followId);
    const targetUserRef = doc(db, 'users', followingUid);
    const currentUserRef = doc(db, 'users', followerUid);

    if (currentlyFollowing) {
      batch.delete(followRef);
      batch.update(targetUserRef, {
        followersCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      batch.update(currentUserRef, {
        followingCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(followRef, {
        followerId: followerUid,
        followingId: followingUid,
        createdAt: serverTimestamp(),
      });
      batch.update(targetUserRef, {
        followersCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      batch.update(currentUserRef, {
        followingCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return !currentlyFollowing;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function initializeCommunityChannels(creator: UserPublic): Promise<void> {
  const channels = [
    {
      id: 'channel_vibe_lounge',
      title: 'Vibe Lounge',
      lastMessageText: 'Share your latest film frames, music mixes, and evening shots.',
    },
    {
      id: 'channel_street_cinema',
      title: 'Street Cinema & Reels',
      lastMessageText: '24fps handheld grading, lens talk, and short-form edits.',
    },
    {
      id: 'channel_analog_darkroom',
      title: 'Analog & Photo Critiques',
      lastMessageText: 'Medium format compositions, natural shadow studies, and film stock.',
    },
  ];

  try {
    for (const ch of channels) {
      const ref = doc(db, 'chats', ch.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          title: ch.title,
          type: 'channel',
          isPublic: true,
          participantIds: [creator.uid],
          participantNames: [sanitizeText(creator.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX)],
          createdBy: creator.uid,
          lastMessageText: ch.lastMessageText,
          lastMessageSender: 'VYBZ',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'chats');
  }
}

export async function createVibeChannel(
  creator: UserPublic,
  rawTitle: string
): Promise<ChatRoom> {
  const title = sanitizeText(rawTitle, BLUEPRINT_LIMITS.CHAT_TITLE_MAX);
  if (!title) {
    throw new Error('Channel name cannot be empty.');
  }
  const chatId = generateSafeId('ch');
  const path = `chats/${chatId}`;
  const roomData = {
    title,
    type: 'channel' as const,
    isPublic: true,
    participantIds: [creator.uid],
    participantNames: [sanitizeText(creator.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX)],
    createdBy: creator.uid,
    lastMessageText: `${creator.displayName} created #${title}`,
    lastMessageSender: creator.displayName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'chats', chatId), roomData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return { id: chatId, ...roomData };
}

export async function startDirectMessage(
  currentUser: UserPublic,
  targetUser: UserPublic
): Promise<ChatRoom> {
  const pair = [currentUser.uid, targetUser.uid].sort();
  const chatId = `dm_${pair[0]}_${pair[1]}`.slice(0, BLUEPRINT_LIMITS.UID_MAX);
  const path = `chats/${chatId}`;

  try {
    const existingSnap = await getDoc(doc(db, 'chats', chatId));
    if (existingSnap.exists()) {
      return { id: existingSnap.id, ...existingSnap.data() } as ChatRoom;
    }

    const dmData = {
      title: `${currentUser.displayName} & ${targetUser.displayName}`.slice(
        0,
        BLUEPRINT_LIMITS.CHAT_TITLE_MAX
      ),
      type: 'dm' as const,
      isPublic: false,
      participantIds: pair,
      participantNames: [
        sanitizeText(currentUser.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
        sanitizeText(targetUser.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      ],
      createdBy: currentUser.uid,
      lastMessageText: 'Started a direct conversation',
      lastMessageSender: currentUser.displayName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'chats', chatId), dmData);
    return { id: chatId, ...dmData };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function sendChatMessage(
  sender: UserPublic,
  chatId: string,
  rawText: string,
  mediaType: 'none' | 'photo' | 'video' = 'none',
  mediaUrl = ''
): Promise<void> {
  const cleanText = sanitizeText(rawText, BLUEPRINT_LIMITS.MESSAGE_MAX);
  const cleanMediaUrl = sanitizeUrl(mediaUrl);
  const effectiveText =
    cleanText || (mediaType === 'video' ? 'Shared a video' : mediaType === 'photo' ? 'Shared a photo' : '');

  if (!effectiveText) return;

  const messageId = generateSafeId('msg');
  const path = `chats/${chatId}/messages/${messageId}`;
  const senderName = sanitizeText(sender.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Creator';

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'chats', chatId, 'messages', messageId), {
      chatId,
      senderId: sender.uid,
      senderName,
      senderAvatar: sanitizeUrl(sender.avatarUrl),
      text: effectiveText,
      mediaType,
      mediaUrl: cleanMediaUrl,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'chats', chatId), {
      lastMessageText: sanitizeText(effectiveText, BLUEPRINT_LIMITS.LAST_MESSAGE_MAX),
      lastMessageSender: senderName,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchUserPosts(uid: string): Promise<Post[]> {
  const path = 'posts';
  try {
    const q = query(
      collection(db, 'posts'),
      where('authorId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post);
    return items.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
