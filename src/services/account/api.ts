/**
 * Client for the VESTY account API (server/auth.ts).
 * The session token is kept on the device; the password never is.
 */
import type { AppState } from '../../domain/types';

export interface AccountUser { id: string; email: string }
export interface Session { token: string; user: AccountUser }

const BASE = ((import.meta.env.VITE_VESTI_API_URL as string | undefined) ?? '').replace(/\/$/, '');
const SESSION_KEY = 'vesti:session';

export class AccountError extends Error {
  constructor(public code: string, message: string, public status = 0) { super(message); }
}

const MESSAGES: Record<string, string> = {
  invalid_email: 'Adresse e-mail invalide.',
  weak_password: 'Le mot de passe doit faire au moins 8 caractères.',
  email_taken: 'Un compte existe déjà avec cette adresse. Connecte-toi plutôt.',
  bad_credentials: 'E-mail ou mot de passe incorrect.',
  locked: 'Trop d’essais. Réessaie dans 15 minutes.',
  unauthorized: 'Ta session a expiré, reconnecte-toi.',
  too_large: 'Ton dressing est trop lourd pour être sauvegardé en ligne.',
  network: 'Serveur VESTY injoignable. Vérifie ta connexion.',
};

async function call<T>(path: string, init: RequestInit & { token?: string; json?: unknown } = {}): Promise<T> {
  const { token, json, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...rest,
      headers: {
        ...(json !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(rest.headers ?? {}),
      },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new AccountError('network', MESSAGES.network);
  }
  const type = res.headers.get('content-type') ?? '';
  const data = type.includes('json') ? await res.json().catch(() => ({})) : await res.text();
  if (!res.ok) {
    const code = (data as { error?: string })?.error ?? `http_${res.status}`;
    throw new AccountError(code, MESSAGES[code] ?? `Erreur serveur (${res.status}).`, res.status);
  }
  return data as T;
}

/** True when the site is served with the account API (Netlify Function or Node server). */
export async function accountsAvailable(): Promise<boolean> {
  if (import.meta.env.MODE === 'artifact' || import.meta.env.MODE === 'test') return false;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(`${BASE}/health`, { signal: ctrl.signal });
    clearTimeout(t);
    return res.ok && (await res.json())?.auth === true;
  } catch {
    return false;
  }
}

export const api = {
  signup: (email: string, password: string) => call<Session>('/api/auth/signup', { method: 'POST', json: { email, password } }),
  login: (email: string, password: string) => call<Session>('/api/auth/login', { method: 'POST', json: { email, password } }),
  logout: (token: string) => call('/api/auth/logout', { method: 'POST', token }).catch(() => undefined),
  me: (token: string) => call<{ user: AccountUser }>('/api/auth/me', { token }),
  deleteAccount: (token: string) => call('/api/account', { method: 'DELETE', token }),
  getState: (token: string) => call<{ state: AppState | null; updatedAt: string | null }>('/api/account/state', { token }),
  putState: (token: string, state: AppState, updatedAt: string) => call('/api/account/state', { method: 'PUT', token, json: { state, updatedAt } }),
  getPhoto: (token: string, hash: string) => call<string>(`/api/account/photos/${hash}`, { token }),
  putPhoto: (token: string, hash: string, dataUrl: string) =>
    call(`/api/account/photos/${hash}`, { method: 'PUT', token, body: dataUrl, headers: { 'content-type': 'text/plain' } }),
};

export function loadSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null') as Session | null;
    return s?.token && s.user?.id ? s : null;
  } catch {
    return null;
  }
}
export function saveSession(s: Session | null) {
  try { s ? localStorage.setItem(SESSION_KEY, JSON.stringify(s)) : localStorage.removeItem(SESSION_KEY); } catch { /* storage unavailable */ }
}
