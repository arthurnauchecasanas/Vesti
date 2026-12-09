import type { Garment } from '../../domain/types';
import { colorInfo } from '../../domain/catalog';

export const isNeutral = (g: Garment) => colorInfo(g.color)?.neutral ?? false;
export const family = (g: Garment) => colorInfo(g.color)?.family ?? g.color.toLowerCase();

/** Pleasing non-neutral pairings (family names). */
const GOOD_ACCENT_PAIRS = new Set([
  'vert|marron', 'vert|beige', 'bleu|marron', 'bleu|beige', 'rouge|bleu', 'rouge|gris',
  'orange|bleu', 'rose|gris', 'rose|bleu', 'jaune|bleu', 'jaune|gris', 'violet|gris',
]);
const key = (a: string, b: string) => [a, b].sort().join('|');

/** Score 0..1 for the colour story of a set of garments. */
export function colorHarmony(items: Garment[]): { score: number; story: string } {
  const accents = items.filter((g) => !isNeutral(g));
  const families = new Set(items.map(family));
  let score = 0.7;
  let story = 'une palette neutre et facile';
  if (accents.length === 0) {
    const tonal = families.size <= 2;
    score = tonal ? 0.92 : 0.82;
    story = tonal ? 'un camaïeu ton sur ton très maîtrisé' : 'une base de neutres qui se répondent';
    if (families.has('marron') && (families.has('blanc') || families.has('beige'))) {
      score = 0.95; story = 'des tons chauds crème et marron, doux et élégants';
    }
    if (families.has('bleu') && families.has('marron')) {
      score = Math.max(score, 0.93); story = 'le duo classique bleu et marron';
    }
    if (families.has('noir') && families.has('blanc') && families.size <= 3) {
      score = Math.max(score, 0.9); story = 'un contraste noir et blanc graphique';
    }
  } else if (accents.length === 1) {
    score = 0.88;
    story = `une seule touche de ${accents[0].color.toLowerCase()} qui réveille l’ensemble`;
    for (const n of items.filter(isNeutral)) {
      if (GOOD_ACCENT_PAIRS.has(key(family(accents[0]), family(n)))) { score = 0.94; break; }
    }
  } else {
    const fams = [...new Set(accents.map(family))];
    if (fams.length === 1) { score = 0.8; story = `un jeu de nuances de ${accents[0].color.toLowerCase()}`; }
    else if (fams.length === 2 && GOOD_ACCENT_PAIRS.has(key(fams[0], fams[1]))) { score = 0.72; story = 'deux couleurs complémentaires assumées'; }
    else { score = 0.35; story = 'plusieurs couleurs vives qui se concurrencent'; }
  }
  // Black + brown leather or navy + black are classic clashes for many people.
  if (families.has('noir') && items.some((g) => g.category === 'shoes' && family(g) === 'marron') && items.some((g) => g.category === 'bottom' && family(g) === 'noir')) score -= 0.15;
  return { score: Math.max(0, Math.min(1, score)), story };
}
