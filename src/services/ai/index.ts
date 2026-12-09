import { createArtifactProvider } from './claudeArtifact';
import { createHttpProvider } from './claudeHttp';
import type { StylistAI } from './types';

export * from './types';

/**
 * Picks the AI backend:
 * 1. VITE_VESTI_API_URL set → your server (Anthropic API key on the server).
 * 2. Running as a claude.ai artifact → Claude through the artifact runtime.
 * 3. Website build served by /server → same-origin API, if the server has a key.
 * 4. Otherwise → null: the app uses its local rule engine and says so.
 */
export async function resolveAI(): Promise<StylistAI | null> {
  const url = import.meta.env.VITE_VESTI_API_URL as string | undefined;
  if (url) return createHttpProvider(url.replace(/\/$/, ''));
  const inClaude = await createArtifactProvider().catch(() => null);
  if (inClaude) return inClaude;
  if (import.meta.env.MODE === 'artifact' || import.meta.env.MODE === 'test') return null;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch('/health', { signal: ctrl.signal });
    clearTimeout(t);
    const h = res.ok ? await res.json() : null;
    if (h?.ai) return createHttpProvider('');
  } catch { /* static hosting without the API */ }
  return null;
}
