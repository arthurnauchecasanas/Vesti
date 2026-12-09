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

const KEY = 'vesti:v1';

export class LocalRepository implements Repository {
  load(): AppState | null {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const s = JSON.parse(raw) as AppState;
      return s?.version === 1 ? s : null;
    } catch {
      return null;
    }
  }
  save(state: AppState) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return { ok: true as const };
    } catch (e) {
      const quota = (e as DOMException)?.name === 'QuotaExceededError';
      return { ok: false as const, reason: quota ? ('quota' as const) : ('unavailable' as const) };
    }
  }
  clear() {
    try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
  }
}
