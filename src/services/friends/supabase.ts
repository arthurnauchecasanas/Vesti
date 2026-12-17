/**
 * Online friends, stored in Supabase (see supabase/migrations/*_friends.sql).
 * Every call goes through a Postgres function that checks the signed-in user (auth.uid()),
 * so the app never reads the tables directly and cannot see anyone else's friends.
 *
 * Configuration: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY at build time, and the signed-in user's
 * access token, given by setFriendsAuth() once Supabase Auth is wired into the app.
 */
import type { FriendShare, FriendsBackend, FriendsData, PersonResult, PublicProfile, SendResult, UsernameResult } from './types';
import { normalizeUsername, isValidUsername } from './username';

const URL_ = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '').replace(/\/$/, '');
const ANON = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';

let getToken: (() => string | null | Promise<string | null>) | null = null;
/** Gives the friends service the Supabase access token of the signed-in user (null when signed out). */
export function setFriendsAuth(fn: typeof getToken) { getToken = fn; }

export const supabaseConfigured = () => !!(URL_ && ANON);
export async function friendsToken(): Promise<string | null> { return supabaseConfigured() && getToken ? await getToken() : null; }

export class FriendsError extends Error {}

export async function friendsRpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const token = await friendsToken();
  if (!token) throw new FriendsError('Connecte-toi pour retrouver tes amis.');
  let res: Response;
  try {
    res = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: ANON, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(args),
    });
  } catch {
    throw new FriendsError('Pas de connexion : réessaie dans un instant.');
  }
  if (!res.ok) throw new FriendsError(res.status === 401 ? 'Ta session a expiré, reconnecte-toi.' : `Erreur du serveur (${res.status}).`);
  return res.json() as Promise<T>;
}

export class SupabaseFriends implements FriendsBackend {
  kind = 'online' as const;
  private listeners = new Set<() => void>();
  async myCode(displayName: string) {
    const rows = await friendsRpc<{ code: string }[]>('my_friend_code', { new_name: displayName });
    return rows[0]?.code ?? '';
  }
  list() { return friendsRpc<FriendsData>('list_friends'); }
  send(code: string) { return friendsRpc<SendResult>('send_friend_request', { friend_code: code }); }
  async respond(id: string, accept: boolean) { await friendsRpc('respond_friend_request', { request_id: id, accept }); }
  async cancel(id: string) { await friendsRpc('cancel_friend_request', { request_id: id }); }
  async remove(friendId: string) { await friendsRpc('remove_friend', { friend_id: friendId }); }
  async publish(share: FriendShare) {
    await friendsRpc('publish_friend_share', {
      streak: share.streak, outfit: share.outfit, outfit_private: share.outfitPrivate,
      wardrobe: share.wardrobe ?? null, wardrobe_visibility: share.wardrobeVisibility ?? 'private',
    });
  }
  async myUsername() {
    const rows = await friendsRpc<{ username: string | null }[]>('my_friend_code', {});
    return (rows[0] as { username?: string | null } | undefined)?.username ?? null;
  }
  async setUsername(raw: string): Promise<UsernameResult> {
    const u = normalizeUsername(raw);
    if (!isValidUsername(u)) return 'invalid';
    return friendsRpc<UsernameResult>('set_username', { new_username: u });
  }
  async search(query: string) { return friendsRpc<PersonResult[]>('search_people', { query }); }
  async profile(userId: string) { return friendsRpc<PublicProfile | null>('get_profile', { person_id: userId }); }
  subscribe(l: () => void) {
    // Friends may accept or post their outfit at any time: refresh when the app comes back to the front.
    const on = () => document.visibilityState === 'visible' && l();
    document.addEventListener('visibilitychange', on);
    this.listeners.add(l);
    return () => { document.removeEventListener('visibilitychange', on); this.listeners.delete(l); };
  }
}
