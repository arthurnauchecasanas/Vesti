/**
 * VESTI API — keeps the Anthropic key on the server.
 * Serves the website (dist/) and the AI routes from one place:
 *   npm run build && ANTHROPIC_API_KEY=sk-ant-... npm start      (port 8787 or $PORT)
 * Without a key the site still works with the local engine.
 *
 * Routes
 *   POST /api/ai/recognize  { mediaType, data(base64) }  → RecognizedGarment JSON
 *   POST /api/ai/outfits    OutfitRequest                → { outfits: [...] } (ids only)
 */
import Anthropic from '@anthropic-ai/sdk';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { RECOGNITION_PROMPT, RECOGNITION_SCHEMA, OUTFITS_SCHEMA, buildOutfitPrompt } from '../src/services/ai/prompts';
import { validateOutfits } from '../src/services/ai/validate';
import type { OutfitRequest } from '../src/services/ai/types';

const MODEL = process.env.VESTI_MODEL ?? 'claude-opus-5-5';
const HAS_KEY = !!process.env.ANTHROPIC_API_KEY;
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY ?? 'missing' });
const app = new Hono();
app.use('/api/*', cors({ origin: process.env.VESTI_ALLOWED_ORIGIN ?? '*' }));

type Content = Anthropic.Beta.Messages.BetaContentBlockParam[];

/** One structured-output call, with server-side fallback if the model declines. */
async function askJson(content: Content, schema: Record<string, unknown>, effort: 'low' | 'medium') {
  const res = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort, format: { type: 'json_schema', schema } },
    messages: [{ role: 'user', content }],
  });
  if (res.stop_reason === 'refusal') throw Object.assign(new Error('refused'), { status: 422 });
  const text = res.content.find((b) => b.type === 'text');
  if (!text || text.type !== 'text') throw Object.assign(new Error('no text'), { status: 502 });
  return JSON.parse(text.text);
}

function fail(e: unknown) {
  if (e instanceof Anthropic.RateLimitError) return { status: 429, msg: 'rate_limited' };
  if (e instanceof Anthropic.APIConnectionError) return { status: 503, msg: 'upstream_unreachable' };
  if (e instanceof Anthropic.APIError) return { status: 502, msg: 'upstream_error' };
  const status = (e as { status?: number }).status ?? 500;
  return { status, msg: (e as Error).message };
}

app.post('/api/ai/recognize', async (c) => {
  const { mediaType, data } = await c.req.json<{ mediaType: string; data: string }>();
  if (!data || !/^image\/(jpeg|png|webp|gif)$/.test(mediaType)) return c.json({ error: 'invalid_image' }, 400);
  try {
    const json = await askJson([
      { type: 'image', source: { type: 'base64', media_type: mediaType as 'image/jpeg', data } },
      { type: 'text', text: RECOGNITION_PROMPT },
    ], RECOGNITION_SCHEMA as unknown as Record<string, unknown>, 'low');
    return c.json(json);
  } catch (e) {
    const f = fail(e);
    return c.json({ error: f.msg }, f.status as 400);
  }
});

app.post('/api/ai/outfits', async (c) => {
  const req = await c.req.json<OutfitRequest>();
  if (!Array.isArray(req.wardrobe) || !req.wardrobe.length) return c.json({ error: 'empty_wardrobe' }, 400);
  try {
    const json = await askJson([{ type: 'text', text: buildOutfitPrompt({ ...req, count: Math.min(Math.max(req.count || 1, 1), 6) }) }],
      OUTFITS_SCHEMA as unknown as Record<string, unknown>, 'medium');
    // Enforce the absolute rule server-side too: only real wardrobe ids leave this server.
    const outfits = validateOutfits(json, req.wardrobe).map((o) => ({ ...o.items, outerwear: o.items.outerwear ?? '', title: o.title, explanation: o.explanation }));
    return c.json({ outfits });
  } catch (e) {
    const f = fail(e);
    return c.json({ error: f.msg }, f.status as 400);
  }
});

app.get('/health', (c) => c.json({ ok: true, ai: HAS_KEY, model: MODEL }));

// The website itself (npm run build → dist/). Unknown paths fall back to index.html.
const DIST = process.env.VESTI_DIST ?? './dist';
app.use('/*', serveStatic({ root: DIST }));
app.get('*', serveStatic({ path: `${DIST}/index.html` }));

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port });
console.log(`VESTI on http://localhost:${port} (IA ${HAS_KEY ? 'active' : 'désactivée : ANTHROPIC_API_KEY manquante'})`);
