export type MediaType = 'video' | 'photo';
export type AspectRatio = '9:16' | '4:3' | '1:1' | '16:9';
export type PostVisibility = 'public' | 'private';
export type ThemeMode = 'dark' | 'light';
export type NavTab = 'feed' | 'reels' | 'photos' | 'chat' | 'profile';

export interface UserPublic {
  uid: string;
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  isPublic: boolean;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivate {
  uid: string;
  email: string;
  theme: ThemeMode;
  updatedAt?: unknown;
}

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  mediaType: MediaType;
  mediaUrl: string;
  posterUrl: string;
  caption: string;
  category: string;
  aspectRatio: AspectRatio;
  durationSec: number;
  visibility: PostVisibility;
  likesCount: number;
  commentsCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
  isShowcase?: boolean;
  timeLabel?: string;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  text: string;
  createdAt?: unknown;
}

export interface ChatRoom {
  id: string;
  title: string;
  type: 'dm' | 'channel';
  isPublic: boolean;
  participantIds: string[];
  participantNames: string[];
  createdBy: string;
  lastMessageText: string;
  lastMessageSender: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  mediaType: 'none' | 'photo' | 'video';
  mediaUrl: string;
  createdAt?: unknown;
}

export interface Follow {
  id: string;
  followerId: string;
  followingId: string;
  createdAt?: unknown;
}
