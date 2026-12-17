/**
 * No photos in the chat: whatever is sent, looks and pieces lose their photo thumbnail and are drawn
 * as illustrations. The database refuses them too (see supabase/migrations/*_chat_garments.sql).
 */
import type { SharedGarment, SharedOutfit } from '../friends/types';
import type { ChatAttachment } from './types';

export const noPhotoOutfit = (o: SharedOutfit | null | undefined): SharedOutfit | null =>
  o ? { ...o, pieces: o.pieces.map(({ photo: _p, ...rest }) => rest) } : null;

export const noPhotoGarment = (g: SharedGarment | null | undefined): SharedGarment | null => {
  if (!g) return null;
  const { photo: _p, ...rest } = g;
  return rest;
};

/** At most one thing per message: a look or a piece. */
export function chatSafe(a?: ChatAttachment): ChatAttachment {
  if (a?.outfit) return { outfit: noPhotoOutfit(a.outfit), garment: null };
  if (a?.garment) return { outfit: null, garment: noPhotoGarment(a.garment) };
  return { outfit: null, garment: null };
}
