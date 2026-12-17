import { useId, type CSSProperties } from 'react';
import type { PatchId } from '../services/streak/streak';
import { cx } from '../lib/util';

/**
 * Embroidered patches ("écussons") that replace the series flame. Each patch is drawn in a 100×100 box
 * with three layers, like a real sew-on patch:
 *  1. the felt edge: the silhouette, wider and off-white, with frayed edges and a soft shadow;
 *  2. the black merrow border: the silhouette again, black, a little wider than the colours;
 *  3. the coloured satin regions, each with a thread texture (fine stitched lines at an angle).
 * "accent" in a colour means the user's theme colour (their favourite colour), so every collection
 * is a little bit theirs. Out = grey, waiting = faded, lit = full colour.
 */

type Fill = string; // a hex colour, or 'accent' / 'accent-dark' / 'accent-light'
interface Region { d: string; c: Fill; dir?: 'a' | 'b' | 'h' | 'none'; w?: number }
interface Line { d: string; c?: Fill; w?: number; under?: boolean }
export interface PatchArt {
  /** Silhouette pieces. `w` turns a piece into a stroke of that width (for thin shapes like needles). */
  outline: { d: string; w?: number }[];
  regions: Region[];
  /** Embroidered lines on top (black by default). */
  lines?: Line[];
}

const circ = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const ell = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
const heart = (x: number, y: number, s: number) =>
  `M${x} ${y + 8 * s}C${x - 9 * s} ${y + 2 * s} ${x - 9 * s} ${y - 6 * s} ${x - 4.5 * s} ${y - 6.5 * s}C${x - 2 * s} ${y - 6.8 * s} ${x} ${y - 5 * s} ${x} ${y - 3 * s}C${x} ${y - 5 * s} ${x + 2 * s} ${y - 6.8 * s} ${x + 4.5 * s} ${y - 6.5 * s}C${x + 9 * s} ${y - 6 * s} ${x + 9 * s} ${y + 2 * s} ${x} ${y + 8 * s}Z`;

const INK = '#1d1c21';
const WHITE = '#f7f5f0';
const sock = 'M31 10q0-4 4-4h25q4 0 4 4v46q0 5 5 6l12 3q11 3 10 15-1 13-13 13H48q-20 0-20-18 0-6 3-12Z';
const ghost = 'M22 52a28 28 0 0 1 56 0v30q-7 10-14 0-7 10-14 0-7 10-14 0-7 10-14 0Z';
const star = 'M50 10L62.3 37 91.8 40.4 70 60.5 75.9 89.6 50 75 24.1 89.6 30 60.5 8.2 40.4 37.7 37Z';
const bolt = 'M60 5L22 56h23l-9 39 44-55H56l12-35Z';
const gem = 'M30 16h40l18 22-38 54-38-54Z';

export const PATCH_ART: Record<PatchId, PatchArt> = {
  // Starter: a happy sock in the user's colour.
  chaussette: {
    outline: [{ d: sock }],
    regions: [
      { d: sock, c: 'accent' },
      { d: 'M31 10q0-4 4-4h25q4 0 4 4v13H31Z', c: WHITE, dir: 'h' },
      { d: 'M31 31h33v6H31Z', c: 'accent-dark', dir: 'h' },
      { d: 'M30 66q-3 6-2 12 0 14 15 15h5q0-17-18-27Z', c: WHITE },
      { d: 'M81 65q11 3 10 15-1 13-13 13h-2q-4-16 5-28Z', c: WHITE, dir: 'b' },
      { d: circ(39.5, 54, 3.4), c: '#ff9db3', dir: 'none', w: 0 },
      { d: circ(56.5, 54, 3.4), c: '#ff9db3', dir: 'none', w: 0 },
    ],
    lines: [
      { d: 'M38 10v11M44 10v11M50 10v11M56 10v11', c: '#cfcac0', w: 1.6 },
      { d: 'M41 46v1M55 46v1', w: 5 },
      { d: 'M43 54q5 5 10 0', w: 2.6 },
    ],
  },
  // 3 days: a sewing button, stitched with a thread in the user's colour.
  bouton: {
    outline: [{ d: circ(50, 50, 40) }],
    regions: [
      { d: circ(50, 50, 40), c: '#f2b632', dir: 'a' },
      { d: circ(50, 50, 29), c: '#e09a1d', dir: 'b' },
      { d: circ(40, 40, 5.5), c: INK, dir: 'none' },
      { d: circ(60, 40, 5.5), c: INK, dir: 'none' },
      { d: circ(40, 60, 5.5), c: INK, dir: 'none' },
      { d: circ(60, 60, 5.5), c: INK, dir: 'none' },
    ],
    lines: [
      { d: 'M40 40L60 60M60 40L40 60', w: 9 },
      { d: 'M40 40L60 60M60 40L40 60', c: 'accent', w: 5 },
      { d: 'M22 42a29 29 0 0 1 17-19', c: '#fff3cf', w: 3 },
    ],
  },
  // 7 days: a cool cactus in its pot, with sunglasses and a flower.
  cactus: {
    outline: [
      { d: 'M38 66V27a12 12 0 0 1 24 0v39Z' },
      { d: 'M38 50h-8a6 6 0 0 1-6-6V33a5 5 0 0 1 10 0v7h4Z' },
      { d: 'M62 42h4v-9a5 5 0 0 1 10 0v13a6 6 0 0 1-6 6h-8Z' },
      { d: 'M25 62h50v11h-4l-5 21H34l-5-21h-4Z' },
      { d: circ(50, 14, 7) },
    ],
    regions: [
      { d: 'M38 50h-8a6 6 0 0 1-6-6V33a5 5 0 0 1 10 0v7h4Z', c: '#46a352', dir: 'b' },
      { d: 'M62 42h4v-9a5 5 0 0 1 10 0v13a6 6 0 0 1-6 6h-8Z', c: '#46a352', dir: 'a' },
      { d: 'M38 66V27a12 12 0 0 1 24 0v39Z', c: '#46a352' },
      { d: 'M29 73h42l-5 21H34Z', c: '#c9663c', dir: 'h' },
      { d: 'M25 62h50v11H25Z', c: '#e07c4e', dir: 'h' },
      { d: circ(50, 14, 7), c: '#ff7aa8', dir: 'b' },
      { d: circ(50, 14, 2.6), c: '#ffd23f', dir: 'none' },
      { d: 'M39 30h10v6q0 4-5 4t-5-4Z', c: INK, dir: 'none' },
      { d: 'M51 30h10v6q0 4-5 4t-5-4Z', c: INK, dir: 'none' },
    ],
    lines: [
      { d: 'M38 31h24', w: 2.4 },
      { d: 'M41.5 32.5l2.5 2.5M53.5 32.5l2.5 2.5', c: '#ffffff', w: 1.5 },
      { d: 'M45 48q5 5 10 0', w: 2.6 },
      { d: 'M43 55v8M57 55v8M50 56v8', c: '#2e7c3a', w: 1.6 },
      { d: 'M29 41v-6M71 44v-9', c: '#2e7c3a', w: 1.6 },
    ],
  },
  // 14 days: a playing card in the user's colour, two hearts in the middle.
  carte: {
    outline: [{ d: 'M32 8h36a9 9 0 0 1 9 9v66a9 9 0 0 1-9 9H32a9 9 0 0 1-9-9V17a9 9 0 0 1 9-9Z' }],
    regions: [
      { d: 'M32 8h36a9 9 0 0 1 9 9v66a9 9 0 0 1-9 9H32a9 9 0 0 1-9-9V17a9 9 0 0 1 9-9Z', c: 'accent-light', dir: 'a', w: 0 },
      { d: heart(46, 49, 1.9), c: WHITE, dir: 'b' },
      { d: heart(55, 55, 1.9), c: 'accent-dark', dir: 'a' },
      { d: heart(34, 22, .8), c: WHITE, dir: 'none' },
      { d: heart(66, 80, .8), c: WHITE, dir: 'none' },
    ],
    lines: [
      { d: 'M33 12h34a6 6 0 0 1 6 6v64a6 6 0 0 1-6 6H33a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6Z', c: WHITE, w: 2.6 },
      { d: 'M50 22c16 0 19 14 19 28s-3 28-19 28-19-14-19-28 3-28 19-28Z', c: WHITE, w: 2.4 },
    ],
  },
  // 30 days: a cheeky ghost wearing a beanie in the user's colour.
  fantome: {
    outline: [{ d: ghost }, { d: circ(50, 15, 7) }],
    regions: [
      { d: ghost, c: WHITE, dir: 'a' },
      { d: 'M24 44a26 24 0 0 1 52 0Z', c: 'accent', dir: 'b' },
      { d: 'M22 39h56v10H22Z', c: 'accent-dark', dir: 'h' },
      { d: circ(50, 15, 7), c: 'accent-light', dir: 'a' },
      { d: ell(40, 61, 3.2, 5), c: INK, dir: 'none' },
      { d: ell(60, 61, 3.2, 5), c: INK, dir: 'none' },
      { d: 'M41 70q9 14 18 0Z', c: '#7e1b26', dir: 'none' },
      { d: 'M45 74q5-4 10 0 0 5-5 6-5-1-5-6Z', c: '#ef3b46', dir: 'none', w: 0 },
      { d: circ(33, 69, 3.4), c: '#ffb0c0', dir: 'none', w: 0 },
      { d: circ(67, 69, 3.4), c: '#ffb0c0', dir: 'none', w: 0 },
    ],
    lines: [{ d: 'M29 39v10M36 39v10M43 39v10M50 39v10M57 39v10M64 39v10M71 39v10', c: 'accent', w: 1.4 }],
  },
  // 60 days: a crowned skull over crossed sewing needles.
  pirate: {
    outline: [
      { d: 'M16 84L84 16M16 16L84 84', w: 12 },
      { d: 'M30 48a20 20 0 0 1 40 0q0 9-8 13v12H38V61q-8-4-8-13Z' },
      { d: 'M31 32l4-18 8 10 7-14 7 14 8-10 4 18Z' },
    ],
    regions: [
      { d: 'M16 84L84 16M16 16L84 84', c: 'none' },
      { d: 'M30 48a20 20 0 0 1 40 0q0 9-8 13v12H38V61q-8-4-8-13Z', c: WHITE, dir: 'a' },
      { d: 'M31 32l4-18 8 10 7-14 7 14 8-10 4 18Z', c: '#f2c230', dir: 'h' },
      { d: circ(42, 49, 5.5), c: INK, dir: 'none' },
      { d: circ(58, 49, 5.5), c: INK, dir: 'none' },
      { d: 'M50 55l3 5h-6Z', c: INK, dir: 'none' },
      { d: circ(50, 22, 2.4), c: 'accent', dir: 'none' },
    ],
    lines: [
      { d: 'M19 81L81 19M19 19L81 81', c: '#c9ccd4', w: 5, under: true },
      { d: 'M78 22l-2 2M22 22l2 2', c: INK, w: 2, under: true },
      { d: 'M38 66h24M44 61v12M50 61v12M56 61v12', w: 2 },
      { d: 'M31 32h38', w: 2.4 },
    ],
  },
  // 100 days: a golden star with a big smile.
  etoile: {
    outline: [{ d: star }],
    regions: [
      { d: star, c: '#ffc93c', dir: 'a' },
      { d: 'M50 22L57 38 73 41 61 52 62 60 50 55 38 60 39 52 27 41 43 38Z', c: '#ffe07a', dir: 'b', w: 0 },
      { d: ell(43, 53, 2.8, 4.4), c: INK, dir: 'none' },
      { d: ell(57, 53, 2.8, 4.4), c: INK, dir: 'none' },
      { d: circ(37, 61, 3), c: '#ff8f6b', dir: 'none', w: 0 },
      { d: circ(63, 61, 3), c: '#ff8f6b', dir: 'none', w: 0 },
    ],
    lines: [{ d: 'M44 62q6 6 12 0', w: 2.6 }],
  },
  // 200 days: a lightning bolt with a grin.
  eclair: {
    outline: [{ d: bolt }],
    regions: [
      { d: bolt, c: '#ffd23f', dir: 'a' },
      { d: 'M56 40h24L44 85l7-27Z', c: '#f5a623', dir: 'b', w: 0 },
      { d: ell(40, 48, 2.4, 3.8), c: INK, dir: 'none' },
      { d: ell(51, 48, 2.4, 3.8), c: INK, dir: 'none' },
    ],
    lines: [
      { d: 'M41 56q4 4 9 0', w: 2.4 },
      { d: 'M58 12l-6 9', c: '#fff6c9', w: 3 },
    ],
  },
  // 365 days: a diamond, one year of style.
  diamant: {
    outline: [{ d: gem }],
    regions: [
      { d: gem, c: '#7fd3ef', dir: 'a' },
      { d: 'M30 16h40l-8 22H38Z', c: '#c6f1ff', dir: 'h', w: 0 },
      { d: 'M12 38h26l12 54Z', c: '#4fb3dc', dir: 'b', w: 0 },
      { d: 'M62 38h26L50 92Z', c: '#a6e3f5', dir: 'a', w: 0 },
    ],
    lines: [
      { d: 'M12 38h76M30 16l8 22 12 54 12-54 8-22M38 38l12-22 12 22', w: 2.2 },
      { d: 'M33 21l3 7', c: '#ffffff', w: 2.4 },
    ],
  },
};

const tone = (c: Fill) =>
  c === 'accent' ? 'var(--accent)'
  : c === 'accent-dark' ? 'color-mix(in srgb, var(--accent) 70%, #000)'
  : c === 'accent-light' ? 'color-mix(in srgb, var(--accent) 62%, #fff)'
  : c;

/** One embroidered patch. `size` is its width in px. */
export function Patch({ id: patch = 'chaussette', size = 28, state = 'lit', pop = false, title }: {
  id?: PatchId; size?: number; state?: 'lit' | 'waiting' | 'out'; pop?: boolean; title?: string;
}) {
  const art = PATCH_ART[patch] ?? PATCH_ART.chaussette;
  const uid = useId().replace(/:/g, '');
  const pat = (dir: Region['dir']) => `url(#p${dir}${uid})`;
  const silhouette = (extra: number, color: string, filter?: string) => (
    <g filter={filter}>
      {art.outline.map((o, i) => o.w
        ? <path key={i} d={o.d} fill="none" stroke={color} strokeWidth={o.w + extra} strokeLinecap="round" />
        : <path key={i} d={o.d} fill={color} stroke={color} strokeWidth={extra} strokeLinejoin="round" />)}
    </g>
  );
  const stitches = (dir: 'a' | 'b' | 'h', rot: number) => (
    <pattern id={`p${dir}${uid}`} patternUnits="userSpaceOnUse" width="3" height="3" patternTransform={`rotate(${rot})`}>
      <rect width="3" height="1.25" fill="#fff" opacity=".16" />
      <rect y="1.9" width="3" height=".7" fill="#000" opacity=".12" />
    </pattern>
  );
  const line = (l: Line, i: number) => (
    <path key={i} d={l.d} fill="none" style={{ stroke: tone(l.c ?? INK) }} strokeWidth={l.w ?? 2.2} strokeLinecap="round" strokeLinejoin="round" />
  );
  const style = { '--patch-size': `${size}px` } as CSSProperties;
  return (
    <svg className={cx('patch', state, pop && 'pop')} style={style} width={size} height={size} viewBox="-6 -6 112 112"
      role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        {stitches('a', 38)}{stitches('b', -38)}{stitches('h', 90)}
        <filter id={`fr${uid}`} x="-20%" y="-20%" width="140%" height="145%">
          <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="2.6" />
          <feDropShadow dx="0" dy="2.2" stdDeviation="1.8" floodColor="#000" floodOpacity=".28" />
        </filter>
        <filter id={`th${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="1.1" />
        </filter>
      </defs>
      <g className="patch-body">
        {silhouette(11, WHITE, `url(#fr${uid})`)}
        <g filter={`url(#th${uid})`}>
          {silhouette(4.5, INK)}
          {art.lines?.filter((l) => l.under).map(line)}
          {art.regions.map((r, i) => r.c === 'none' ? null : (
            <g key={i}>
              <path d={r.d} style={{ fill: tone(r.c) }} stroke={INK} strokeWidth={r.w ?? 2.2} strokeLinejoin="round" />
              {r.dir !== 'none' && <path d={r.d} fill={pat(r.dir ?? 'a')} />}
            </g>
          ))}
          {art.lines?.filter((l) => !l.under).map(line)}
        </g>
      </g>
    </svg>
  );
}
