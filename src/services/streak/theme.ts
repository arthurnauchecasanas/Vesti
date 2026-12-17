import type { AppState } from '../../domain/types';
import { colorInfo } from '../../domain/catalog';
import { LEGACY_THEMES, STREAK_THEMES, normalizeStreak, unlockedThemes } from './streak';

/**
 * App theme in use: the explicit choice if still available (a favourite colour, or a theme unlocked
 * by the series), else the first favourite colour, or null for the original theme.
 */
export function themeChoice(state: AppState): { name: string | null; hex: string | null } {
  const p = state.profile;
  if (p.themeColor === null) return { name: null, hex: null };
  const unlocked = unlockedThemes(normalizeStreak(state.streak));
  const chosen = p.themeColor ? LEGACY_THEMES[p.themeColor] ?? p.themeColor : p.themeColor;
  const name = chosen && (p.favoriteColors.includes(chosen) || unlocked.includes(chosen)) ? chosen : p.favoriteColors[0] ?? null;
  if (!name) return { name: null, hex: null };
  return { name, hex: colorInfo(name)?.hex ?? STREAK_THEMES[name] ?? null };
}
