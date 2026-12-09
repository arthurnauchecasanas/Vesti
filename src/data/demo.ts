import type { Garment, Profile, Weather } from '../domain/types';
import { colorInfo } from '../domain/catalog';

/**
 * Realistic demo wardrobe (28 pieces) so the app can be tried immediately.
 * Illustrations are drawn from subtype + colour; scanned items use real photos.
 */
type Seed = Omit<Garment, 'id' | 'colorHex' | 'createdAt' | 'wearCount'> & { wear: number; id: string };

const seeds: Seed[] = [
  // Hauts
  { id: 'g-tee-white', name: 'T-shirt épais blanc', category: 'top', subtype: 'tshirt', color: 'Blanc', material: 'Coton', styles: ['minimaliste', 'casual', 'streetwear'], warmth: 1, formality: 1, brand: 'Sunspel', wear: 34 },
  { id: 'g-tee-black', name: 'T-shirt col rond noir', category: 'top', subtype: 'tshirt', color: 'Noir', material: 'Coton', styles: ['minimaliste', 'streetwear', 'techwear'], warmth: 1, formality: 1, wear: 21 },
  { id: 'g-shirt-oxford', name: 'Chemise Oxford bleu ciel', category: 'top', subtype: 'shirt', color: 'Bleu ciel', material: 'Coton', styles: ['old-money', 'chic', 'casual'], warmth: 2, formality: 4, brand: 'Drake’s', wear: 18 },
  { id: 'g-shirt-white', name: 'Chemise popeline blanche', category: 'top', subtype: 'shirt', color: 'Blanc', material: 'Coton', styles: ['chic', 'minimaliste', 'old-money'], warmth: 2, formality: 5, wear: 9 },
  { id: 'g-knit-camel', name: 'Pull col rond camel', category: 'top', subtype: 'knit', color: 'Camel', material: 'Laine mérinos', styles: ['old-money', 'minimaliste', 'chic'], warmth: 3, formality: 3, wear: 22 },
  { id: 'g-knit-ecru', name: 'Pull torsadé écru', category: 'top', subtype: 'knit', color: 'Écru', material: 'Laine', styles: ['old-money', 'vintage', 'casual'], warmth: 3, formality: 3, wear: 12 },
  { id: 'g-knit-navy', name: 'Pull col zippé marine', category: 'top', subtype: 'knit', color: 'Marine', material: 'Laine', styles: ['old-money', 'casual'], warmth: 3, formality: 3, wear: 7 },
  { id: 'g-hoodie-grey', name: 'Sweat à capuche gris chiné', category: 'top', subtype: 'hoodie', color: 'Gris', material: 'Molleton', styles: ['streetwear', 'casual', 'sportwear'], warmth: 2, formality: 1, wear: 26 },
  { id: 'g-polo-forest', name: 'Polo en maille vert forêt', category: 'top', subtype: 'polo', color: 'Vert forêt', material: 'Coton', styles: ['vintage', 'old-money', 'chic'], warmth: 2, formality: 3, wear: 3 },
  { id: 'g-ls-ecru', name: 'Manches longues gaufré écru', category: 'top', subtype: 'longsleeve', color: 'Écru', material: 'Coton', styles: ['casual', 'minimaliste', 'vintage'], warmth: 2, formality: 2, wear: 5 },
  // Bas
  { id: 'g-jeans-raw', name: 'Jean droit brut', category: 'bottom', subtype: 'jeans', color: 'Marine', material: 'Denim', styles: ['casual', 'vintage', 'minimaliste'], warmth: 2, formality: 2, brand: 'A.P.C.', wear: 41 },
  { id: 'g-jeans-light', name: 'Jean ample délavé', category: 'bottom', subtype: 'jeans', color: 'Denim', material: 'Denim', styles: ['streetwear', 'vintage', 'casual'], warmth: 2, formality: 1, wear: 14 },
  { id: 'g-trousers-grey', name: 'Pantalon à pinces gris', category: 'bottom', subtype: 'trousers', color: 'Gris', material: 'Flanelle de laine', styles: ['chic', 'old-money', 'minimaliste'], warmth: 3, formality: 4, wear: 16 },
  { id: 'g-chino-beige', name: 'Chino beige', category: 'bottom', subtype: 'trousers', color: 'Beige', material: 'Coton', styles: ['casual', 'old-money'], warmth: 2, formality: 3, wear: 19 },
  { id: 'g-trousers-black', name: 'Pantalon cargo noir', category: 'bottom', subtype: 'trousers', color: 'Noir', material: 'Nylon', styles: ['techwear', 'streetwear'], warmth: 2, formality: 1, wear: 6 },
  { id: 'g-shorts-ecru', name: 'Short en lin écru', category: 'bottom', subtype: 'shorts', color: 'Écru', material: 'Lin', styles: ['casual', 'old-money'], warmth: 1, formality: 2, wear: 2 },
  // Chaussures
  { id: 'g-sneak-white', name: 'Baskets cuir blanches', category: 'shoes', subtype: 'sneakers', color: 'Blanc', material: 'Cuir', styles: ['minimaliste', 'casual', 'streetwear'], warmth: 2, formality: 2, brand: 'Common Projects', wear: 52 },
  { id: 'g-boots-suede', name: 'Chelsea boots daim', category: 'shoes', subtype: 'boots', color: 'Marron', material: 'Daim', styles: ['chic', 'vintage', 'old-money'], warmth: 3, formality: 4, wear: 17 },
  { id: 'g-loafers', name: 'Mocassins cuir noir', category: 'shoes', subtype: 'loafers', color: 'Noir', material: 'Cuir', styles: ['old-money', 'chic', 'minimaliste'], warmth: 2, formality: 5, wear: 11 },
  { id: 'g-sneak-grey', name: 'Running gris technique', category: 'shoes', subtype: 'sneakers', color: 'Gris clair', material: 'Mesh', styles: ['sportwear', 'techwear', 'streetwear'], warmth: 2, formality: 1, wear: 8 },
  // Vestes et manteaux
  { id: 'g-coat-camel', name: 'Manteau long camel', category: 'outerwear', subtype: 'coat', color: 'Camel', material: 'Laine', styles: ['old-money', 'chic', 'minimaliste'], warmth: 3, formality: 4, brand: 'Officine Générale', wear: 20 },
  { id: 'g-jacket-denim', name: 'Veste en jean', category: 'outerwear', subtype: 'jacket', color: 'Denim', material: 'Denim', styles: ['vintage', 'casual', 'streetwear'], warmth: 2, formality: 2, wear: 10 },
  { id: 'g-blazer-navy', name: 'Blazer croisé marine', category: 'outerwear', subtype: 'blazer', color: 'Marine', material: 'Laine', styles: ['chic', 'old-money'], warmth: 2, formality: 5, wear: 4 },
  { id: 'g-puffer-black', name: 'Doudoune noire mate', category: 'outerwear', subtype: 'puffer', color: 'Noir', material: 'Nylon', styles: ['techwear', 'streetwear', 'sportwear'], warmth: 3, formality: 1, wear: 13 },
  // Accessoires
  { id: 'g-scarf-brown', name: 'Écharpe en laine chocolat', category: 'accessory', subtype: 'scarf', color: 'Chocolat', material: 'Laine', styles: ['old-money', 'minimaliste', 'chic'], warmth: 3, formality: 3, wear: 9 },
  { id: 'g-watch', name: 'Montre cadran crème', category: 'accessory', subtype: 'watch', color: 'Écru', material: 'Acier', styles: ['chic', 'old-money', 'minimaliste', 'vintage'], warmth: 2, formality: 4, wear: 30 },
  { id: 'g-tote', name: 'Tote bag en cuir', category: 'accessory', subtype: 'bag', color: 'Marron', material: 'Cuir', styles: ['minimaliste', 'chic', 'casual'], warmth: 2, formality: 3, wear: 15 },
  { id: 'g-beanie', name: 'Bonnet côtelé gris', category: 'accessory', subtype: 'beanie', color: 'Anthracite', material: 'Laine', styles: ['streetwear', 'casual', 'techwear'], warmth: 3, formality: 1, wear: 6 },
  { id: 'g-cap', name: 'Casquette beige', category: 'accessory', subtype: 'cap', color: 'Beige', material: 'Coton', styles: ['casual', 'streetwear', 'sportwear'], warmth: 1, formality: 1, wear: 1 },
  { id: 'g-belt', name: 'Ceinture cuir marron', category: 'accessory', subtype: 'belt', color: 'Marron', material: 'Cuir', styles: ['old-money', 'chic', 'casual'], warmth: 2, formality: 4, wear: 0 },
];

export function demoWardrobe(): Garment[] {
  const now = Date.now();
  return seeds.map(({ wear, ...s }, i) => ({
    ...s,
    colorHex: colorInfo(s.color)?.hex ?? '#999999',
    wearCount: wear,
    createdAt: new Date(now - (i + 1) * 86400000 * 3).toISOString(),
  }));
}

export const defaultProfile: Profile = {
  name: '',
  styles: [],
  dislikedStyles: [],
  favoriteColors: [],
  fit: 'regular',
  formality: 3,
  accessories: 'equilibre',
  colorBoldness: 'equilibre',
  layering: true,
};

/** Late-November Paris. Replaced by live weather when a provider is configured. */
export const demoWeather: Weather = { tempC: 8, condition: 'nuageux', city: 'Paris', source: 'demo' };
