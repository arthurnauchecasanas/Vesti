/**
 * Persistence boundary. V1 stores everything on the device (localStorage).
 * Swap LocalRepository for a remote one (Supabase, Firebase…) to sync accounts
 * and keep photos in object storage — the rest of the app does not change.
 */
import type { AppState } from '../../domain/types';

export interface Repository {
  load(): AppState | null;
  save(state: AppState): { ok: true } | { ok: false; reason: 'quota' | 'unavailable' };
  clear(): void;
}

/** Guest data (no account) lives here; each account gets its own key, see accountKey(). */
export const GUEST_KEY = 'vesti:v1';
export const accountKey = (userId: string) => `vesti:v1:u:${userId}`;

export class LocalRepository implements Repository {
  constructor(private key: string = GUEST_KEY) {}
  load(): AppState | null {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return null;
      const s = JSON.parse(raw) as AppState;
      return s?.version === 1 ? s : null;
    } catch {
      return null;
    }
  }
  save(state: AppState) {
    try {
      localStorage.setItem(this.key, JSON.stringify(state));
      return { ok: true as const };
    } catch (e) {
      const quota = (e as DOMException)?.name === 'QuotaExceededError';
      return { ok: false as const, reason: quota ? ('quota' as const) : ('unavailable' as const) };
    }
  }
  clear() {
    try { localStorage.removeItem(this.key); } catch { /* storage unavailable */ }
  }
}
