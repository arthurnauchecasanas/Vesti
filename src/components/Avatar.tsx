import { cx } from '../lib/util';

const TINTS = ['#c8553d', '#2a6f97', '#6a994e', '#9d4edd', '#e09f3e', '#33658a', '#b56576', '#3a7d44'];
/** Stable colour for someone without a photo (same name, same colour). */
export const tintOf = (s: string) => TINTS[[...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];

/**
 * Round profile picture: the photo when there is one, else the first letter of the name.
 * `tinted` colours the letter background (friends list); otherwise it follows the theme.
 */
export function Avatar({ src, name, size = 64, tinted, className }: { src?: string; name: string; size?: number; tinted?: boolean; className?: string }) {
  const letter = (name.trim() || 'V').charAt(0).toUpperCase();
  return (
    <span className={cx('avatar', src && 'has-photo', className)} aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42), ...(tinted && !src ? { background: tintOf(name || '?'), color: '#fff' } : {}) }}>
      {src ? <img src={src} alt="" draggable={false} /> : letter}
    </span>
  );
}
