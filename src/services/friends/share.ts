/** Builds what I show my friends (series + today's outfit) and reads what they show me. */
import type { AppState, Garment, Outfit, OutfitItems, Slot } from '../../domain/types';
import { addDays, reconcile } from '../streak/streak';
import { streakOf } from '../../store/store';
import { todayKey } from '../../lib/util';
import { hasProfanity } from '../../lib/profanity';
import { subtypeLabel } from '../../domain/catalog';

/** Names shown to others never carry a swear word: the piece type replaces it. */
const clean = (name: string, fallback: string) => (hasProfanity(name) ? fallback : name);
import type { FriendShare, SharedGarment, SharedOutfit, SharedPiece, SharedStreak } from './types';

const THUMB = 160;

const thumbs = new Map<string, Promise<string | undefined>>();

/** Shrinks a photo to a small thumbnail so a shared outfit or wardrobe stays light (cached per photo). */
function thumbnail(dataUrl: string): Promise<string | undefined> {
  const key = `${dataUrl.length}:${dataUrl.slice(-64)}`;
  let t = thumbs.get(key);
  if (!t) { t = makeThumbnail(dataUrl); thumbs.set(key, t); }
  return t;
}

async function makeThumbnail(dataUrl: string): Promise<string | undefined> {
  try {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const scale = Math.min(1, THUMB / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = c.getContext('2d');
    if (!ctx) return undefined;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.7);
  } catch {
    return undefined;
  }
}

/** Today's outfit: the one worn today, else the look of the day. */
export function todaysOutfit(state: AppState) {
  const today = todayKey();
  return state.outfits.find((o) => o.wornAt && todayKey(new Date(o.wornAt)) === today)
    ?? (state.todayDate === today ? state.outfits.find((o) => o.id === state.todayOutfitId) : undefined);
}

export function sharedStreak(state: AppState): SharedStreak {
  const today = todayKey();
  const s = reconcile(streakOf(state), today);
  const week = new Set(Array.from({ length: 7 }, (_, i) => addDays(today, -i)));
  const kept = [...s.days, ...s.frozenDays].sort();
  return { current: s.current, best: s.best, patch: s.patch, days: s.days.filter((d) => week.has(d)), lastDay: kept.at(-1) ?? null };
}

/** Series as it stands today: a series not extended since before yesterday is over. */
export function liveCurrent(s: SharedStreak): number {
  return s.lastDay && s.lastDay >= addDays(todayKey(), -1) ? s.current : 0;
}

/** An outfit in the light format sent to friends (names, colours, small thumbnails). */
export async function sharedOutfitOf(state: AppState, o: Outfit): Promise<SharedOutfit | null> {
  const get = (id?: string) => (id ? state.wardrobe.find((g) => g.id === id) : undefined);
  const slots: [Slot, Garment | undefined][] = [
    ['outerwear', get(o.items.outerwear)], ['top', get(o.items.top)], ['bottom', get(o.items.bottom)], ['shoes', get(o.items.shoes)],
    ...o.items.accessories.slice(0, 3).map((id) => ['accessory', get(id)] as [Slot, Garment | undefined]),
  ];
  const pieces: SharedPiece[] = [];
  for (const [slot, g] of slots) {
    if (!g) continue;
    pieces.push({ slot, name: clean(g.name, subtypeLabel(g.subtype)), subtype: g.subtype, color: g.color, colorHex: g.colorHex, ...(g.photo ? { photo: await thumbnail(g.photo) } : {}) });
  }
  return pieces.length ? { date: todayKey(), title: o.name ? clean(o.name, '') : '', pieces } : null;
}

export async function buildShare(state: AppState): Promise<FriendShare> {
  const p = state.profile;
  const streak = p.shareStreak === false ? null : sharedStreak(state);
  const outfitPrivate = (p.outfitVisibility ?? 'private') === 'private';
  const o = outfitPrivate ? undefined : todaysOutfit(state);
  const outfit = o ? await sharedOutfitOf(state, o) : null;
  // 'public' belonged to the people search, which is gone: such a wardrobe is shown to friends only.
  const wardrobeVisibility = (p.wardrobeVisibility ?? 'private') === 'private' ? 'private' : 'friends';
  const wardrobe = wardrobeVisibility === 'private' ? null : await sharedWardrobe(state);
  return { streak, outfit, outfitPrivate, wardrobe, wardrobeVisibility };
}

/** At most this many pieces are shared (favourites and most worn first), to keep it light. */
export const MAX_SHARED_PIECES = 80;

/** My wardrobe in the light format shown to friends (or to everyone): no wear counts, notes or laundry state. */
export async function sharedWardrobe(state: AppState): Promise<SharedGarment[]> {
  const pieces = [...state.wardrobe]
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || b.wearCount - a.wearCount)
    .slice(0, MAX_SHARED_PIECES);
  const out: SharedGarment[] = [];
  for (const g of pieces) {
    out.push({
      id: g.id, name: clean(g.name, subtypeLabel(g.subtype)), category: g.category, subtype: g.subtype, color: g.color, colorHex: g.colorHex,
      ...(g.material ? { material: g.material } : {}), ...(g.brand && !hasProfanity(g.brand) ? { brand: g.brand } : {}), ...(g.favorite ? { favorite: true } : {}),
      ...(g.photo ? { photo: await thumbnail(g.photo) } : {}),
    });
  }
  return out;
}

/** One piece of my wardrobe to send in a conversation: drawn from its type and colour, never with its photo. */
export function chatGarmentOf(g: Garment): SharedGarment {
  return {
    id: g.id, name: clean(g.name, subtypeLabel(g.subtype)), category: g.category, subtype: g.subtype, color: g.color, colorHex: g.colorHex,
    ...(g.material ? { material: g.material } : {}), ...(g.brand && !hasProfanity(g.brand) ? { brand: g.brand } : {}),
  };
}

/** A shared piece as a pseudo-garment, so GarmentVisual can draw it. */
export function garmentOf(p: SharedGarment): Garment {
  return { id: p.id, name: p.name, category: p.category, subtype: p.subtype, color: p.color, colorHex: p.colorHex, material: p.material, brand: p.brand,
    photo: p.photo, favorite: p.favorite, styles: [], warmth: 2, formality: 3, wearCount: 0, createdAt: '' };
}

/** A shared outfit as pseudo-garments + items, so OutfitBoard can draw it. */
export function boardOf(outfit: SharedOutfit): { items: OutfitItems; garments: Garment[] } {
  const garments: Garment[] = outfit.pieces.map((p, i) => ({
    id: `shared-${i}`, name: p.name, category: p.slot === 'accessory' ? 'accessory' : p.slot, subtype: p.subtype, color: p.color, colorHex: p.colorHex,
    photo: p.photo, styles: [], warmth: 2, formality: 3, wearCount: 0, createdAt: '',
  }));
  const id = (slot: Slot) => garments.find((g, i) => outfit.pieces[i].slot === slot)?.id;
  return {
    garments,
    items: { top: id('top') ?? '', bottom: id('bottom') ?? '', shoes: id('shoes') ?? '', outerwear: id('outerwear'),
      accessories: garments.filter((_, i) => outfit.pieces[i].slot === 'accessory').map((g) => g.id) },
  };
}

/** Is this shared outfit from today (or yesterday, for friends in another time zone)? */
export const isFresh = (o: SharedOutfit | null | undefined) => !!o && o.date >= addDays(todayKey(), -1);
