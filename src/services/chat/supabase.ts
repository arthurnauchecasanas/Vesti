/**
 * Online messages between friends, stored in Supabase (see supabase/migrations/*_messages.sql).
 * Like the friends service, every call goes through a Postgres function that checks the signed-in user
 * and that both people are friends: nobody can read or write someone else's conversation.
 */
import { friendsRpc } from '../friends/supabase';
import { chatSafe } from './attach';
import type { ChatAttachment, ChatBackend, ChatMessage, ChatSummary } from './types';

const POLL_MS = 6000;

export class SupabaseChat implements ChatBackend {
  kind = 'online' as const;
  summaries() { return friendsRpc<ChatSummary[]>('list_conversations'); }
  messages(friendId: string) { return friendsRpc<ChatMessage[]>('list_messages', { friend_id: friendId }); }
  send(friendId: string, text: string, attach?: ChatAttachment) {
    const a = chatSafe(attach);
    return friendsRpc<ChatMessage>('send_message', { friend_id: friendId, body: text, outfit: a.outfit ?? null, garment: a.garment ?? null });
  }
  async markRead(friendId: string) { await friendsRpc('mark_messages_read', { friend_id: friendId }); }
  async edit(messageId: string, text: string) { await friendsRpc('edit_message', { message_id: messageId, body: text }); }
  async remove(messageId: string) { await friendsRpc('delete_message', { message_id: messageId }); }
  subscribe(l: () => void) {
    // New messages: poll while the app is in front, and refresh when it comes back.
    const tick = () => document.visibilityState === 'visible' && l();
    const t = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }
}
