import { DemoFriends } from './demo';
import { SupabaseFriends, friendsToken } from './supabase';
import type { FriendsBackend } from './types';

export * from './types';
export * from './code';

let demo: DemoFriends | null = null;
let online: SupabaseFriends | null = null;

/** The online service when Supabase is configured and someone is signed in; otherwise the demo friends. */
export async function friendsBackend(): Promise<FriendsBackend> {
  if (import.meta.env.MODE !== 'artifact' && (await friendsToken())) return (online ??= new SupabaseFriends());
  return (demo ??= new DemoFriends());
}
export * from './username';
