import type { SharedOutfit } from '../friends/types';

/** One message between me and a friend. `mine` is true for the messages I sent. */
export interface ChatMessage {
  id: string;
  friendId: string;
  mine: boolean;
  text: string;
  /** A look sent in the conversation (same light format as the outfit shared with friends). */
  outfit?: SharedOutfit | null;
  at: string;
  /** For my messages: when the friend read it. */
  readAt?: string | null;
}

/** Last message and unread count of one conversation. */
export interface ChatSummary {
  friendId: string;
  last: ChatMessage | null;
  unread: number;
}

export interface ChatBackend {
  /** 'demo' = fictional friends who answer on this device only (preview, guest mode). */
  kind: 'demo' | 'online';
  summaries(): Promise<ChatSummary[]>;
  messages(friendId: string): Promise<ChatMessage[]>;
  send(friendId: string, text: string, outfit?: SharedOutfit | null): Promise<ChatMessage>;
  markRead(friendId: string): Promise<void>;
  /** Called when something changed without the app asking (a reply arrived). */
  subscribe(listener: () => void): () => void;
  /** Friends currently typing (demo only). */
  typing?: Set<string>;
}

export const MAX_MESSAGE = 1000;
