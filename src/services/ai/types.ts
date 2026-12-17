import type { Category, Garment, OutfitItems, Profile, StyleTag, Subtype, Weather } from '../../domain/types';

/** Structured result of clothing recognition. */
export interface RecognizedGarment {
  name: string;
  category: Category;
  subtype: Subtype;
  color: string;
  material?: string;
  styles: StyleTag[];
  warmth: 1 | 2 | 3;
  formality: 1 | 2 | 3 | 4 | 5;
  confidence: number;
  /** Clockwise rotation (degrees) that makes the garment upright. */
  rotation: 0 | 90 | 180 | 270;
  /** Garment box in fractions of the photo, if found. */
  bbox?: { x: number; y: number; w: number; h: number };
  /** Garment silhouette as a polygon, fractions of the photo. */
  outline?: [number, number][];
}

export interface OutfitRequest {
  wardrobe: Garment[];
  profile: Profile;
  weather: Weather;
  tasteSummary: string;
  recentOutfits: OutfitItems[];
  count: number;
  /** Optional: slots the user wants to keep. */
  keep?: Partial<OutfitItems>;
  /** Optional: the event the outfit is for, in the user's words ("restau en amoureux"). */
  occasion?: string;
}

export interface OutfitProposal {
  items: OutfitItems;
  title: string;
  explanation: string;
}

/** Any AI backend (Claude in the artifact, Claude through your server, …) implements this. */
export interface StylistAI {
  readonly id: 'claude-artifact' | 'claude-api';
  readonly label: string;
  readonly supportsImages: boolean;
  recognizeGarment(image: Blob): Promise<RecognizedGarment>;
  generateOutfits(req: OutfitRequest): Promise<OutfitProposal[]>;
}

export type AIErrorCode = 'unavailable' | 'not_granted' | 'rate_limited' | 'invalid_output' | 'network' | 'images_unavailable' | 'image_rejected' | 'refused' | 'session_expired';
export class AIError extends Error {
  constructor(public code: AIErrorCode, message: string) { super(message); }
}
