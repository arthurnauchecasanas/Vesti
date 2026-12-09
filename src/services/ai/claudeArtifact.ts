/**
 * Claude through the claude.ai artifact runtime (`claude.use("sample")`).
 * Available only when VESTI runs as a published Claude artifact; each viewer
 * is asked for consent on first use. No API key is involved.
 */
import { buildOutfitPrompt, RECOGNITION_PROMPT } from './prompts';
import { parseRecognition, validateOutfits } from './validate';
import { AIError, type OutfitRequest, type StylistAI } from './types';

type SampleFn = ((input: unknown, opts?: Record<string, unknown>) => Promise<{ text: string }>) & {
  json?: (input: unknown, opts?: Record<string, unknown>) => Promise<unknown>;
  limits?: () => Promise<{ images?: boolean }>;
};

function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw new AIError('invalid_output', 'Réponse sans JSON.');
  return JSON.parse(text.slice(start, end + 1));
}

function mapError(e: unknown): AIError {
  if (e instanceof AIError) return e;
  const code = (e as { code?: string })?.code;
  if (code === 'not_granted' || code === 'sampling_disabled' || code === 'not_declared' || code === 'capability_disabled')
    return new AIError('not_granted', 'Accès à Claude refusé.');
  if (code === 'images_unavailable' || code === 'capability_removed') return new AIError('images_unavailable', 'Cette version de l’app Claude ne permet pas encore d’envoyer des photos.');
  if (code === 'image_rejected') return new AIError('image_rejected', 'Photo refusée (format ou taille).');
  if (code === 'refused') return new AIError('refused', 'Claude n’a pas voulu analyser cette photo.');
  if (code === 'session_expired') return new AIError('session_expired', 'Reconnecte-toi à Claude puis réessaie.');
  if (code === 'invalid_json') return new AIError('invalid_output', 'Réponse de Claude illisible.');
  if (code === 'rate_limited') return new AIError('rate_limited', 'Claude est très sollicité, réessaie dans un instant.');
  return new AIError('network', (e as Error)?.message || 'Claude ne répond pas.');
}

export async function createArtifactProvider(): Promise<StylistAI | null> {
  const w = window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } };
  if (!w.claude?.use) return null;
  const sample = (await Promise.race([
    w.claude.use('sample'),
    new Promise((r) => setTimeout(() => r(null), 10000)),
  ])) as SampleFn | null;
  if (!sample) return null;
  let images = false;
  try { images = !!(await sample.limits?.())?.images; } catch { images = false; }

  const ask = async (prompt: string, opts: Record<string, unknown> = {}) => {
    try {
      if (sample.json) return await sample.json(prompt, opts);
      const r = await sample(prompt, opts);
      return extractJson(r.text);
    } catch (e) {
      throw mapError(e);
    }
  };

  return {
    id: 'claude-artifact',
    label: 'Claude (via claude.ai)',
    supportsImages: images,
    async recognizeGarment(image: Blob) {
      if (!images) throw new AIError('unavailable', 'La reconnaissance d’images n’est pas disponible ici.');
      return parseRecognition(await ask(RECOGNITION_PROMPT, { images: [image], modelTier: 'default', cache: false }));
    },
    async generateOutfits(req: OutfitRequest) {
      const raw = await ask(buildOutfitPrompt(req), { modelTier: 'default', cache: false });
      const valid = validateOutfits(raw, req.wardrobe);
      if (!valid.length) throw new AIError('invalid_output', 'Aucune tenue valide renvoyée.');
      return valid;
    },
  };
}
