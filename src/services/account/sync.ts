/**
 * Keeps a signed-in account's wardrobe in sync with the server.
 * Photos travel separately (one request each, keyed by their SHA-256) so the state itself stays small
 * and a photo is uploaded only once. In the saved state a photo (garment photos and the profile photo)
 * is replaced by "vph:<sha256>".
 */
import type { AppState, Garment } from '../../domain/types';
import { api } from './api';

const REF = 'vph:';
const PHOTO_FIELDS = ['photo', 'photoOriginal'] as const;

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Account-side bookkeeping kept on the device next to the cached state. */
export interface SyncMeta { updatedAt: string | null; synced: boolean; uploaded: string[] }
const metaKey = (userId: string) => `vesti:v1:u:${userId}:meta`;
export function loadMeta(userId: string): SyncMeta {
  try {
    const m = JSON.parse(localStorage.getItem(metaKey(userId)) ?? 'null') as SyncMeta | null;
    if (m) return { updatedAt: m.updatedAt ?? null, synced: !!m.synced, uploaded: m.uploaded ?? [] };
  } catch { /* fall through */ }
  return { updatedAt: null, synced: true, uploaded: [] };
}
export function saveMeta(userId: string, m: SyncMeta) {
  try { localStorage.setItem(metaKey(userId), JSON.stringify(m)); } catch { /* storage unavailable */ }
}
export function clearMeta(userId: string) {
  try { localStorage.removeItem(metaKey(userId)); } catch { /* storage unavailable */ }
}

/** Replaces each photo by its reference; returns the photos to upload. */
export async function pack(state: AppState): Promise<{ state: AppState; photos: Map<string, string> }> {
  const photos = new Map<string, string>();
  const wardrobe = await Promise.all(state.wardrobe.map(async (g) => {
    const out: Garment = { ...g };
    for (const f of PHOTO_FIELDS) {
      const v = g[f];
      if (v?.startsWith('data:image/')) {
        const h = await sha256(v);
        photos.set(h, v);
        out[f] = REF + h;
      }
    }
    return out;
  }));
  let profile = state.profile;
  const av = profile.avatar;
  if (av?.startsWith('data:image/')) {
    const h = await sha256(av);
    photos.set(h, av);
    profile = { ...profile, avatar: REF + h };
  }
  return { state: { ...state, profile, wardrobe }, photos };
}

/** Puts the photos back, reusing those already on the device and downloading the rest. */
export async function unpack(token: string, state: AppState, onDevice: AppState | null): Promise<AppState> {
  const known = new Map<string, string>();
  if (onDevice) for (const [h, v] of (await pack(onDevice)).photos) known.set(h, v);
  const wardrobe = await Promise.all(state.wardrobe.map(async (g) => {
    const out: Garment = { ...g };
    for (const f of PHOTO_FIELDS) {
      const v = g[f];
      if (!v?.startsWith(REF)) continue;
      const h = v.slice(REF.length);
      let data = known.get(h);
      if (!data) data = await api.getPhoto(token, h).catch(() => undefined);
      if (data) known.set(h, data);
      out[f] = data; // a photo that cannot be fetched falls back to the illustration
    }
    return out;
  }));
  let profile = state.profile;
  const av = profile?.avatar;
  if (av?.startsWith(REF)) {
    const h = av.slice(REF.length);
    const data = known.get(h) ?? await api.getPhoto(token, h).catch(() => undefined);
    profile = { ...profile, avatar: data }; // unreachable photo: back to the initial letter
  }
  return { ...state, profile, wardrobe };
}

/** Uploads the missing photos, then the state. Returns the hashes now known to be on the server. */
export async function push(token: string, state: AppState, updatedAt: string, uploaded: string[]): Promise<string[]> {
  const packed = await pack(state);
  const done = new Set(uploaded);
  for (const [h, data] of packed.photos) {
    if (done.has(h)) continue;
    await api.putPhoto(token, h, data);
    done.add(h);
  }
  await api.putState(token, packed.state, updatedAt);
  return [...done].filter((h) => packed.photos.has(h));
}
