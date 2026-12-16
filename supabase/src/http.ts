/** Shared by the Edge Functions: CORS, JSON answers, and who is calling. */
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response>): void };
export const env = (k: string) => Deno.env.get(k);

/** Server-side key, injected by Supabase in the function's environment. It never leaves this server. */
function serverKey(): string {
  try {
    const k = (JSON.parse(env('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>).default;
    if (k) return k;
  } catch { /* fall back to the legacy variable */ }
  return env('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/**
 * Serves a POST function reserved to signed-in users. The token is checked with Supabase Auth on every call
 * (a deleted account is refused at once), so the function does not depend on the gateway's own JWT check.
 */
export function serveForUsers(handler: (req: Request, user: User, admin: SupabaseClient) => Promise<unknown>) {
  Deno.serve(async (req) => {
    const cors = {
      // Safe with any origin: access relies on the bearer token only, never on cookies.
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': req.headers.get('access-control-request-headers') ?? 'authorization, apikey, content-type, x-client-info',
    };
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
    try {
      const token = req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
      if (!token) return json(401, { error: 'unauthorized' });
      const admin = createClient(env('SUPABASE_URL')!, serverKey(), { auth: { persistSession: false, autoRefreshToken: false } });
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data.user) return json(401, { error: 'unauthorized' });
      return json(200, await handler(req, data.user, admin));
    } catch (e) {
      if (e instanceof HttpError) return json(e.status, { error: e.message });
      console.error(e);
      return json(500, { error: 'server_error' });
    }
  });
}
