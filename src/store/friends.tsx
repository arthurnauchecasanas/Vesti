/**
 * Friends: my code, my friends with their series and outfit of the day, requests.
 * Also publishes my own series and outfit of the day (unless private) whenever they change.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useVesti } from './store';
import { friendsBackend, SEND_MESSAGE, type FriendsBackend, type FriendsData, type SendResult } from '../services/friends';
import { codeFromLocation, INVITE_HASH } from '../services/friends/code';
import { buildShare } from '../services/friends/share';
import { DemoFriends } from '../services/friends/demo';
import { hasProfanity } from '../lib/profanity';

interface FriendsCtx {
  mode: FriendsBackend['kind'] | null;
  code: string | null;
  data: FriendsData;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  send: (code: string) => Promise<SendResult | null>;
  respond: (id: string, accept: boolean) => Promise<void>;
  cancel: (id: string) => Promise<void>;
  remove: (friendId: string) => Promise<void>;
  block: (personId: string) => Promise<void>;
  unblock: (personId: string) => Promise<void>;
  /** Gives a friend a name of my own (seen only by me). Empty restores theirs. False when refused (swear word). */
  rename: (friendId: string, nickname: string) => boolean;
  /** Friends screen: open (optionally with a code to add, from an invitation link or a scan). */
  sheet: SheetState;
  openSheet: (opts?: { code?: string | null; friendId?: string | null }) => void;
  closeSheet: () => void;
  resetDemo?: () => void;
}

interface SheetState { open: boolean; code: string | null; friendId: string | null }
export const MAX_NICKNAME = 30;
const NICKNAME_PROFANITY = 'Pas de gros mots pour renommer un ami, même déguisés.';
const EMPTY: FriendsData = { friends: [], incoming: [], outgoing: [] };
const Ctx = createContext<FriendsCtx | null>(null);

export function FriendsProvider({ children }: { children: ReactNode }) {
  const { state, dispatch, toast } = useVesti();
  const [backend, setBackend] = useState<FriendsBackend | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [raw, setData] = useState<FriendsData>(EMPTY);
  // Nicknames I gave my friends replace their name everywhere in the app.
  const nicknames = state.profile.friendNicknames;
  const data = useMemo<FriendsData>(() => !nicknames ? raw : {
    ...raw,
    friends: raw.friends.map((fr) => { const n = nicknames[fr.id]?.trim(); return n ? { ...fr, name: n, realName: fr.name } : fr; }),
  }, [raw, nicknames]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetState>(() => {
    const c = codeFromLocation();
    return { open: !!c, code: c, friendId: null };
  });
  // An invitation link opened while the app is already running.
  useEffect(() => {
    const on = () => { const c = codeFromLocation(); if (c) setSheet({ open: true, code: c, friendId: null }); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  // The name shown to friends; a swear word is never sent (the server would refuse it anyway).
  const name = hasProfanity(state.profile.name) ? '' : state.profile.name.trim();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const nicknamesRef = useRef(nicknames);
  nicknamesRef.current = nicknames;

  const refresh = useCallback(async () => {
    if (!backend) return;
    try { setData(await backend.list()); setError(null); } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, [backend]);

  useEffect(() => { friendsBackend().then(setBackend); }, []);
  useEffect(() => {
    if (!backend) return;
    if (backend instanceof DemoFriends) backend.notice = (t) => toastRef.current(t);
    refresh();
    return backend.subscribe(refresh);
  }, [backend, refresh]);
  useEffect(() => {
    if (!backend) return;
    backend.myCode(name).then(setCode).catch((e) => setError((e as Error).message));
  }, [backend, name]);

  // Publish my series and outfit of the day for my friends (debounced, only when it changed).
  const p = state.profile;
  const lastShare = useRef('');
  useEffect(() => {
    if (!backend || backend.kind !== 'online') return;
    const t = setTimeout(async () => {
      const share = await buildShare(state);
      const key = JSON.stringify(share);
      if (key === lastShare.current) return;
      try { await backend.publish(share); lastShare.current = key; } catch { /* retried on the next change */ }
    }, 2000);
    return () => clearTimeout(t);
  }, [backend, state.streak, state.outfits, state.todayOutfitId, state.todayDate, p.outfitVisibility, p.shareStreak, state]);

  const run = useCallback(async <T,>(fn: (b: FriendsBackend) => Promise<T>): Promise<T | null> => {
    if (!backend) return null;
    try { const r = await fn(backend); await refresh(); return r; }
    catch (e) { toastRef.current((e as Error).message, 'error'); return null; }
  }, [backend, refresh]);

  const value = useMemo<FriendsCtx>(() => ({
    mode: backend?.kind ?? null, code, data, loading, error, refresh, sheet,
    send: async (c) => {
      const r = await run((b) => b.send(c));
      if (r) toastRef.current(SEND_MESSAGE[r], r === 'sent' || r === 'accepted' ? 'info' : 'error');
      return r;
    },
    respond: async (id, accept) => { await run((b) => b.respond(id, accept)); },
    cancel: async (id) => { await run((b) => b.cancel(id)); },
    remove: async (id) => { await run((b) => b.remove(id)); },
    block: async (id) => { await run((b) => b.block(id)); toastRef.current('Bloqué. Vous ne pouvez plus vous écrire ni vous ajouter.'); },
    unblock: async (id) => { await run((b) => b.unblock(id)); toastRef.current('Débloqué'); },
    rename: (id, nickname) => {
      const n = nickname.trim().slice(0, MAX_NICKNAME);
      if (hasProfanity(n)) { toastRef.current(NICKNAME_PROFANITY, 'error'); return false; }
      const next = { ...nicknamesRef.current };
      if (n) next[id] = n; else delete next[id];
      dispatch({ type: 'profile', profile: { friendNicknames: next } });
      return true;
    },
    openSheet: (o = {}) => setSheet({ open: true, code: o.code ?? null, friendId: o.friendId ?? null }),
    closeSheet: () => {
      setSheet({ open: false, code: null, friendId: null });
      if (location.hash.startsWith(`#${INVITE_HASH}=`)) try { history.replaceState(null, '', location.pathname + location.search); } catch { /* sandboxed */ }
    },
    resetDemo: backend instanceof DemoFriends ? () => backend.reset() : undefined,
  }), [backend, code, data, loading, error, refresh, sheet, run, dispatch]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFriends() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useFriends outside FriendsProvider');
  return c;
}
