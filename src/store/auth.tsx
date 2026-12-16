/**
 * Account state: guest (data on this device only) or signed in (data saved to the account).
 * Guest data under "vesti:v1" is never deleted: creating an account copies it into the account,
 * logging out brings it back.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccountError, accountsAvailable, api, loadSession, saveSession, type Session } from '../services/account/api';
import { clearMeta, loadMeta, saveMeta, unpack } from '../services/account/sync';
import { LocalRepository, accountKey } from '../services/storage/repository';

interface AuthCtx {
  /** null while checking whether the site has the account API. */
  available: boolean | null;
  session: Session | null;
  signup: (email: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  /** Called when the server says the session is no longer valid. */
  expire: () => void;
}

const AuthContext = createContext<AuthCtx | null>(null);

const guestState = () => new LocalRepository().load();

function forgetAccountOnDevice(userId: string) {
  new LocalRepository(accountKey(userId)).clear();
  clearMeta(userId);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [session, setSession] = useState<Session | null>(loadSession);

  const apply = useCallback((s: Session | null) => { saveSession(s); setSession(s); }, []);

  useEffect(() => {
    let alive = true;
    accountsAvailable().then((ok) => { if (alive) setAvailable(ok); });
    // Revalidate a stored session; offline, keep it (the app works from the device cache).
    const s = loadSession();
    if (s) api.me(s.token).catch((e) => { if (alive && e instanceof AccountError && e.status === 401) apply(null); });
    return () => { alive = false; };
  }, [apply]);

  /** Fills the account's cache on this device before switching to it. */
  const enter = useCallback(async (s: Session, isNew: boolean) => {
    const repo = new LocalRepository(accountKey(s.user.id));
    const guest = guestState();
    const remote = isNew ? { state: null, updatedAt: null } : await api.getState(s.token);
    const cached = repo.load();
    const meta = loadMeta(s.user.id);
    if (cached && !meta.synced && (!remote.updatedAt || (meta.updatedAt ?? '') > remote.updatedAt)) {
      // Changes made on this device before the session expired are newer: keep them, they will be sent.
    } else if (remote.state) {
      repo.save(await unpack(s.token, remote.state, cached ?? guest));
      saveMeta(s.user.id, { updatedAt: remote.updatedAt, synced: true, uploaded: [] });
    } else if (guest) {
      // Brand-new account (or one never saved): start from what is already on this device.
      repo.save(guest);
      saveMeta(s.user.id, { updatedAt: new Date().toISOString(), synced: false, uploaded: [] });
    }
    apply(s);
  }, [apply]);

  const signup = useCallback(async (email: string, password: string) => enter(await api.signup(email, password), true), [enter]);
  const login = useCallback(async (email: string, password: string) => enter(await api.login(email, password), false), [enter]);

  const logout = useCallback(async () => {
    if (!session) return;
    await api.logout(session.token);
    forgetAccountOnDevice(session.user.id);
    apply(null);
  }, [session, apply]);

  const deleteAccount = useCallback(async () => {
    if (!session) return;
    await api.deleteAccount(session.token);
    forgetAccountOnDevice(session.user.id);
    apply(null);
  }, [session, apply]);

  const expire = useCallback(() => apply(null), [apply]);

  const value = useMemo<AuthCtx>(() => ({ available, session, signup, login, logout, deleteAccount, expire }),
    [available, session, signup, login, logout, deleteAccount, expire]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const c = useContext(AuthContext);
  if (!c) throw new Error('useAuth outside provider');
  return c;
}
