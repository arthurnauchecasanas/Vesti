/** Messages with friends: conversation list, unread count (tab badge) and the open conversation. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useVesti } from './store';
import { chatBackend, type ChatAttachment, type ChatBackend, type ChatMessage, type ChatSummary } from '../services/chat';

interface ChatCtx {
  mode: ChatBackend['kind'] | null;
  summaries: ChatSummary[];
  unread: number;
  /** Conversation shown full screen (friend id), or null. */
  openId: string | null;
  open: (friendId: string) => void;
  close: () => void;
  messages: ChatMessage[];
  typing: boolean;
  send: (text: string, attach?: ChatAttachment) => Promise<boolean>;
  edit: (messageId: string, text: string) => Promise<boolean>;
  /** Deletes one of my messages for everyone. */
  removeForAll: (messageId: string) => Promise<boolean>;
}

const Ctx = createContext<ChatCtx | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const { toast } = useVesti();
  const [backend, setBackend] = useState<ChatBackend | null>(null);
  const [summaries, setSummaries] = useState<ChatSummary[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const openRef = useRef(openId);
  openRef.current = openId;

  useEffect(() => { chatBackend().then(setBackend); }, []);

  const refresh = useCallback(async () => {
    if (!backend) return;
    try {
      const id = openRef.current;
      if (id) {
        await backend.markRead(id);
        setMessages(await backend.messages(id));
        setTyping(!!backend.typing?.has(id));
      }
      setSummaries(await backend.summaries());
    } catch { /* offline: keep what is shown, retried on the next change */ }
  }, [backend]);

  useEffect(() => {
    if (!backend) return;
    refresh();
    return backend.subscribe(refresh);
  }, [backend, refresh]);
  useEffect(() => { setMessages([]); setTyping(false); refresh(); }, [openId, refresh]);

  const value = useMemo<ChatCtx>(() => ({
    mode: backend?.kind ?? null,
    summaries,
    unread: summaries.reduce((n, s) => n + s.unread, 0),
    openId,
    open: setOpenId,
    close: () => setOpenId(null),
    messages,
    typing,
    send: async (text, attach) => {
      const id = openRef.current;
      if (!backend || !id) return false;
      try { await backend.send(id, text, attach); await refresh(); return true; }
      catch (e) { toastRef.current((e as Error).message || 'Message non envoyé, réessaie.', 'error'); return false; }
    },
    edit: async (messageId, text) => {
      if (!backend) return false;
      try { await backend.edit(messageId, text); await refresh(); return true; }
      catch (e) { toastRef.current((e as Error).message || 'Modification impossible, réessaie.', 'error'); return false; }
    },
    removeForAll: async (messageId) => {
      if (!backend) return false;
      try { await backend.remove(messageId); await refresh(); return true; }
      catch (e) { toastRef.current((e as Error).message || 'Suppression impossible, réessaie.', 'error'); return false; }
    },
  }), [backend, summaries, openId, messages, typing, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useChat() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useChat outside ChatProvider');
  return c;
}
