import { friendsToken } from '../friends/supabase';
import { DemoChat } from './demo';
import { SupabaseChat } from './supabase';
import type { ChatBackend } from './types';

export * from './types';

let demo: DemoChat | null = null;
let online: SupabaseChat | null = null;

/** Same rule as the friends: online when Supabase is configured and someone is signed in, else the demo. */
export async function chatBackend(): Promise<ChatBackend> {
  if (import.meta.env.MODE !== 'artifact' && (await friendsToken())) return (online ??= new SupabaseChat());
  return (demo ??= new DemoChat());
}
