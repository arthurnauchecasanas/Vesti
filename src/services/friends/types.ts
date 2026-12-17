import type { Garment, Slot, Subtype } from '../../domain/types';
import type { PatchId } from '../streak/streak';

/** A piece of a shared outfit: enough to draw it, nothing else from the wardrobe. */
export interface SharedPiece {
  slot: Slot;
  name: string;
  subtype: Subtype;
  color: string;
  colorHex: string;
  /** Small JPEG thumbnail (data: URL) when the piece was photographed. */
  photo?: string;
}

/** A piece of a shared wardrobe: what it takes to draw it and name it, nothing else. */
export interface SharedGarment {
  id: string;
  name: string;
  category: Garment['category'];
  subtype: Subtype;
  color: string;
  colorHex: string;
  material?: string;
  brand?: string;
  favorite?: boolean;
  /** Small JPEG thumbnail (data: URL) when the piece was photographed. */
  photo?: string;
}

export type WardrobeVisibility = 'private' | 'friends' | 'public';

export interface SharedOutfit {
  /** Local calendar day (YYYY-MM-DD) of the outfit. */
  date: string;
  /** Name the owner gave to the look, or empty: generated looks have no name. */
  title: string;
  pieces: SharedPiece[];
}

export interface SharedStreak {
  current: number;
  best: number;
  patch: PatchId;
  /** Days validated among the last 7 (YYYY-MM-DD), to draw the week. */
  days: string[];
  /** Last day kept in the series (validated or saved by a freeze), to tell whether the series is still alive. */
  lastDay: string | null;
}

/** What a user shows to their friends. */
export interface FriendShare {
  streak: SharedStreak | null;
  outfit: SharedOutfit | null;
  /** The user keeps their outfits private: friends see a lock, not the outfit. */
  outfitPrivate: boolean;
  /** Their wardrobe, when they show it (null: kept private). */
  wardrobe?: SharedGarment[] | null;
  wardrobeVisibility?: WardrobeVisibility;
}

export interface Friend {
  id: string;
  /** Shown everywhere: the nickname I gave them, else their own first name. */
  name: string;
  /** Their own first name, set only when I renamed them. */
  realName?: string;
  code: string;
  since: string;
  share: FriendShare | null;
}

export interface FriendRequest {
  id: string;
  userId: string;
  name: string;
  code: string;
  at: string;
}

/** Someone I blocked: no longer my friend, and neither of us can send a request to the other. */
export interface BlockedPerson {
  id: string;
  name: string;
  code: string;
}

export interface FriendsData {
  friends: Friend[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
  blocked?: BlockedPerson[];
}

export type SendResult = 'sent' | 'accepted' | 'already_sent' | 'already_friends' | 'self' | 'not_found' | 'too_many';

export interface FriendsBackend {
  /** 'demo' = fictional friends on this device only (preview, guest mode). */
  kind: 'demo' | 'online';
  myCode(displayName: string): Promise<string>;
  list(): Promise<FriendsData>;
  send(code: string): Promise<SendResult>;
  respond(requestId: string, accept: boolean): Promise<void>;
  cancel(requestId: string): Promise<void>;
  remove(friendId: string): Promise<void>;
  /** Removes them from my friends and stops any request between us. */
  block(personId: string): Promise<void>;
  unblock(personId: string): Promise<void>;
  /** Publishes my series, today's outfit and my wardrobe, each as my privacy settings allow. */
  publish(share: FriendShare): Promise<void>;
  /** Called when the data changed without the app asking (demo: a friend accepted). */
  subscribe(listener: () => void): () => void;
}

export const SEND_MESSAGE: Record<SendResult, string> = {
  sent: 'Demande envoyée',
  accepted: 'Vous êtes maintenant amis',
  already_sent: 'Tu lui as déjà envoyé une demande',
  already_friends: 'Vous êtes déjà amis',
  self: 'C’est ton propre code',
  not_found: 'Aucun compte avec ce code',
  too_many: 'Trop de demandes en attente, patiente un peu',
};
