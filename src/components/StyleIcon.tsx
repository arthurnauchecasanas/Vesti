import { Backpack, Disc3, Dumbbell, Gem, Shirt, Sparkles, SprayCan, Square, type LucideIcon } from 'lucide-react';
import type { StyleTag } from '../domain/types';

/** One pictogram per style, drawn in currentColor so it follows the theme and accent. */
const ICONS: Record<StyleTag, LucideIcon> = {
  minimaliste: Square,
  'old-money': Gem,
  casual: Shirt,
  chic: Sparkles,
  streetwear: SprayCan,
  vintage: Disc3,
  sportwear: Dumbbell,
  techwear: Backpack,
};

export function StyleIcon({ style, size = 16 }: { style: StyleTag; size?: number }) {
  const Icon = ICONS[style] ?? Shirt;
  return <Icon size={size} strokeWidth={1.8} aria-hidden="true" />;
}
