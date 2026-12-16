/**
 * Accounts on Supabase: Auth (e-mail + password), the wardrobe in Postgres (save_account / load_account),
 * the photos in the private "photos" bucket, one folder per user. See supabase/migrations.
 */
import type { AppState } from '../../domain/types';
import { AUTH_STORAGE_KEY, supabase } from '../supabase';

export interface AccountUser { id: string; email: string }
export interface Session { user: AccountUser }

const ACCOUNT_KEY = 'vesty:account';
const LEGACY_SESSION_KEY = 'vesti:session';
const BUCKET = 'photos';

export class AccountError extends Error {
  constructor(public code: string, message: string, public status = 0) { super(message); }
}

const MESSAGES: Record<string, string> = {
  email_address_invalid: 'Adresse e-mail invalide.',
  validation_failed: 'Adresse e-mail invalide.',
  weak_password: 'Mot de passe trop faible : 8 caractères au moins, et évite les mots de passe courants.',
  email_taken: 'Un compte existe déjà avec cette adresse. Connecte-toi plutôt.',
  user_already_exists: 'Un compte existe déjà avec cette adresse. Connecte-toi plutôt.',
  email_exists: 'Un compte existe déjà avec cette adresse. Connecte-toi plutôt.',
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  email_not_confirmed: 'Confirme d’abord ton adresse avec le lien reçu par e-mail.',
  over_request_rate_limit: 'Trop d’essais. Réessaie dans quelques minutes.',
  over_email_send_rate_limit: 'Trop d’e-mails envoyés. Réessaie dans quelques minutes.',
  email_address_not_authorized: 'L’envoi d’e-mails n’est pas encore configuré pour cette adresse.',
  signup_disabled: 'La création de compte est désactivée pour le moment.',
  same_password: 'Choisis un mot de passe différent de l’ancien.',
  otp_expired: 'Ce lien a expiré ou a déjà servi. Demandes-en un nouveau.',
  unauthorized: 'Ta session a expiré, reconnecte-toi.',
  too_large: 'Ton dressing est trop lourd pour être sauvegardé en ligne.',
  network: 'Serveur VESTY injoignable. Vérifie ta connexion.',
};

export const accountMessage = (code: string) => MESSAGES[code] ?? 'Une erreur est survenue, réessaie.';

/** Turns any Supabase error (auth, database, storage) into an AccountError. */
function toError(e: unknown): AccountError {
  const x = e as { code?: string; status?: number; statusCode?: string | number; name?: string; message?: string };
  const status = Number(x.status ?? x.statusCode) || 0;
  let code = x.code || `http_${status}`;
  if (x.name === 'AuthRetryableFetchError' || /failed to fetch|networkerror|load failed/i.test(x.message ?? '')) code = 'network';
  else if (x.name === 'AuthSessionMissingError' || code === 'PGRST301' || code === 'PGRST303' || x.message === 'unauthorized') code = 'unauthorized';
  else if (x.message === 'too_large') code = 'too_large';
  return new AccountError(code, MESSAGES[code] ?? 'Une erreur est survenue, réessaie.', code === 'unauthorized' ? 401 : status);
}

function db() {
  if (!supabase) throw new AccountError('unavailable', 'Les comptes ne sont pas disponibles sur cette version.');
  return supabase;
}

/** True when this build knows its Supabase project. */
export const accountsAvailable = () => !!supabase;

/** Where the links in the e-mails bring the user back. Must be allowed in Supabase (Authentication > URL Configuration). */
const returnUrl = () => location.origin + location.pathname;

export const toUser = (u: { id: string; email?: string }): AccountUser => ({ id: u.id, email: u.email ?? '' });

function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(',', 2);
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: head.slice(5, head.indexOf(';')) });
}

const blobToDataUrl = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result as string);
  r.onerror = () => rej(r.error);
  r.readAsDataURL(b);
});

export const api = {
  /** Returns null when the address must first be confirmed by e-mail. */
  async signup(email: string, password: string): Promise<AccountUser | null> {
    const { data, error } = await db().auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: returnUrl() } });
    if (error) throw toError(error);
    // With e-mail confirmation on, Supabase answers this instead of revealing an error.
    if (data.user && data.user.identities?.length === 0) throw new AccountError('email_taken', MESSAGES.email_taken);
    return data.session ? toUser(data.session.user) : null;
  },
  async login(email: string, password: string): Promise<AccountUser> {
    const { data, error } = await db().auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw toError(error);
    return toUser(data.user);
  },
  /** Signs out on this device only; works offline too. */
  async logout() {
    await db().auth.signOut({ scope: 'local' }).catch(() => undefined);
  },
  async requestPasswordReset(email: string) {
    const { error } = await db().auth.resetPasswordForEmail(email.trim(), { redirectTo: returnUrl() });
    if (error) throw toError(error);
  },
  async setPassword(password: string) {
    const { error } = await db().auth.updateUser({ password });
    if (error) throw toError(error);
  },
  async deleteAccount() {
    const { error } = await db().functions.invoke('delete-account', { method: 'POST', body: {} });
    if (error) throw toError(error);
  },
  async getState(): Promise<{ state: AppState | null; updatedAt: string | null }> {
    const { data, error } = await db().rpc('load_account');
    if (error) throw toError(error);
    return data as { state: AppState | null; updatedAt: string | null };
  },
  async putState(state: AppState, updatedAt: string) {
    const { error } = await db().rpc('save_account', { p_state: state, p_updated_at: updatedAt });
    if (error) throw toError(error);
  },
  async getPhoto(userId: string, hash: string): Promise<string> {
    const { data, error } = await db().storage.from(BUCKET).download(`${userId}/${hash}`);
    if (error) throw toError(error);
    return blobToDataUrl(data);
  },
  async putPhoto(userId: string, hash: string, dataUrl: string) {
    const blob = dataUrlToBlob(dataUrl);
    const { error } = await db().storage.from(BUCKET).upload(`${userId}/${hash}`, blob, { contentType: blob.type, cacheControl: '31536000' });
    // Same name = same content (the name is the hash of the photo): already there is fine.
    if (error && !/exists|duplicate/i.test(error.message)) throw toError(error);
  },
};

/** Last account used on this device: lets the app open straight on it, even offline. */
export function loadSession(): Session | null {
  if (!supabase) return null;
  try {
    const u = JSON.parse(localStorage.getItem(ACCOUNT_KEY) ?? 'null') as AccountUser | null;
    return u?.id ? { user: u } : null;
  } catch {
    return null;
  }
}
export function saveSession(s: Session | null) {
  try { s ? localStorage.setItem(ACCOUNT_KEY, JSON.stringify(s.user)) : localStorage.removeItem(ACCOUNT_KEY); } catch { /* storage unavailable */ }
}
/** False when Supabase has dropped its tokens for good (as opposed to being offline). */
export function hasStoredTokens(): boolean {
  try { return !!localStorage.getItem(AUTH_STORAGE_KEY); } catch { return false; }
}

/** Account from before Supabase whose wardrobe is still cached on this device. */
export function legacyAccount(): AccountUser | null {
  try { return (JSON.parse(localStorage.getItem(LEGACY_SESSION_KEY) ?? 'null') as { user?: AccountUser } | null)?.user ?? null; } catch { return null; }
}
