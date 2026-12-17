/**
 * VESTY local styling engine — a transparent, rule-based scorer.
 * It is NOT an AI model: it is the offline fallback and the ranking used for
 * "replace one piece". Claude (see services/ai) is used when connected.
 * It only ever picks ids from the wardrobe it receives.
 */
import type { Garment, Outfit, OutfitItems, Profile, Slot, StyleTag, Taste, Weather } from '../../domain/types';
import { styleLabel } from '../../domain/catalog';
import { colorHarmony, family, isNeutral } from './harmony';
import { outfitIds, pairKey } from './taste';
import type { OccasionHint } from './occasion';

export interface StyleContext {
  wardrobe: Garment[];
  profile: Profile;
  taste: Taste;
  weather: Weather;
  recent: Outfit[];
  /** An event the outfit is for ("restau en amoureux"): overrides the usual formality. */
  occasion?: OccasionHint | null;
}

export interface Candidate {
  items: OutfitItems;
  score: number;
  title: string;
  explanation: string;
}

const byCat = (w: Garment[], c: Garment['category']) => w.filter((g) => g.category === c);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export function canGenerate(w: Garment[]) {
  return byCat(w, 'top').length > 0 && byCat(w, 'bottom').length > 0 && byCat(w, 'shoes').length > 0;
}

export function readiness(w: Garment[]) {
  const missing: string[] = [];
  if (!byCat(w, 'top').length) missing.push('un haut');
  if (!byCat(w, 'bottom').length) missing.push('un bas');
  if (!byCat(w, 'shoes').length) missing.push('une paire de chaussures');
  const target = 8;
  return { missing, count: w.length, target, ready: missing.length === 0, progress: Math.min(1, w.length / target) };
}

function targetWarmth(w: Weather) {
  let t = w.tempC < 6 ? 3 : w.tempC < 12 ? 2.6 : w.tempC < 18 ? 2.1 : w.tempC < 24 ? 1.6 : 1.1;
  if (w.condition === 'pluie' || w.condition === 'neige') t += 0.2;
  return t;
}
export function needsOuterwear(w: Weather) {
  return w.tempC < 17 || w.condition === 'pluie' || w.condition === 'neige' || w.condition === 'froid';
}

function resolve(items: OutfitItems, w: Garment[]) {
  const get = (id?: string) => (id ? w.find((g) => g.id === id) : undefined);
  return [get(items.top), get(items.bottom), get(items.shoes), get(items.outerwear), ...items.accessories.map(get)].filter(Boolean) as Garment[];
}

function dominantStyle(items: Garment[]): { style: StyleTag; share: number } {
  const counts = new Map<StyleTag, number>();
  for (const g of items) for (const s of g.styles) counts.set(s, (counts.get(s) ?? 0) + 1);
  let best: StyleTag = 'casual'; let n = 0;
  for (const [s, c] of counts) if (c > n) { best = s; n = c; }
  return { style: best, share: items.length ? n / items.length : 0 };
}

export function scoreOutfit(items: OutfitItems, ctx: StyleContext): number {
  const g = resolve(items, ctx.wardrobe);
  const core = g.filter((x) => x.category !== 'accessory');
  const { profile, taste, weather } = ctx;
  let s = 0;

  s += colorHarmony(g).score * 3;
  s += dominantStyle(g).share * 2;

  if (profile.styles.length) s += (g.filter((x) => x.styles.some((t) => profile.styles.includes(t))).length / g.length) * 1.6;
  s -= g.filter((x) => x.styles.some((t) => profile.dislikedStyles.includes(t)) && !x.styles.some((t) => profile.styles.includes(t))).length * 0.8;

  const forms = core.map((x) => x.formality);
  const mean = forms.reduce((a, b) => a + b, 0) / forms.length;
  const spread = Math.max(...forms) - Math.min(...forms);
  s -= Math.max(0, spread - 1.5) * 0.6;
  const occ = ctx.occasion;
  s -= Math.abs(mean - (occ ? occ.formality : profile.formality)) * (occ ? 1.1 : 0.25);
  if (occ) {
    s += (g.filter((x) => x.styles.some((t) => occ.favour.includes(t))).length / g.length) * 1.4;
    s -= g.filter((x) => x.styles.some((t) => occ.avoid.includes(t)) && !x.styles.some((t) => occ.favour.includes(t))).length * 0.7;
    // Nothing too casual for a dressy event, nothing too formal for sport.
    if (occ.formality >= 4) s -= core.filter((x) => x.formality <= 1).length * 0.9;
    if (occ.formality <= 1) s -= core.filter((x) => x.formality >= 4).length * 0.9;
  }

  const body = core.filter((x) => x.category === 'top' || x.category === 'bottom');
  const warmth = body.reduce((a, b) => a + b.warmth, 0) / Math.max(1, body.length);
  s -= Math.abs(warmth - targetWarmth(weather)) * 0.9;
  if (weather.tempC < 15 && g.some((x) => x.subtype === 'shorts')) s -= 3;
  if (weather.tempC > 22 && g.some((x) => x.warmth === 3)) s -= 1.5;
  if (needsOuterwear(weather) && !items.outerwear) s -= 1.5;
  const outer = g.find((x) => x.category === 'outerwear');
  if (outer && weather.tempC < 10 && outer.warmth < 3) s -= 0.9;
  if (outer && weather.tempC > 18 && outer.warmth === 3) s -= 1.2;
  if (weather.condition === 'pluie' && g.some((x) => x.material === 'Daim')) s -= 0.6;
  if (g.some((x) => x.subtype === 'shorts') && g.some((x) => x.subtype === 'boots')) s -= 2;

  for (const x of g) {
    s += (taste.item[x.id] ?? 0) * 0.35;
    s += (taste.color[family(x)] ?? 0) * 0.15;
    if (profile.favoriteColors.includes(x.color)) s += 0.3;
  }
  const ids = outfitIds({ items } as Outfit);
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) s += (taste.pair[pairKey(ids[i], ids[j])] ?? 0) * 0.3;

  const accents = g.filter((x) => !isNeutral(x)).length;
  if (profile.colorBoldness === 'neutre') s -= accents * 0.5;
  if (profile.colorBoldness === 'audacieux') s += Math.min(accents, 2) * 0.35;

  // Gentle push towards under-used pieces so the wardrobe gets explored.
  const maxWear = Math.max(1, ...ctx.wardrobe.map((x) => x.wearCount));
  s += core.reduce((a, x) => a + (1 - x.wearCount / maxWear), 0) * 0.12;

  // Diversity against recent proposals.
  for (const [i, o] of ctx.recent.slice(0, 6).entries()) {
    const shared = outfitIds(o).filter((id) => ids.includes(id)).length;
    s -= shared * (0.35 - i * 0.04);
    if (o.items.top === items.top && o.items.bottom === items.bottom) s -= 1.2;
  }
  return s;
}

function pickAccessories(ctx: StyleContext, base: Garment[]): string[] {
  const acc = byCat(ctx.wardrobe, 'accessory');
  const max = ctx.profile.accessories === 'minimal' ? 1 : ctx.profile.accessories === 'equilibre' ? 2 : 3;
  const cold = ctx.weather.tempC < 10 || ctx.weather.condition === 'froid' || ctx.weather.condition === 'neige';
  const ok = acc.filter((a) => {
    if ((a.subtype === 'scarf' || a.subtype === 'beanie') && !cold) return false;
    if ((a.subtype === 'sunglasses' || a.subtype === 'cap') && ctx.weather.condition !== 'soleil' && Math.random() < 0.7) return false;
    if (a.subtype === 'belt' && !base.some((g) => g.subtype === 'trousers' || g.subtype === 'jeans')) return false;
    return true;
  });
  const n = Math.max(0, Math.min(max, ok.length, 1 + Math.floor(Math.random() * max)));
  const chosen: Garment[] = [];
  for (const a of [...ok].sort(() => Math.random() - 0.5)) {
    if (chosen.length >= n) break;
    if (chosen.some((c) => c.subtype === a.subtype)) continue;
    chosen.push(a);
  }
  return chosen.map((a) => a.id);
}

const TITLES: Record<StyleTag, string[]> = {
  'old-money': ['Élégance discrète', 'Week-end à la campagne', 'Héritage moderne'],
  minimaliste: ['Lignes pures', 'Essentiel urbain', 'Moins mais mieux'],
  casual: ['Quotidien soigné', 'Simple et juste', 'Décontraction maîtrisée'],
  chic: ['Allure tailleur', 'Soirée en ville', 'Précision chic'],
  streetwear: ['Énergie urbaine', 'Volumes assumés', 'Street du jour'],
  vintage: ['Esprit chiné', 'Patine rétro', 'Années passées'],
  sportwear: ['En mouvement', 'Confort actif', 'Sport chic'],
  techwear: ['Mode utilitaire', 'Noir fonctionnel', 'Ville technique'],
};

export function describe(items: OutfitItems, ctx: StyleContext): { title: string; explanation: string } {
  const g = resolve(items, ctx.wardrobe);
  const { style } = dominantStyle(g);
  const { story } = colorHarmony(g);
  const top = g.find((x) => x.category === 'top');
  const bottom = g.find((x) => x.category === 'bottom');
  const outer = g.find((x) => x.category === 'outerwear');
  const t = ctx.weather.tempC;
  const climate = outer
    ? `${outer.subtype === 'jacket' || outer.subtype === 'puffer' ? 'ta' : 'ton'} ${outer.name.toLowerCase()} pour affronter les ${t}°C du jour`
    : t >= 20 ? `des matières légères pour ${t}°C` : `une superposition légère adaptée à ${t}°C`;
  const explanation =
    `${top?.name} et ${bottom?.name.toLowerCase()} composent ${story}. ` +
    `La silhouette reste ${styleLabel(style).toLowerCase()}, avec ${climate}.`;
  if (ctx.occasion) {
    return { title: pick(ctx.occasion.titles), explanation: `Pour « ${ctx.occasion.text} » : ${explanation.charAt(0).toLowerCase()}${explanation.slice(1)}` };
  }
  const title = pick(TITLES[style]);
  return { title, explanation };
}

export function generateLocal(ctx: StyleContext, count = 3, fixed?: Partial<OutfitItems>): Candidate[] {
  const tops = byCat(ctx.wardrobe, 'top');
  const bottoms = byCat(ctx.wardrobe, 'bottom');
  const shoes = byCat(ctx.wardrobe, 'shoes');
  const outers = byCat(ctx.wardrobe, 'outerwear');
  if (!tops.length || !bottoms.length || !shoes.length) return [];
  const wantOuter = needsOuterwear(ctx.weather) && outers.length > 0;
  const pool: Candidate[] = [];
  for (let i = 0; i < 360; i++) {
    const top = fixed?.top ?? pick(tops).id;
    const bottom = fixed?.bottom ?? pick(bottoms).id;
    const shoe = fixed?.shoes ?? pick(shoes).id;
    const outer = fixed?.outerwear ?? (wantOuter || (outers.length && ctx.profile.layering && Math.random() < 0.3) ? pick(outers)?.id : undefined);
    const base = [top, bottom, shoe, outer].map((id) => ctx.wardrobe.find((g) => g.id === id)).filter(Boolean) as Garment[];
    const items: OutfitItems = { top, bottom, shoes: shoe, outerwear: outer, accessories: fixed?.accessories ?? pickAccessories(ctx, base) };
    pool.push({ items, score: scoreOutfit(items, ctx) + Math.random() * 0.6, title: '', explanation: '' });
  }
  pool.sort((a, b) => b.score - a.score);
  const out: Candidate[] = [];
  for (const c of pool) {
    if (out.length >= count) break;
    if (out.some((o) => o.items.top === c.items.top || (o.items.bottom === c.items.bottom && o.items.shoes === c.items.shoes))) continue;
    out.push({ ...c, ...describe(c.items, ctx) });
  }
  return out;
}

const slotCategory = (slot: Slot) => slot;

/** Rank alternatives for a single slot, everything else kept. */
export function alternativesFor(slot: Slot, items: OutfitItems, ctx: StyleContext, replacing?: string) {
  const pool = byCat(ctx.wardrobe, slotCategory(slot) as Garment['category']).filter((g) => g.id !== replacing);
  return pool
    .map((g) => {
      const next: OutfitItems = { ...items, accessories: [...items.accessories] };
      if (slot === 'accessory') next.accessories = [...items.accessories.filter((a) => a !== replacing), g.id].filter((v, i, a) => a.indexOf(v) === i);
      else (next as unknown as Record<string, string>)[slot] = g.id;
      return { garment: g, items: next, score: scoreOutfit(next, { ...ctx, recent: [] }) };
    })
    .filter((x) => slot !== 'accessory' || !items.accessories.includes(x.garment.id))
    .sort((a, b) => b.score - a.score);
}
