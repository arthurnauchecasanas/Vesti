/**
 * Edge Function "ai": Claude for signed-in users. The Anthropic key is a Supabase secret (ANTHROPIC_API_KEY).
 *   POST { action: 'status' }                                  → { ai: boolean }
 *   POST { action: 'recognize', mediaType, data (base64) }     → RecognizedGarment JSON
 *   POST { action: 'outfits', request: OutfitRequest }         → { outfits: [...] } (ids only)
 * Optional secrets: VESTI_MODEL, VESTI_AI_PER_DAY (per user and per kind), VESTI_AI_GLOBAL_PER_DAY.
 */
import Anthropic from '@anthropic-ai/sdk';
import { RECOGNITION_PROMPT, RECOGNITION_SCHEMA, OUTFITS_SCHEMA, buildOutfitPrompt } from '../../src/services/ai/prompts';
import { validateOutfits } from '../../src/services/ai/validate';
import type { OutfitRequest } from '../../src/services/ai/types';
import { HttpError, env, serveForUsers } from './http';

const PER_MINUTE = 10;
const MAX_IMAGE = 6_000_000;
const MAX_REQUEST = 400_000;

type Content = Anthropic.Beta.Messages.BetaContentBlockParam[];

/** One structured-output call, with server-side fallback if the model declines. */
async function askJson(content: Content, schema: unknown, effort: 'low' | 'medium') {
  const client = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY') });
  try {
    const res = await client.beta.messages.create({
      model: env('VESTI_MODEL') || 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort, format: { type: 'json_schema', schema: schema as Record<string, unknown> } },
      messages: [{ role: 'user', content }],
    });
    if (res.stop_reason === 'refusal') throw new HttpError(422, 'refused');
    const text = res.content.find((b) => b.type === 'text');
    if (!text || text.type !== 'text') throw new HttpError(502, 'no_text');
    return JSON.parse(text.text);
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'rate_limited');
    if (e instanceof Anthropic.APIConnectionError) throw new HttpError(503, 'upstream_unreachable');
    if (e instanceof Anthropic.APIError) { console.error(e.status, e.message); throw new HttpError(502, 'upstream_error'); }
    throw e;
  }
}

serveForUsers(async (req, user, admin) => {
  const raw = await req.text();
  if (raw.length > MAX_IMAGE) throw new HttpError(413, 'too_large');
  let b: { action?: string; mediaType?: string; data?: string; request?: OutfitRequest };
  try { b = JSON.parse(raw); } catch { throw new HttpError(400, 'invalid_json'); }

  const hasKey = !!env('ANTHROPIC_API_KEY');
  if (b.action === 'status') return { ai: hasKey };
  if (b.action !== 'recognize' && b.action !== 'outfits') throw new HttpError(400, 'unknown_action');
  if (!hasKey) throw new HttpError(503, 'ai_not_configured');

  // Check the request first: an invalid one costs no quota.
  if (b.action === 'recognize' && (!b.data || !/^image\/(jpeg|png|webp|gif)$/.test(b.mediaType ?? ''))) throw new HttpError(400, 'invalid_image');
  if (b.action === 'outfits') {
    if (!Array.isArray(b.request?.wardrobe) || !b.request.wardrobe.length || !b.request.profile || !b.request.weather) throw new HttpError(400, 'empty_wardrobe');
    if (raw.length > MAX_REQUEST) throw new HttpError(413, 'too_large');
  }

  const { data: allowed, error } = await admin.rpc('consume_ai_quota', {
    p_user: user.id, p_kind: b.action, p_per_minute: PER_MINUTE,
    p_per_day: Number(env('VESTI_AI_PER_DAY')) || 60, p_global_per_day: Number(env('VESTI_AI_GLOBAL_PER_DAY')) || 500,
  });
  if (error) { console.error(error); throw new HttpError(500, 'quota_unavailable'); }
  if (!allowed) throw new HttpError(429, 'rate_limited');

  if (b.action === 'recognize') {
    return askJson([
      { type: 'image', source: { type: 'base64', media_type: b.mediaType as 'image/jpeg', data: b.data! } },
      { type: 'text', text: RECOGNITION_PROMPT },
    ], RECOGNITION_SCHEMA, 'low');
  }
  const r = b.request!;
  const json = await askJson([{ type: 'text', text: buildOutfitPrompt({
    ...r, recentOutfits: Array.isArray(r.recentOutfits) ? r.recentOutfits : [], count: Math.min(Math.max(Number(r.count) || 1, 1), 6),
  }) }], OUTFITS_SCHEMA, 'medium');
  // Enforce the absolute rule server-side too: only real wardrobe ids leave this server.
  return { outfits: validateOutfits(json, r.wardrobe).map((o) => ({ ...o.items, outerwear: o.items.outerwear ?? '', title: o.title, explanation: o.explanation })) };
});
