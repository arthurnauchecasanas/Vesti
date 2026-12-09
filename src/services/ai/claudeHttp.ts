/**
 * Claude through your own backend (see /server). The API key stays on the server.
 * Enabled by setting VITE_VESTI_API_URL at build time.
 */
import { parseRecognition, validateOutfits } from './validate';
import { AIError, type OutfitRequest, type StylistAI } from './types';

async function blobToBase64(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

export function createHttpProvider(baseUrl: string, getToken?: () => Promise<string | null>): StylistAI {
  const post = async (path: string, body: unknown) => {
    const token = await getToken?.();
    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body),
      });
    } catch {
      throw new AIError('network', 'Serveur VESTI injoignable.');
    }
    if (res.status === 429) throw new AIError('rate_limited', 'Trop de requêtes, réessaie dans un instant.');
    if (!res.ok) throw new AIError('network', `Erreur serveur (${res.status}).`);
    return res.json();
  };
  return {
    id: 'claude-api',
    label: 'Claude (API Anthropic)',
    supportsImages: true,
    async recognizeGarment(image) {
      return parseRecognition(await post('/api/ai/recognize', { mediaType: image.type || 'image/jpeg', data: await blobToBase64(image) }));
    },
    async generateOutfits(req: OutfitRequest) {
      const valid = validateOutfits(await post('/api/ai/outfits', req), req.wardrobe);
      if (!valid.length) throw new AIError('invalid_output', 'Aucune tenue valide renvoyée.');
      return valid;
    },
  };
}
