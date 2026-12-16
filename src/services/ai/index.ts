import { createArtifactProvider } from './claudeArtifact';
import { createSupabaseProvider } from './claudeSupabase';
import type { StylistAI } from './types';

export * from './types';

/**
 * Picks the AI backend:
 * 1. Running as a claude.ai artifact → Claude through the artifact runtime.
 * 2. Signed in on the website → the Supabase Edge Function "ai", if it has an Anthropic key.
 * 3. Otherwise → null: the app uses its local rule engine and says so.
 */
export async function resolveAI(signedIn: boolean): Promise<StylistAI | null> {
  const inClaude = await createArtifactProvider().catch(() => null);
  if (inClaude) return inClaude;
  return signedIn ? createSupabaseProvider().catch(() => null) : null;
}
