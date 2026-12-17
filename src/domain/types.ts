/** Domain model for VESTY. Every outfit references garments by id only. */
import type { Streak } from '../services/streak/streak';

export type Category = 'top' | 'bottom' | 'shoes' | 'outerwear' | 'accessory';

export type Subtype =
  | 'tshirt' | 'longsleeve' | 'shirt' | 'knit' | 'hoodie' | 'polo'
  | 'trousers' | 'jeans' | 'shorts' | 'skirt'
  | 'sneakers' | 'boots' | 'loafers' | 'derbies'
  | 'coat' | 'jacket' | 'blazer' | 'puffer'
  | 'bag' | 'cap' | 'beanie' | 'scarf' | 'watch' | 'belt' | 'sunglasses';

export type StyleTag =
  | 'streetwear' | 'old-money' | 'casual' | 'minimaliste'
  | 'vintage' | 'chic' | 'sportwear' | 'techwear';

export type Fit = 'ajustée' | 'regular' | 'oversize';

export interface Garment {
  id: string;
  name: string;
  category: Category;
  subtype: Subtype;
  /** Human colour name (French) and its swatch. */
  color: string;
  colorHex: string;
  material?: string;
  styles: StyleTag[];
  /** 1 = light/summer, 2 = mid-season, 3 = warm/winter */
  warmth: 1 | 2 | 3;
  /** 1 = very relaxed … 5 = formal */
  formality: 1 | 2 | 3 | 4 | 5;
  brand?: string;
  /** data: URL of the user's own photo (scanned items) */
  photo?: string;
  /** Untouched photo kept when a white background was applied manually. */
  photoOriginal?: string;
  /** Photo already cleaned (white background / upright attempt). */
  photoClean?: boolean;
  /** Version of the clean-up pipeline applied to the photo. */
  photoV?: number;
  wearCount: number;
  lastWornAt?: string;
  favorite?: boolean;
  /** In the laundry: never proposed until the user marks it clean again. */
  dirty?: boolean;
  createdAt: string;
}

export interface OutfitItems {
  top: string;
  bottom: string;
  shoes: string;
  outerwear?: string;
  accessories: string[];
}

export type Slot = 'top' | 'bottom' | 'shoes' | 'outerwear' | 'accessory';

export type AISource = 'claude' | 'local';

export interface Outfit {
  id: string;
  items: OutfitItems;
  /** Title proposed by the stylist. Never shown: a look has no name until I give it one. */
  title: string;
  /** Name I gave to this look. Without it the look is shown without a title. */
  name?: string;
  explanation: string;
  source: AISource;
  createdAt: string;
  saved?: boolean;
  feedback?: 'like' | 'dislike';
  wornAt?: string;
  weather?: { tempC: number; condition: WeatherCondition };
  /** The event it was composed for, in the user's words. */
  occasion?: string;
}

export interface Profile {
  name: string;
  styles: StyleTag[];
  dislikedStyles: StyleTag[];
  favoriteColors: string[];
  fit: Fit;
  /** 1 = décontracté … 5 = habillé */
  formality: number;
  accessories: 'minimal' | 'equilibre' | 'genereux';
  colorBoldness: 'neutre' | 'equilibre' | 'audacieux';
  layering: boolean;
  /** Colour name driving the app theme; null = original beige theme. */
  themeColor?: string | null;
  /** Who sees my outfit of the day: only me (default) or my friends. */
  outfitVisibility?: 'private' | 'friends';
  /** My friends see my series and can compare it with theirs (default: yes). */
  shareStreak?: boolean;
  /** Who can browse my wardrobe: only me (default) or my friends ('public' is an old value, read as friends). */
  wardrobeVisibility?: 'private' | 'friends' | 'public';
  /** Show one piece to buy that would complete a generated outfit (default: yes). */
  shopIdeas?: boolean;
  /** Names I gave my friends, by friend id (only on my side; empty = their own first name). */
  friendNicknames?: Record<string, string>;
  /** Profile photo: square JPEG data: URL (256 px), shown in a circle. Missing = initial letter. */
  avatar?: string;
}

export type WeatherCondition = 'soleil' | 'nuageux' | 'pluie' | 'froid' | 'neige';

export interface Weather {
  tempC: number;
  condition: WeatherCondition;
  city: string;
  source: 'demo' | 'live';
}

/** Lightweight preference model learned from feedback, saves and wears. */
export interface Taste {
  item: Record<string, number>;
  pair: Record<string, number>;
  style: Record<string, number>;
  color: Record<string, number>;
}

export interface AppState {
  version: 1;
  onboarded: boolean;
  profile: Profile;
  wardrobe: Garment[];
  outfits: Outfit[];
  todayOutfitId?: string;
  todayDate?: string;
  generatedCount: number;
  taste: Taste;
  weather: Weather;
  engine: 'auto' | 'local';
  /** Daily series with its patches. Missing in data saved before it existed: read it through normalizeStreak(). */
  streak?: Streak;
}
