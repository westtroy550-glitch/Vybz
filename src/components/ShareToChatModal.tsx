import { useState } from 'react';
import { Hash, Send, X } from 'lucide-react';
import { sendChatMessage } from '../lib/vybzService';
import type { ChatRoom, Post, UserPublic } from '../types/vybz';

interface ShareToChatModalProps {
  post: Post | null;
  rooms: ChatRoom[];
  currentUser: UserPublic | null;
  onClose: () => void;
  onShared: (chatId: string) => void;
}

export function ShareToChatModal({
  post,
  rooms,
  currentUser,
  onClose,
  onShared,
}: ShareToChatModalProps) {
  const [note, setNote] = useState('');
  const [sendingId, setSendingId] = useState<string | null>(null);

  if (!post || !currentUser) return null;

  const handleShare = async (room: ChatRoom) => {
    setSendingId(room.id);
    try {
      const msgText = note.trim()
        ? `${note.trim()} — "${post.caption || post.category}"`
        : `Shared ${post.authorName}'s ${post.mediaType}: "${post.caption || post.category}"`;
      await sendChatMessage(
        currentUser,
        room.id,
        msgText,
        post.mediaType,
        post.mediaUrl
      );
      setNote('');
      onShared(room.id);
      onClose();
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share post to chat"
        className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#131317] overflow-hidden shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
            Share to Chat
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <input
            type="text"
            value={note}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add an optional note…"
            className="w-full min-h-[40px] px-3.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
          />

          {rooms.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4 text-center">
              Open the Chat tab first to create or join a Vibe Channel.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {rooms.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  disabled={sendingId === room.id}
                  onClick={() => handleShare(room)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-rose-500 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {room.type === 'channel' && <Hash className="w-3.5 h-3.5 text-zinc-500 shrink-0" />}
                    <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {room.title}
                    </span>
                  </div>
                  <Send className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
