import type { Category, StyleTag, Subtype, Fit, WeatherCondition } from './types';

export const CATEGORIES: { id: Category; label: string; short: string }[] = [
  { id: 'top', label: 'Hauts', short: 'Haut' },
  { id: 'bottom', label: 'Bas', short: 'Bas' },
  { id: 'shoes', label: 'Chaussures', short: 'Chaussures' },
  { id: 'outerwear', label: 'Vestes et manteaux', short: 'Veste' },
  { id: 'accessory', label: 'Accessoires', short: 'Accessoire' },
];
export const categoryLabel = (c: Category) => CATEGORIES.find((x) => x.id === c)?.label ?? c;
export const categoryShort = (c: Category) => CATEGORIES.find((x) => x.id === c)?.short ?? c;

export const SUBTYPES: { id: Subtype; label: string; category: Category }[] = [
  { id: 'tshirt', label: 'T-shirt', category: 'top' },
  { id: 'longsleeve', label: 'Manches longues', category: 'top' },
  { id: 'shirt', label: 'Chemise', category: 'top' },
  { id: 'polo', label: 'Polo', category: 'top' },
  { id: 'knit', label: 'Pull', category: 'top' },
  { id: 'hoodie', label: 'Sweat', category: 'top' },
  { id: 'trousers', label: 'Pantalon', category: 'bottom' },
  { id: 'jeans', label: 'Jean', category: 'bottom' },
  { id: 'shorts', label: 'Short', category: 'bottom' },
  { id: 'skirt', label: 'Jupe', category: 'bottom' },
  { id: 'sneakers', label: 'Baskets', category: 'shoes' },
  { id: 'boots', label: 'Bottines', category: 'shoes' },
  { id: 'loafers', label: 'Mocassins', category: 'shoes' },
  { id: 'derbies', label: 'Derbies', category: 'shoes' },
  { id: 'coat', label: 'Manteau', category: 'outerwear' },
  { id: 'jacket', label: 'Veste', category: 'outerwear' },
  { id: 'blazer', label: 'Blazer', category: 'outerwear' },
  { id: 'puffer', label: 'Doudoune', category: 'outerwear' },
  { id: 'bag', label: 'Sac', category: 'accessory' },
  { id: 'cap', label: 'Casquette', category: 'accessory' },
  { id: 'beanie', label: 'Bonnet', category: 'accessory' },
  { id: 'scarf', label: 'Écharpe', category: 'accessory' },
  { id: 'watch', label: 'Montre', category: 'accessory' },
  { id: 'belt', label: 'Ceinture', category: 'accessory' },
  { id: 'sunglasses', label: 'Lunettes de soleil', category: 'accessory' },
];
export const subtypeLabel = (s: Subtype) => SUBTYPES.find((x) => x.id === s)?.label ?? s;
export const subtypeCategory = (s: Subtype): Category => SUBTYPES.find((x) => x.id === s)?.category ?? 'top';

export const STYLES: { id: StyleTag; label: string; hint: string }[] = [
  { id: 'minimaliste', label: 'Minimaliste', hint: 'Lignes nettes, peu de couleurs' },
  { id: 'old-money', label: 'Old Money', hint: 'Maille, camel, élégance discrète' },
  { id: 'casual', label: 'Casual', hint: 'Simple, confortable, quotidien' },
  { id: 'chic', label: 'Chic', hint: 'Coupes tailleur, finitions soignées' },
  { id: 'streetwear', label: 'Streetwear', hint: 'Volumes, sneakers, graphique' },
  { id: 'vintage', label: 'Vintage', hint: 'Pièces chinées, patine, rétro' },
  { id: 'sportwear', label: 'Sportwear', hint: 'Technique, mouvement, confort' },
  { id: 'techwear', label: 'Techwear', hint: 'Fonctionnel, noir, utilitaire' },
];
export const styleLabel = (s: StyleTag) => STYLES.find((x) => x.id === s)?.label ?? s;

/** Palette used for colour pickers and harmony rules. */
export const COLORS: { name: string; hex: string; neutral: boolean; family: string }[] = [
  { name: 'Noir', hex: '#1d1b19', neutral: true, family: 'noir' },
  { name: 'Blanc', hex: '#f7f5f0', neutral: true, family: 'blanc' },
  { name: 'Écru', hex: '#ece3d2', neutral: true, family: 'blanc' },
  { name: 'Beige', hex: '#d8c6a8', neutral: true, family: 'beige' },
  { name: 'Camel', hex: '#b88a58', neutral: true, family: 'marron' },
  { name: 'Marron', hex: '#6e4f37', neutral: true, family: 'marron' },
  { name: 'Chocolat', hex: '#4a3326', neutral: true, family: 'marron' },
  { name: 'Gris clair', hex: '#c9c7c2', neutral: true, family: 'gris' },
  { name: 'Gris', hex: '#8d8a85', neutral: true, family: 'gris' },
  { name: 'Anthracite', hex: '#3d3c3a', neutral: true, family: 'gris' },
  { name: 'Marine', hex: '#25304a', neutral: true, family: 'bleu' },
  { name: 'Denim', hex: '#5b7393', neutral: true, family: 'bleu' },
  { name: 'Bleu ciel', hex: '#a9c0d8', neutral: false, family: 'bleu' },
  { name: 'Kaki', hex: '#6b6a4b', neutral: false, family: 'vert' },
  { name: 'Vert sauge', hex: '#9aa58c', neutral: false, family: 'vert' },
  { name: 'Vert forêt', hex: '#2f4a3a', neutral: false, family: 'vert' },
  { name: 'Bordeaux', hex: '#6a2732', neutral: false, family: 'rouge' },
  { name: 'Rouge', hex: '#b23a32', neutral: false, family: 'rouge' },
  { name: 'Rose poudré', hex: '#dcb8b0', neutral: false, family: 'rose' },
  { name: 'Moutarde', hex: '#c79a3b', neutral: false, family: 'jaune' },
  { name: 'Terracotta', hex: '#b8673f', neutral: false, family: 'orange' },
  { name: 'Lavande', hex: '#b3a9c9', neutral: false, family: 'violet' },
  // Vivid colours (also the bright choices for the app theme)
  { name: 'Rouge vif', hex: '#f0142f', neutral: false, family: 'rouge' },
  { name: 'Framboise', hex: '#d6205b', neutral: false, family: 'rose' },
  { name: 'Fuchsia', hex: '#e6197d', neutral: false, family: 'rose' },
  { name: 'Rose bonbon', hex: '#ff6fb5', neutral: false, family: 'rose' },
  { name: 'Corail', hex: '#ff5a4e', neutral: false, family: 'orange' },
  { name: 'Orange vif', hex: '#ff7a00', neutral: false, family: 'orange' },
  { name: 'Pêche', hex: '#ffab7a', neutral: false, family: 'orange' },
  { name: 'Jaune citron', hex: '#ffd60a', neutral: false, family: 'jaune' },
  { name: 'Vert pomme', hex: '#7ed321', neutral: false, family: 'vert' },
  { name: 'Vert menthe', hex: '#2ed3a0', neutral: false, family: 'vert' },
  { name: 'Émeraude', hex: '#00a86b', neutral: false, family: 'vert' },
  { name: 'Turquoise', hex: '#10c7d1', neutral: false, family: 'bleu' },
  { name: 'Bleu électrique', hex: '#1f5bff', neutral: false, family: 'bleu' },
  { name: 'Bleu roi', hex: '#2541b2', neutral: false, family: 'bleu' },
  { name: 'Violet', hex: '#8a2be2', neutral: false, family: 'violet' },
  { name: 'Lilas', hex: '#b57bff', neutral: false, family: 'violet' },
];
export const colorInfo = (name: string) =>
  COLORS.find((c) => c.name.toLowerCase() === name.toLowerCase());

export const FITS: { id: Fit; label: string }[] = [
  { id: 'ajustée', label: 'Ajustée' },
  { id: 'regular', label: 'Regular' },
  { id: 'oversize', label: 'Oversize' },
];

export const WEATHER_LABEL: Record<WeatherCondition, string> = {
  soleil: 'Ensoleillé',
  nuageux: 'Nuageux',
  pluie: 'Pluie',
  froid: 'Froid sec',
  neige: 'Neige',
};

export const MATERIALS = ['Coton', 'Laine', 'Cachemire', 'Lin', 'Denim', 'Cuir', 'Daim', 'Nylon', 'Polyester', 'Velours', 'Soie', 'Toile'];

/** Sensible starting values when a type is picked (saison 1-3, formalité 1-5). */
export const SUBTYPE_DEFAULTS: Record<Subtype, { warmth: 1 | 2 | 3; formality: 1 | 2 | 3 | 4 | 5 }> = {
  tshirt: { warmth: 1, formality: 2 }, longsleeve: { warmth: 2, formality: 2 }, shirt: { warmth: 2, formality: 4 },
  polo: { warmth: 1, formality: 3 }, knit: { warmth: 3, formality: 3 }, hoodie: { warmth: 2, formality: 1 },
  trousers: { warmth: 2, formality: 4 }, jeans: { warmth: 2, formality: 2 }, shorts: { warmth: 1, formality: 1 }, skirt: { warmth: 2, formality: 3 },
  sneakers: { warmth: 2, formality: 2 }, boots: { warmth: 3, formality: 3 }, loafers: { warmth: 2, formality: 4 }, derbies: { warmth: 2, formality: 4 },
  coat: { warmth: 3, formality: 4 }, jacket: { warmth: 2, formality: 2 }, blazer: { warmth: 2, formality: 5 }, puffer: { warmth: 3, formality: 1 },
  bag: { warmth: 2, formality: 3 }, cap: { warmth: 1, formality: 1 }, beanie: { warmth: 3, formality: 1 }, scarf: { warmth: 3, formality: 3 },
  watch: { warmth: 2, formality: 3 }, belt: { warmth: 2, formality: 3 }, sunglasses: { warmth: 1, formality: 2 },
};
