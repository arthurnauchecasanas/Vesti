/**
 * Account state: guest (data on this device only) or signed in (data saved to the account, on Supabase).
 * Guest data under "vesti:v1" is never deleted: creating an account copies it into the account,
 * logging out brings it back.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccountError, accountMessage, accountsAvailable, api, hasStoredTokens, legacyAccount, loadSession, saveSession, toUser,
  type AccountUser, type Session,
} from '../services/account/api';
import { clearMeta, loadMeta, saveMeta, unpack } from '../services/account/sync';
import { LocalRepository, accountKey } from '../services/storage/repository';
import { linkError, supabase } from '../services/supabase';

interface AuthCtx {
  /** False when the build has no Supabase project: guest mode only. */
  available: boolean;
  session: Session | null;
  /** 'confirm': the account exists but the address must be confirmed by e-mail first. */
  signup: (email: string, password: string) => Promise<'done' | 'confirm'>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  /** True after opening a "forgot password" link, until a new password is chosen. */
  recovering: boolean;
  setPassword: (password: string) => Promise<void>;
  endRecovery: () => void;
  /** Problem with an e-mail link, to show once. */
  notice: string | null;
  clearNotice: () => void;
  /** Called when the server says the session is no longer valid. */
  expire: () => void;
}

const AuthContext = createContext<AuthCtx | null>(null);

function forgetAccountOnDevice(userId: string) {
  new LocalRepository(accountKey(userId)).clear();
  clearMeta(userId);
}

/** What a new account starts from: the wardrobe of the same person's pre-Supabase account, else the guest's. */
function localStart(email: string) {
  const old = legacyAccount();
  const cached = old && old.email.toLowerCase() === email.toLowerCase() ? new LocalRepository(accountKey(old.id)).load() : null;
  return cached ?? new LocalRepository().load();
}

/** Fills the account's cache on this device before switching to it. */
async function prepare(user: AccountUser) {
  const repo = new LocalRepository(accountKey(user.id));
  const start = localStart(user.email);
  const remote = await api.getState();
  const cached = repo.load();
  const meta = loadMeta(user.id);
  if (cached && !meta.synced && (!remote.updatedAt || (meta.updatedAt ?? '') > remote.updatedAt)) {
    // Changes made on this device before the session expired are newer: keep them, they will be sent.
  } else if (remote.state) {
    repo.save(await unpack(user.id, remote.state, cached ?? start));
    saveMeta(user.id, { updatedAt: remote.updatedAt, synced: true, uploaded: [] });
  } else if (start) {
    // Brand-new account (or one never saved): start from what is already on this device.
    repo.save(start);
    saveMeta(user.id, { updatedAt: new Date().toISOString(), synced: false, uploaded: [] });
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession);
  const [recovering, setRecovering] = useState(false);
  const [notice, setNotice] = useState<string | null>(linkError && accountMessage(linkError));
  const current = useRef(session?.user.id);
  const entering = useRef<{ id: string; job: Promise<void> } | null>(null);

  const apply = useCallback((s: Session | null) => { current.current = s?.user.id; saveSession(s); setSession(s); }, []);

  /** Switches to an account. The form and the Supabase event both call it: the work is done once. */
  const enter = useCallback((user: AccountUser): Promise<void> => {
    if (current.current === user.id) return Promise.resolve();
    if (entering.current?.id === user.id) return entering.current.job;
    const job = prepare(user).then(() => apply({ user })).finally(() => { entering.current = null; });
    entering.current = { id: user.id, job };
    return job;
  }, [apply]);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      // Supabase calls must not be awaited inside this callback (it holds the auth lock), hence the timeout.
      setTimeout(() => {
        if (event === 'PASSWORD_RECOVERY') setRecovering(true);
        if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !s && !hasStoredTokens())) { if (current.current) apply(null); return; }
        // Covers the links in the e-mails (confirmation, password): the user comes back already signed in.
        if (s) enter(toUser(s.user)).catch((e) => setNotice(e instanceof AccountError ? e.message : accountMessage('')));
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [apply, enter]);

  /** Signed in at Supabase but the wardrobe could not be read: undo, so the user can simply try again. */
  const enterOrUndo = useCallback(async (user: AccountUser) => {
    try { await enter(user); } catch (e) { await api.logout(); throw e; }
  }, [enter]);

  const signup = useCallback(async (email: string, password: string) => {
    const user = await api.signup(email, password);
    if (!user) return 'confirm' as const;
    await enterOrUndo(user);
    return 'done' as const;
  }, [enterOrUndo]);
  const login = useCallback(async (email: string, password: string) => enterOrUndo(await api.login(email, password)), [enterOrUndo]);

  const leave = useCallback(async (userId: string) => {
    await api.logout();
    forgetAccountOnDevice(userId);
    apply(null);
  }, [apply]);
  const logout = useCallback(async () => { if (session) await leave(session.user.id); }, [session, leave]);
  const deleteAccount = useCallback(async () => {
    if (!session) return;
    await api.deleteAccount();
    await leave(session.user.id);
  }, [session, leave]);

  const setPassword = useCallback(async (password: string) => { await api.setPassword(password); setRecovering(false); }, []);
  const endRecovery = useCallback(() => setRecovering(false), []);
  const clearNotice = useCallback(() => setNotice(null), []);
  const expire = useCallback(() => apply(null), [apply]);

  const value = useMemo<AuthCtx>(() => ({
    available: accountsAvailable(), session, signup, login, logout, deleteAccount, requestPasswordReset: api.requestPasswordReset,
    recovering, setPassword, endRecovery, notice, clearNotice, expire,
  }), [session, signup, login, logout, deleteAccount, recovering, setPassword, endRecovery, notice, clearNotice, expire]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const c = useContext(AuthContext);
  if (!c) throw new Error('useAuth outside provider');
  return c;
}
