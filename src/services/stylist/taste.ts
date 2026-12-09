import type { Garment, Outfit, Taste } from '../../domain/types';
import { family } from './harmony';

export const emptyTaste = (): Taste => ({ item: {}, pair: {}, style: {}, color: {} });

export const outfitIds = (o: Outfit) =>
  [o.items.top, o.items.bottom, o.items.shoes, o.items.outerwear, ...o.items.accessories].filter(Boolean) as string[];

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/**
 * Update the preference model. `weight` is +1 for a like, -1 for a dislike,
 * +0.6 for a save, +0.4 for "worn today". Scores are clamped to keep learning gradual.
 */
export function learn(taste: Taste, outfit: Outfit, wardrobe: Garment[], weight: number): Taste {
  const t: Taste = { item: { ...taste.item }, pair: { ...taste.pair }, style: { ...taste.style }, color: { ...taste.color } };
  const ids = outfitIds(outfit);
  const items = ids.map((id) => wardrobe.find((g) => g.id === id)).filter(Boolean) as Garment[];
  const clamp = (v: number) => Math.max(-3, Math.min(3, v));
  for (const g of items) {
    t.item[g.id] = clamp((t.item[g.id] ?? 0) + weight * 0.5);
    t.color[family(g)] = clamp((t.color[family(g)] ?? 0) + weight * 0.15);
    for (const s of g.styles) t.style[s] = clamp((t.style[s] ?? 0) + weight * 0.1);
  }
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const k = pairKey(ids[i], ids[j]);
      t.pair[k] = clamp((t.pair[k] ?? 0) + weight * 0.6);
    }
  return t;
}

/** Short French summary of what was learned, sent to Claude as context. */
export function describeTaste(taste: Taste, wardrobe: Garment[]): string {
  const top = (rec: Record<string, number>, n: number, sign: 1 | -1) =>
    Object.entries(rec).filter(([, v]) => v * sign > 0.2).sort((a, b) => (b[1] - a[1]) * sign).slice(0, n).map(([k]) => k);
  const name = (id: string) => wardrobe.find((g) => g.id === id)?.name;
  const liked = top(taste.item, 5, 1).map(name).filter(Boolean);
  const disliked = top(taste.item, 5, -1).map(name).filter(Boolean);
  const pairs = top(taste.pair, 4, 1).map((k) => k.split('|').map(name).join(' + '));
  const parts: string[] = [];
  if (liked.length) parts.push(`Pièces appréciées : ${liked.join(', ')}.`);
  if (disliked.length) parts.push(`Pièces moins appréciées : ${disliked.join(', ')}.`);
  if (pairs.length) parts.push(`Associations aimées : ${pairs.join(' ; ')}.`);
  return parts.join(' ') || 'Pas encore de retours.';
}
