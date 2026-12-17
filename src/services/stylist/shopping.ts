/**
 * "La pièce qui manque": for a generated outfit, one piece the user does NOT own
 * that would complete it if bought. Pure and deterministic: it tries every piece
 * of a small catalogue of wardrobe essentials, keeps those that are not already
 * in the wardrobe, and ranks them with the same scorer as the outfits.
 */
import type { Garment, Outfit, OutfitItems, Slot, StyleTag, Subtype } from '../../domain/types';
import { SUBTYPE_DEFAULTS, colorInfo, subtypeCategory } from '../../domain/catalog';
import { colorHarmony, family } from './harmony';
import { needsOuterwear, scoreOutfit, type StyleContext } from './engine';

interface Essential {
  subtype: Subtype;
  color: string;
  name: string;
  material?: string;
  styles: StyleTag[];
}

/** Timeless pieces that go with most wardrobes. Warmth and formality come from SUBTYPE_DEFAULTS. */
const ESSENTIALS: Essential[] = [
  // Vestes et manteaux
  { subtype: 'coat', color: 'Camel', name: 'Manteau camel en laine', material: 'Laine', styles: ['old-money', 'chic', 'minimaliste'] },
  { subtype: 'coat', color: 'Marine', name: 'Caban marine', material: 'Laine', styles: ['old-money', 'chic', 'casual'] },
  { subtype: 'jacket', color: 'Denim', name: 'Veste en jean', material: 'Denim', styles: ['casual', 'vintage', 'streetwear'] },
  { subtype: 'jacket', color: 'Kaki', name: 'Surchemise kaki', material: 'Coton', styles: ['casual', 'vintage', 'minimaliste'] },
  { subtype: 'jacket', color: 'Noir', name: 'Veste technique noire', material: 'Nylon', styles: ['techwear', 'streetwear', 'sportwear'] },
  { subtype: 'jacket', color: 'Marron', name: 'Blouson en daim marron', material: 'Daim', styles: ['vintage', 'old-money', 'casual'] },
  { subtype: 'blazer', color: 'Marine', name: 'Blazer marine', material: 'Laine', styles: ['chic', 'old-money'] },
  { subtype: 'coat', color: 'Anthracite', name: 'Manteau droit anthracite', material: 'Laine', styles: ['minimaliste', 'chic'] },
  { subtype: 'jacket', color: 'Beige', name: 'Trench beige', material: 'Coton', styles: ['old-money', 'chic', 'minimaliste'] },
  { subtype: 'puffer', color: 'Noir', name: 'Doudoune noire', material: 'Nylon', styles: ['streetwear', 'techwear', 'sportwear'] },
  // Hauts
  { subtype: 'tshirt', color: 'Blanc', name: 'T-shirt blanc épais', material: 'Coton', styles: ['minimaliste', 'casual', 'streetwear'] },
  { subtype: 'shirt', color: 'Bleu ciel', name: 'Chemise oxford bleu ciel', material: 'Coton', styles: ['old-money', 'chic', 'casual'] },
  { subtype: 'knit', color: 'Écru', name: 'Pull col rond écru', material: 'Laine', styles: ['old-money', 'minimaliste', 'casual'] },
  { subtype: 'knit', color: 'Marine', name: 'Pull marin marine', material: 'Laine', styles: ['old-money', 'casual', 'vintage'] },
  { subtype: 'polo', color: 'Vert forêt', name: 'Polo en maille vert forêt', material: 'Coton', styles: ['old-money', 'vintage', 'chic'] },
  { subtype: 'knit', color: 'Vert sauge', name: 'Pull en mérinos vert sauge', material: 'Laine', styles: ['minimaliste', 'casual', 'old-money'] },
  { subtype: 'knit', color: 'Bordeaux', name: 'Pull torsadé bordeaux', material: 'Laine', styles: ['vintage', 'old-money', 'casual'] },
  { subtype: 'longsleeve', color: 'Marine', name: 'T-shirt manches longues marine', material: 'Coton', styles: ['casual', 'minimaliste'] },
  { subtype: 'shirt', color: 'Écru', name: 'Chemise en lin écru', material: 'Lin', styles: ['old-money', 'casual', 'chic'] },
  { subtype: 'hoodie', color: 'Gris clair', name: 'Sweat à capuche gris chiné', material: 'Coton', styles: ['streetwear', 'casual', 'sportwear'] },
  // Bas
  { subtype: 'jeans', color: 'Denim', name: 'Jean droit brut', material: 'Denim', styles: ['casual', 'vintage', 'minimaliste'] },
  { subtype: 'trousers', color: 'Beige', name: 'Chino beige', material: 'Coton', styles: ['old-money', 'casual', 'chic'] },
  { subtype: 'trousers', color: 'Anthracite', name: 'Pantalon à pinces anthracite', material: 'Laine', styles: ['chic', 'minimaliste', 'old-money'] },
  { subtype: 'trousers', color: 'Kaki', name: 'Pantalon cargo kaki', material: 'Coton', styles: ['streetwear', 'casual', 'vintage'] },
  { subtype: 'trousers', color: 'Marron', name: 'Pantalon en velours marron', material: 'Velours', styles: ['vintage', 'old-money', 'casual'] },
  { subtype: 'jeans', color: 'Gris clair', name: 'Jean écru délavé', material: 'Denim', styles: ['casual', 'minimaliste', 'vintage'] },
  { subtype: 'trousers', color: 'Noir', name: 'Cargo noir', material: 'Nylon', styles: ['techwear', 'streetwear'] },
  // Chaussures
  { subtype: 'sneakers', color: 'Blanc', name: 'Baskets en cuir blanc', material: 'Cuir', styles: ['minimaliste', 'casual', 'streetwear'] },
  { subtype: 'loafers', color: 'Marron', name: 'Mocassins en cuir marron', material: 'Cuir', styles: ['old-money', 'chic', 'vintage'] },
  { subtype: 'boots', color: 'Chocolat', name: 'Bottines chelsea en daim', material: 'Daim', styles: ['old-money', 'chic', 'vintage'] },
  { subtype: 'sneakers', color: 'Beige', name: 'Baskets en daim beige', material: 'Daim', styles: ['casual', 'vintage', 'old-money'] },
  { subtype: 'loafers', color: 'Bordeaux', name: 'Mocassins bordeaux', material: 'Cuir', styles: ['old-money', 'vintage', 'chic'] },
  { subtype: 'derbies', color: 'Marron', name: 'Derbies en cuir marron', material: 'Cuir', styles: ['chic', 'old-money', 'vintage'] },
  { subtype: 'derbies', color: 'Noir', name: 'Derbies noires', material: 'Cuir', styles: ['chic', 'minimaliste'] },
  // Accessoires
  { subtype: 'belt', color: 'Marron', name: 'Ceinture en cuir marron', material: 'Cuir', styles: ['old-money', 'chic', 'casual'] },
  { subtype: 'belt', color: 'Noir', name: 'Ceinture en cuir noir', material: 'Cuir', styles: ['minimaliste', 'chic'] },
  { subtype: 'watch', color: 'Gris clair', name: 'Montre à bracelet acier', styles: ['chic', 'old-money', 'minimaliste'] },
  { subtype: 'scarf', color: 'Camel', name: 'Écharpe camel', material: 'Laine', styles: ['old-money', 'chic', 'casual'] },
  { subtype: 'scarf', color: 'Bordeaux', name: 'Écharpe bordeaux', material: 'Laine', styles: ['vintage', 'old-money', 'casual'] },
  { subtype: 'beanie', color: 'Gris', name: 'Bonnet en laine gris', material: 'Laine', styles: ['casual', 'streetwear', 'minimaliste'] },
  { subtype: 'cap', color: 'Marine', name: 'Casquette marine', material: 'Coton', styles: ['casual', 'streetwear', 'sportwear'] },
  { subtype: 'scarf', color: 'Gris', name: 'Écharpe en laine grise', material: 'Laine', styles: ['minimaliste', 'casual', 'chic'] },
  { subtype: 'beanie', color: 'Bordeaux', name: 'Bonnet côtelé bordeaux', material: 'Laine', styles: ['casual', 'vintage', 'streetwear'] },
  { subtype: 'bag', color: 'Beige', name: 'Tote bag en toile', material: 'Toile', styles: ['casual', 'minimaliste', 'vintage'] },
  { subtype: 'bag', color: 'Noir', name: 'Sac bandoulière noir', material: 'Nylon', styles: ['techwear', 'streetwear', 'minimaliste'] },
  { subtype: 'bag', color: 'Camel', name: 'Sac en cuir camel', material: 'Cuir', styles: ['old-money', 'chic', 'vintage'] },
  { subtype: 'sunglasses', color: 'Noir', name: 'Lunettes de soleil noires', styles: ['chic', 'streetwear', 'minimaliste'] },
];

/** Ids of the virtual pieces start with this prefix: they never enter the wardrobe. */
export const SHOP_PREFIX = 'shop:';

/**
 * Where "Voir en boutique" leads. A plain shopping search today; a partner shop
 * or an affiliate link can be plugged here later without touching the screens.
 */
export const shopUrl = (query: string) => `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(query)}`;

const SKIP_KEY = 'vesti.shop.skip';
/** Pieces I said "not interested" to: never suggested again on this device. */
export function readSkipped(): string[] {
  try { const v = JSON.parse(localStorage.getItem(SKIP_KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
export function skipIdea(id: string): string[] {
  const next = [...new Set([...readSkipped(), id])];
  try { localStorage.setItem(SKIP_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  return next;
}

export interface PurchaseIdea {
  /** Virtual garment (not in the wardrobe), drawn with the usual illustration. */
  garment: Garment;
  /** 'add' completes the outfit, 'swap' replaces the piece in `replaces`. */
  mode: 'add' | 'swap';
  slot: Slot;
  replaces?: string;
  reason: string;
  url: string;
}

const toGarment = (e: Essential): Garment => ({
  id: SHOP_PREFIX + e.subtype + ':' + e.color,
  name: e.name,
  category: subtypeCategory(e.subtype),
  subtype: e.subtype,
  color: e.color,
  colorHex: colorInfo(e.color)?.hex ?? '#999999',
  material: e.material,
  styles: e.styles,
  ...SUBTYPE_DEFAULTS[e.subtype],
  wearCount: 0,
  createdAt: '',
});

/** Already owned: same type and same colour family (a navy coat covers "caban marine"). One watch or one pair of sunglasses is enough. */
const owned = (g: Garment, wardrobe: Garment[]) =>
  wardrobe.some((w) => w.subtype === g.subtype && (family(w) === family(g) || g.subtype === 'watch' || g.subtype === 'sunglasses'));

const article = (g: Garment) => {
  if (/^(baskets|bottines|mocassins|derbies|lunettes)/i.test(g.name)) return 'des';
  return /^(veste|surchemise|chemise|ceinture|montre|écharpe|casquette|doudoune)/i.test(g.name) ? 'une' : 'un';
};
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** The best piece to buy for this outfit, or null when nothing would really help. */
export function suggestPurchase(o: Outfit, ctx: StyleContext, skip: string[] = []): PurchaseIdea | null {
  // Score against the whole wardrobe (pieces in the laundry are still owned).
  const base: StyleContext = { ...ctx, recent: [] };
  const before = scoreOutfit(o.items, base);
  const accCount = o.items.accessories.length;
  const maxAcc = ctx.profile.accessories === 'minimal' ? 1 : ctx.profile.accessories === 'equilibre' ? 2 : 3;
  const current = [o.items.top, o.items.bottom, o.items.shoes, o.items.outerwear, ...o.items.accessories]
    .map((id) => ctx.wardrobe.find((g) => g.id === id)).filter(Boolean) as Garment[];
  const cold = ctx.weather.tempC < 10 || ctx.weather.condition === 'froid' || ctx.weather.condition === 'neige';
  const hasTrousers = current.some((g) => g.subtype === 'trousers' || g.subtype === 'jeans');

  let best: (PurchaseIdea & { gain: number }) | null = null;
  for (const e of ESSENTIALS) {
    const g = toGarment(e);
    if (skip.includes(g.id) || owned(g, ctx.wardrobe)) continue;
    if (ctx.profile.dislikedStyles.length && g.styles.every((s) => ctx.profile.dislikedStyles.includes(s))) continue;
    // Accessories that make no sense today.
    if ((g.subtype === 'scarf' || g.subtype === 'beanie') && !cold) continue;
    if (g.subtype === 'sunglasses' && ctx.weather.condition !== 'soleil') continue;
    if (g.subtype === 'cap' && ctx.weather.condition !== 'soleil' && !current.some((c) => c.styles.includes('streetwear') || c.styles.includes('sportwear'))) continue;
    if (g.subtype === 'belt' && !hasTrousers) continue;
    // Classic rule: the belt leather follows the shoes (black with black, brown with brown).
    const shoeFam = current.find((c) => c.category === 'shoes');
    if (g.subtype === 'belt' && shoeFam && ['noir', 'marron'].includes(family(shoeFam)) && family(shoeFam) !== family(g)) continue;
    if (g.category === 'accessory' && current.some((c) => c.subtype === g.subtype)) continue;

    const items: OutfitItems = { ...o.items, accessories: [...o.items.accessories] };
    let mode: PurchaseIdea['mode'] = 'add';
    let replaces: string | undefined;
    if (g.category === 'accessory') {
      // A suggestion may go one accessory past my usual amount, never more.
      if (accCount > maxAcc) continue;
      items.accessories.push(g.id);
    } else if (g.category === 'outerwear' && !o.items.outerwear) {
      if (!needsOuterwear(ctx.weather) && ctx.weather.tempC > 18) continue;
      items.outerwear = g.id;
    } else {
      mode = 'swap';
      const slot = g.category as 'top' | 'bottom' | 'shoes' | 'outerwear';
      replaces = o.items[slot];
      items[slot] = g.id;
    }
    const wardrobe = [...ctx.wardrobe, g];
    let gain = scoreOutfit(items, { ...base, wardrobe }) - before;
    // Completing beats replacing: a swap must be clearly better to be shown.
    if (mode === 'swap') { if (gain < 0.5) continue; gain -= 0.4; }
    // An added piece only has to fit: the scorer barely rewards finishing touches.
    else if (gain < -0.4) continue;
    if (!best || gain > best.gain) {
      const after = [...current.filter((c) => c.id !== replaces), g];
      best = { garment: g, mode, slot: g.category as Slot, replaces, gain, reason: reasonFor(g, mode, after, ctx, current.find((c) => c.id === replaces)), url: shopUrl(g.name) };
    }
  }
  if (!best) return null;
  const { gain: _gain, ...idea } = best;
  return idea;
}

function reasonFor(g: Garment, mode: PurchaseIdea['mode'], after: Garment[], ctx: StyleContext, replaced?: Garment): string {
  const t = ctx.weather.tempC;
  const name = `${article(g) === 'des' ? 'Des' : article(g) === 'une' ? 'Une' : 'Un'} ${lowerFirst(g.name)}`;
  if (g.category === 'outerwear' && mode === 'add' && needsOuterwear(ctx.weather)) {
    return `${name} manque à ce look pour les ${t}°C du jour, et donnerait ${colorHarmony(after).story}.`;
  }
  if (mode === 'swap') return `${name} à la place de « ${replaced?.name ?? 'cette pièce'} » : la tenue gagnerait ${colorHarmony(after).story}.`;
  if (g.subtype === 'belt') return `${name} ferait le lien entre le haut et le bas, pour une silhouette plus finie.`;
  if (g.subtype === 'scarf' || g.subtype === 'beanie') return `${name} pour les ${t}°C du jour, une touche qui réchauffe la tenue.`;
  return `${name} terminerait ce look avec ${colorHarmony(after).story}.`;
}
