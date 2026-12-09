/** Defensive parsing: whatever the model says, only real wardrobe ids survive. */
import { COLORS, STYLES, SUBTYPES, subtypeCategory } from '../../domain/catalog';
import type { Category, Garment, OutfitItems, StyleTag, Subtype } from '../../domain/types';
import { AIError, type OutfitProposal, type RecognizedGarment } from './types';

const clampInt = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
};

function parseOutline(v: unknown): [number, number][] | undefined {
  if (!Array.isArray(v)) return undefined;
  const pts = v
    .filter((p): p is unknown[] => Array.isArray(p) && p.length >= 2)
    .map((p) => [Math.max(0, Math.min(1, Number(p[0]))), Math.max(0, Math.min(1, Number(p[1])))] as [number, number])
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
    .slice(0, 120);
  return pts.length >= 6 ? pts : undefined;
}

function parseBox(v: unknown) {
  if (!v || typeof v !== 'object') return undefined;
  const b = v as Record<string, unknown>;
  const n = (k: string) => Math.max(0, Math.min(1, Number(b[k])));
  const box = { x: n('x'), y: n('y'), w: n('w'), h: n('h') };
  if ([box.x, box.y, box.w, box.h].some((x) => !Number.isFinite(x)) || box.w < 0.05 || box.h < 0.05) return undefined;
  return { ...box, w: Math.min(box.w, 1 - box.x), h: Math.min(box.h, 1 - box.y) };
}

export function parseRecognition(raw: unknown): RecognizedGarment {
  if (!raw || typeof raw !== 'object') throw new AIError('invalid_output', 'Réponse de reconnaissance illisible.');
  const r = raw as Record<string, unknown>;
  const subtype = (SUBTYPES.find((s) => s.id === r.subtype)?.id ?? 'tshirt') as Subtype;
  const category = subtypeCategory(subtype) as Category;
  const color = COLORS.find((c) => c.name.toLowerCase() === String(r.color ?? '').toLowerCase())?.name ?? 'Beige';
  const styles = (Array.isArray(r.styles) ? r.styles : []).filter((s): s is StyleTag => STYLES.some((x) => x.id === s)).slice(0, 3);
  return {
    name: String(r.name ?? '').slice(0, 60) || 'Nouvelle pièce',
    category,
    subtype,
    color,
    material: r.material ? String(r.material).slice(0, 40) : undefined,
    styles: styles.length ? styles : ['casual'],
    warmth: clampInt(r.warmth, 1, 3, 2) as 1 | 2 | 3,
    formality: clampInt(r.formality, 1, 5, 3) as 1 | 2 | 3 | 4 | 5,
    confidence: Math.max(0, Math.min(1, Number(r.confidence) || 0)),
    rotation: ([0, 90, 180, 270].includes(Number(r.rotation)) ? Number(r.rotation) : 0) as 0 | 90 | 180 | 270,
    bbox: parseBox(r.bbox),
    outline: parseOutline(r.outline),
  };
}

/** Keep only proposals whose every id exists in the wardrobe with the right category. */
export function validateOutfits(raw: unknown, wardrobe: Garment[]): OutfitProposal[] {
  const list = (raw as { outfits?: unknown })?.outfits;
  if (!Array.isArray(list)) throw new AIError('invalid_output', 'Réponse de génération illisible.');
  const byId = new Map(wardrobe.map((g) => [g.id, g]));
  const is = (id: unknown, c: Category) => typeof id === 'string' && byId.get(id)?.category === c;
  const out: OutfitProposal[] = [];
  for (const o of list as Record<string, unknown>[]) {
    if (!is(o.top, 'top') || !is(o.bottom, 'bottom') || !is(o.shoes, 'shoes')) continue;
    if (o.outerwear && !is(o.outerwear, 'outerwear')) continue;
    const accessories = (Array.isArray(o.accessories) ? o.accessories : []).filter((a) => is(a, 'accessory')) as string[];
    const items: OutfitItems = {
      top: o.top as string, bottom: o.bottom as string, shoes: o.shoes as string,
      outerwear: (o.outerwear as string) || undefined,
      accessories: [...new Set(accessories)].slice(0, 3),
    };
    out.push({ items, title: String(o.title ?? 'Tenue du jour').slice(0, 40), explanation: String(o.explanation ?? '').slice(0, 320) });
  }
  return out;
}
