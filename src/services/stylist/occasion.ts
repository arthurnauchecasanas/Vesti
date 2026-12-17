/**
 * Occasion typed by the user ("un restau en amoureux", "entretien d'embauche"…).
 * Claude reads the sentence as is; the local engine turns it into a target formality,
 * styles to favour or avoid, and a title.
 */
import type { StyleTag } from '../../domain/types';

export interface OccasionHint {
  /** The user's words, cleaned (one line, 120 characters at most). */
  text: string;
  /** 1 (very casual) to 5 (very dressy). */
  formality: number;
  favour: StyleTag[];
  avoid: StyleTag[];
  titles: string[];
}

export const MAX_OCCASION = 120;
export const cleanOccasion = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, MAX_OCCASION);

const RULES: { test: RegExp; formality: number; favour: StyleTag[]; avoid: StyleTag[]; titles: string[] }[] = [
  { test: /mariage|c[ée]r[ée]monie|gala|bapt[eê]me|communion|op[ée]ra/, formality: 5, favour: ['chic', 'old-money'], avoid: ['sportwear', 'streetwear', 'techwear'], titles: ['Invité parfait', 'Grande occasion', 'Élégance de cérémonie'] },
  { test: /amoureu|rendez-vous|rdv|date\b|romanti|saint-valentin|d[îi]ner|restau|resto\b|gastronom/, formality: 4, favour: ['chic', 'old-money', 'minimaliste'], avoid: ['sportwear', 'techwear'], titles: ['Dîner en tête-à-tête', 'Rendez-vous réussi', 'Charme du soir'] },
  { test: /entretien|embauche|r[ée]union|bureau|travail|boulot|pr[ée]sentation|client|conf[ée]rence|oral|soutenance/, formality: 4, favour: ['chic', 'minimaliste', 'old-money'], avoid: ['streetwear', 'sportwear'], titles: ['Prêt à convaincre', 'Allure professionnelle', 'Première impression'] },
  { test: /soir[ée]e|f[êe]te|club|bo[iî]te|anniv|cocktail|vernissage|bar\b|ap[ée]ro/, formality: 3, favour: ['chic', 'streetwear', 'minimaliste'], avoid: ['sportwear'], titles: ['Soirée en ville', 'Prêt pour la fête', 'Look de soirée'] },
  { test: /concert|festival|musique/, formality: 2, favour: ['streetwear', 'vintage', 'casual'], avoid: ['old-money'], titles: ['Côté scène', 'Esprit festival', 'Énergie live'] },
  { test: /sport|salle|gym|footing|running|courir|rando|v[ée]lo|yoga|foot\b|tennis|padel/, formality: 1, favour: ['sportwear', 'techwear'], avoid: ['chic', 'old-money'], titles: ['En mouvement', 'Prêt à bouger', 'Confort actif'] },
  { test: /plage|piscine|vacances|pique-nique|picnic|camping|jardin/, formality: 1, favour: ['casual'], avoid: ['chic'], titles: ['Esprit vacances', 'Légèreté du jour', 'Détente au soleil'] },
  { test: /famille|parents|beaux-parents|d[ée]jeuner|brunch|mus[ée]e|expo|th[ée][âa]tre|cin[ée]/, formality: 3, favour: ['casual', 'old-money', 'minimaliste'], avoid: ['techwear'], titles: ['Sortie soignée', 'Juste ce qu’il faut', 'Élégance détendue'] },
  { test: /amis|pote|balade|shopping|cours|fac|[ée]cole|campus|voyage|avion|train/, formality: 2, favour: ['casual', 'streetwear', 'minimaliste'], avoid: [], titles: ['Décontraction maîtrisée', 'Simple et juste', 'Prêt pour la journée'] },
];

export function parseOccasion(raw: string | undefined | null): OccasionHint | null {
  const text = cleanOccasion(raw ?? '');
  if (!text) return null;
  const t = text.toLowerCase();
  const rule = RULES.find((r) => r.test.test(t));
  const dressier = /chic|habill|[ée]l[ée]gant|class/.test(t) ? 1 : /cool|d[ée]contract|relax|tranquille/.test(t) ? -1 : 0;
  const base = rule ?? { formality: 3, favour: [], avoid: [], titles: ['Tenue de circonstance', 'Pensé pour l’occasion'] };
  return { text, formality: Math.min(5, Math.max(1, base.formality + dressier)), favour: base.favour, avoid: base.avoid, titles: base.titles };
}

/** Quick suggestions shown under the field. */
export const OCCASION_IDEAS = ['Restau en amoureux', 'Entretien d’embauche', 'Soirée entre amis', 'Mariage', 'Séance de sport', 'Brunch en famille'];
