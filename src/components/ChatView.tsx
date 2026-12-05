import { useEffect, useRef, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Hash,
  Image as ImageIcon,
  MessageCircle,
  Plus,
  Send,
  UserPlus,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  createVibeChannel,
  initializeCommunityChannels,
  sendChatMessage,
  startDirectMessage,
  uploadMediaFile,
} from '../lib/vybzService';
import { BLUEPRINT_LIMITS, formatRelativeTime } from '../lib/validation';
import type { ChatMessage, ChatRoom, UserPublic } from '../types/vybz';
import { Avatar } from './Avatar';
import { MediaImage } from './MediaFallback';

interface ChatViewProps {
  currentUser: UserPublic | null;
  authReady: boolean;
  channels: ChatRoom[];
  dms: ChatRoom[];
  creators: UserPublic[];
  selectedChatId: string | null;
  onSelectChatId: (chatId: string | null) => void;
  onSignIn: () => void;
}

export function ChatView({
  currentUser,
  authReady,
  channels,
  dms,
  creators,
  selectedChatId,
  onSelectChatId,
  onSignIn,
}: ChatViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [pendingMedia, setPendingMedia] = useState<{
    url: string;
    mediaType: 'photo' | 'video';
  } | null>(null);
  const [showNewChannel, setShowNewChannel] = useState(false);
  const [newChannelTitle, setNewChannelTitle] = useState('');
  const [showNewDm, setShowNewDm] = useState(false);
  const [seedingChannels, setSeedingChannels] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const allRooms = [...channels, ...dms];
  const activeRoom =
    allRooms.find((r) => r.id === selectedChatId) || allRooms[0] || null;

  // Sync default selected room on desktop
  useEffect(() => {
    if (!selectedChatId && allRooms.length > 0) {
      onSelectChatId(allRooms[0].id);
    }
  }, [selectedChatId, allRooms, onSelectChatId]);

  // Real-time onSnapshot listener for active chat messages
  useEffect(() => {
    if (!authReady || !currentUser || !activeRoom) {
      setMessages([]);
      return;
    }

    setLoadingMessages(true);
    const path = `chats/${activeRoom.id}/messages`;
    const q = query(
      collection(db, 'chats', activeRoom.id, 'messages'),
      where('chatId', '==', activeRoom.id),
      limit(80)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const toMs = (ts: unknown): number => {
          if (!ts) return Date.now();
          if (
            typeof ts === 'object' &&
            ts !== null &&
            'toMillis' in ts &&
            typeof (ts as { toMillis: () => number }).toMillis === 'function'
          ) {
            return (ts as { toMillis: () => number }).toMillis();
          }
          return 0;
        };
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }) as ChatMessage)
          .sort((a, b) => toMs(a.createdAt) - toMs(b.createdAt));
        setMessages(list);
        setLoadingMessages(false);
      },
      (err) => {
        setLoadingMessages(false);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, currentUser, activeRoom?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeRoom?.id]);

  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#131317] p-8 sm:p-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-rose-600/10 text-rose-500 flex items-center justify-center mx-auto mb-4">
            <MessageCircle className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            Real-time Chat & Vibe Channels
          </h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
            Sign in with Google to message creators directly, share reels and photos in chat, and join live channels.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  const handleInitChannels = async () => {
    setSeedingChannels(true);
    setError('');
    try {
      await initializeCommunityChannels(currentUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create channels.');
    } finally {
      setSeedingChannels(false);
    }
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelTitle.trim()) return;
    setError('');
    try {
      const created = await createVibeChannel(currentUser, newChannelTitle);
      setNewChannelTitle('');
      setShowNewChannel(false);
      onSelectChatId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create channel.');
    }
  };

  const handleStartDm = async (target: UserPublic) => {
    setError('');
    try {
      const dm = await startDirectMessage(currentUser, target);
      setShowNewDm(false);
      onSelectChatId(dm.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start direct message.');
    }
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingMedia(true);
    try {
      const uploaded = await uploadMediaFile(file);
      setPendingMedia(uploaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Attachment upload failed.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    if (!text.trim() && !pendingMedia) return;

    setSending(true);
    setError('');
    try {
      await sendChatMessage(
        currentUser,
        activeRoom.id,
        text,
        pendingMedia?.mediaType || 'none',
        pendingMedia?.url || ''
      );
      setText('');
      setPendingMedia(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const getRoomDisplayTitle = (room: ChatRoom): string => {
    if (room.type === 'channel') return room.title;
    const otherName = room.participantNames.find((n) => n !== currentUser.displayName);
    return otherName || room.title;
  };

  const availableDmUsers = creators.filter(
    (c) => c.uid !== currentUser.uid && !c.uid.startsWith('showcase_')
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 md:py-6">
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#131317] overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-148px)] md:h-[calc(100vh-112px)] min-h-[520px]">
        {/* Left Sidebar: Channels & DMs */}
        <aside
          className={`md:col-span-4 lg:col-span-3 border-r border-zinc-200 dark:border-zinc-800/80 flex flex-col overflow-hidden ${
            selectedChatId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800/80 flex items-center justify-between gap-2">
            <h1 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
              Messages
            </h1>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setShowNewChannel((v) => !v);
                  setShowNewDm(false);
                }}
                title="New Channel"
                aria-label="New Channel"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewDm((v) => !v);
                  setShowNewChannel(false);
                }}
                title="Direct Message"
                aria-label="Start Direct Message"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Inline Create Channel Form */}
          {showNewChannel && (
            <form
              onSubmit={handleCreateChannel}
              className="p-3 border-b border-zinc-200 dark:border-zinc-800/80 bg-zinc-50 dark:bg-zinc-900/50 space-y-2"
            >
              <input
                type="text"
                value={newChannelTitle}
                maxLength={BLUEPRINT_LIMITS.CHAT_TITLE_MAX}
                onChange={(e) => setNewChannelTitle(e.target.value)}
                placeholder="Channel name (e.g. Film Club)"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewChannel(false)}
                  className="px-2.5 py-1 text-xs text-zinc-500 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-medium cursor-pointer"
                >
                  Create
                </button>
              </div>
            </form>
          )}

          {/* Inline DM Picker */}
          {showNewDm && (
            <div className="p-3 border-b border-zinc-200 dark:border-zinc-800/80 bg-zinc-50 dark:bg-zinc-900/50 space-y-2 max-h-52 overflow-y-auto">
              <p className="text-[11px] font-medium text-zinc-500">
                Message a creator
              </p>
              {availableDmUsers.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  Other signed-in creators will appear here as they join VYBZ.
                </p>
              ) : (
                availableDmUsers.map((u) => (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => handleStartDm(u)}
                    className="w-full flex items-center gap-2.5 p-2 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-left transition-colors cursor-pointer"
                  >
                    <Avatar src={u.avatarUrl} name={u.displayName} size="xs" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {u.displayName}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate">
                        @{u.handle}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-5">
            {/* Public Channels */}
            <div>
              <div className="px-2 mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  Vibe Channels
                </span>
                <span className="text-[11px] font-mono text-zinc-500">
                  {channels.length}
                </span>
              </div>
              {channels.length === 0 ? (
                <div className="px-2 py-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200/70 dark:border-zinc-800/80 text-center">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    No channels created yet.
                  </p>
                  <button
                    type="button"
                    disabled={seedingChannels}
                    onClick={handleInitChannels}
                    className="mt-2.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium transition-colors cursor-pointer"
                  >
                    {seedingChannels ? 'Creating…' : 'Create Starter Channels'}
                  </button>
                </div>
              ) : (
                <div className="space-y-1">
                  {channels.map((room) => {
                    const active = activeRoom?.id === room.id;
                    return (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => onSelectChatId(room.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors cursor-pointer ${
                          active
                            ? 'bg-zinc-900 text-white dark:bg-zinc-800 dark:text-white'
                            : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/50 text-zinc-800 dark:text-zinc-200'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Hash className="w-3.5 h-3.5 opacity-70 shrink-0" />
                          <span className="text-xs font-semibold truncate">
                            {room.title}
                          </span>
                        </div>
                        <p className="text-[11px] opacity-65 truncate mt-0.5 pl-5">
                          {room.lastMessageText}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Direct Messages */}
            <div>
              <div className="px-2 mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  Direct Messages
                </span>
                <span className="text-[11px] font-mono text-zinc-500">
                  {dms.length}
                </span>
              </div>
              {dms.length === 0 ? (
                <p className="px-2 text-xs text-zinc-500 dark:text-zinc-400">
                  Start a direct message from Creators or the + icon above.
                </p>
              ) : (
                <div className="space-y-1">
                  {dms.map((room) => {
                    const active = activeRoom?.id === room.id;
                    const title = getRoomDisplayTitle(room);
                    return (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => onSelectChatId(room.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-zinc-900 text-white dark:bg-zinc-800'
                            : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/50 text-zinc-800 dark:text-zinc-200'
                        }`}
                      >
                        <Avatar name={title} size="xs" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate">{title}</p>
                          <p className="text-[11px] opacity-65 truncate">
                            {room.lastMessageText}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Main Message Thread */}
        <section
          className={`md:col-span-8 lg:col-span-9 flex flex-col overflow-hidden ${
            selectedChatId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {activeRoom ? (
            <>
              {/* Thread Header */}
              <div className="px-4 sm:px-6 py-3.5 border-b border-zinc-200 dark:border-zinc-800/80 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectChatId(null)}
                    aria-label="Back to conversations"
                    className="md:hidden min-w-[40px] min-h-[40px] -ml-2 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100 truncate">
                      {activeRoom.type === 'channel'
                        ? `# ${activeRoom.title}`
                        : getRoomDisplayTitle(activeRoom)}
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {activeRoom.type === 'channel'
                        ? 'Public community channel'
                        : 'Private direct conversation'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
                {loadingMessages ? (
                  <p className="text-xs text-zinc-500">Loading messages…</p>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      No messages in this conversation yet. Say hello below.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === currentUser.uid;
                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2.5 ${
                          isMine ? 'flex-row-reverse' : 'flex-row'
                        }`}
                      >
                        {!isMine && (
                          <Avatar
                            src={msg.senderAvatar}
                            name={msg.senderName}
                            size="xs"
                            className="mb-1"
                          />
                        )}
                        <div
                          className={`max-w-[78%] sm:max-w-[65%] space-y-1.5 ${
                            isMine ? 'items-end' : 'items-start'
                          } flex flex-col`}
                        >
                          <div className="flex items-center gap-2 text-[11px] text-zinc-500 px-1">
                            {!isMine && (
                              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                                {msg.senderName}
                              </span>
                            )}
                            <span className="font-mono">
                              {formatRelativeTime(msg.createdAt)}
                            </span>
                          </div>

                          <div
                            className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed break-words ${
                              isMine
                                ? 'bg-rose-600 text-white rounded-br-sm'
                                : 'bg-zinc-100 dark:bg-zinc-800/90 text-zinc-900 dark:text-zinc-100 rounded-bl-sm'
                            }`}
                          >
                            {msg.mediaUrl && msg.mediaType === 'photo' && (
                              <div className="mb-2 rounded-xl overflow-hidden max-w-xs bg-black/20">
                                <MediaImage
                                  src={msg.mediaUrl}
                                  alt={msg.text}
                                  className="w-full max-h-60 object-cover"
                                />
                              </div>
                            )}
                            {msg.mediaUrl && msg.mediaType === 'video' && (
                              <div className="mb-2 rounded-xl overflow-hidden max-w-xs bg-black">
                                <video
                                  src={msg.mediaUrl}
                                  controls
                                  playsInline
                                  className="w-full max-h-60 object-contain"
                                />
                              </div>
                            )}
                            <p>{msg.text}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Composer */}
              <div className="p-3 sm:p-4 border-t border-zinc-200 dark:border-zinc-800/80 space-y-2">
                {error && (
                  <p className="text-xs text-rose-500 font-medium px-1" role="alert">
                    {error}
                  </p>
                )}

                {pendingMedia && (
                  <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    <span className="text-xs text-zinc-700 dark:text-zinc-300 truncate">
                      Attached {pendingMedia.mediaType}: {pendingMedia.url.split('/').pop()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingMedia(null)}
                      aria-label="Remove attachment"
                      className="text-zinc-500 hover:text-rose-500 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <form onSubmit={handleSend} className="flex items-center gap-2">
                  <label
                    title="Attach photo or video"
                    className="min-w-[44px] min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-rose-500 hover:text-rose-500 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <ImageIcon className="w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*,video/*"
                      onChange={handleAttachFile}
                      className="hidden"
                    />
                  </label>

                  <input
                    type="text"
                    value={text}
                    maxLength={BLUEPRINT_LIMITS.MESSAGE_MAX}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={
                      uploadingMedia
                        ? 'Uploading attachment…'
                        : `Message ${
                            activeRoom.type === 'channel'
                              ? `#${activeRoom.title}`
                              : getRoomDisplayTitle(activeRoom)
                          }…`
                    }
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-rose-500"
                  />

                  <button
                    type="submit"
                    disabled={sending || uploadingMedia || (!text.trim() && !pendingMedia)}
                    aria-label="Send message"
                    className="min-w-[44px] min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Select a channel or create starter channels to start chatting.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
