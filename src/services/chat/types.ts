import type { SharedGarment, SharedOutfit } from '../friends/types';

/** One message between me and a friend. `mine` is true for the messages I sent. */
export interface ChatMessage {
  id: string;
  friendId: string;
  mine: boolean;
  text: string;
  /** A look sent in the conversation (same light format as the outfit shared with friends). */
  outfit?: SharedOutfit | null;
  /** A piece of my wardrobe sent in the conversation. Drawn as an illustration: no photo goes through the chat. */
  garment?: SharedGarment | null;
  at: string;
  /** For my messages: when the friend read it. */
  readAt?: string | null;
  /** When the sender changed the text. */
  editedAt?: string | null;
  /** When the sender deleted it for everyone: its text, look and piece are gone. */
  deletedAt?: string | null;
}

/**
 * What can go with a message: a look or a piece of my wardrobe, never a photo.
 * Pictures are not allowed in the chat (nobody can send an image they did not choose to show),
 * so looks and pieces are always drawn from their type and colour.
 */
export interface ChatAttachment {
  outfit?: SharedOutfit | null;
  garment?: SharedGarment | null;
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
  send(friendId: string, text: string, attach?: ChatAttachment): Promise<ChatMessage>;
  markRead(friendId: string): Promise<void>;
  /** Changes the text of one of my messages. */
  edit(messageId: string, text: string): Promise<void>;
  /** Deletes one of my messages for everyone (it stays as « Message supprimé »). */
  remove(messageId: string): Promise<void>;
  /** Called when something changed without the app asking (a reply arrived). */
  subscribe(listener: () => void): () => void;
  /** Friends currently typing (demo only). */
  typing?: Set<string>;
}

export const MAX_MESSAGE = 1000;
