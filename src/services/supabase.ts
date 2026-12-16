/**
 * Supabase client (accounts, database, photos, AI function).
 * Only the project URL and the publishable (anon) key are used here: both are public by design,
 * the data is protected by Row Level Security. Never put a secret / service_role key in a VITE_ variable.
 * Without these two variables the app stays in guest mode.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { setFriendsAuth } from './friends/supabase';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
const embedded = import.meta.env.MODE === 'artifact' || import.meta.env.MODE === 'test';

export const AUTH_STORAGE_KEY = 'vesty:auth';

/** Error carried by an e-mail link (expired, already used…). Read before the client cleans the address bar. */
export const linkError: string | null = (() => {
  const p = new URLSearchParams(location.hash.slice(1));
  if (!p.has('error') && !p.has('error_code')) return null;
  try { history.replaceState(null, '', location.pathname + location.search); } catch { /* sandboxed */ }
  return p.get('error_code') ?? p.get('error');
})();

export const supabase: SupabaseClient | null = url && key && !embedded
  // Implicit flow: the link in the e-mail also works when it opens in another browser than the one used to sign up.
  ? createClient(url, key, { auth: { storageKey: AUTH_STORAGE_KEY, flowType: 'implicit', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } })
  : null;

// Friends and messages call Postgres functions with the signed-in user's access token.
if (supabase) {
  const client = supabase;
  setFriendsAuth(async () => (await client.auth.getSession()).data.session?.access_token ?? null);
}
