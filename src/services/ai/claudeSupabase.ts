/**
 * Claude through the Supabase Edge Function "ai" (supabase/src/ai.ts), for signed-in users.
 * The Anthropic key stays on the server; calls are limited per user.
 */
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../supabase';
import { parseRecognition, validateOutfits } from './validate';
import { AIError, type OutfitRequest, type StylistAI } from './types';

async function blobToBase64(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

async function call(body: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await supabase!.functions.invoke('ai', { body });
  if (!error) return data;
  if (!(error instanceof FunctionsHttpError)) throw new AIError('network', 'Serveur VESTY injoignable.');
  const status = (error.context as Response).status;
  if (status === 429) throw new AIError('rate_limited', 'Trop de demandes à Claude, réessaie plus tard.');
  if (status === 401) throw new AIError('session_expired', 'Ta session a expiré, reconnecte-toi.');
  if (status === 422) throw new AIError('refused', 'Claude n’a pas pu traiter cette demande.');
  throw new AIError('network', `Erreur serveur (${status}).`);
}

/** null when the function is not deployed or has no Anthropic key yet. */
export async function createSupabaseProvider(): Promise<StylistAI | null> {
  if (!supabase) return null;
  const status = await call({ action: 'status' }).catch(() => null) as { ai?: boolean } | null;
  if (!status?.ai) return null;
  return {
    id: 'claude-api',
    label: 'Claude (API Anthropic)',
    supportsImages: true,
    async recognizeGarment(image) {
      return parseRecognition(await call({ action: 'recognize', mediaType: image.type || 'image/jpeg', data: await blobToBase64(image) }));
    },
    async generateOutfits(req: OutfitRequest) {
      // Claude only needs the attributes: the photos stay out of the request.
      const wardrobe = req.wardrobe.map(({ photo: _photo, photoOriginal: _original, ...g }) => g);
      const valid = validateOutfits(await call({ action: 'outfits', request: { ...req, wardrobe } }), req.wardrobe);
      if (!valid.length) throw new AIError('invalid_output', 'Aucune tenue valide renvoyée.');
      return valid;
    },
  };
}
