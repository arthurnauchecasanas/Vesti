/**
 * Flat-lay illustrations for garments without a photo (demo wardrobe, manual entries).
 * Each subtype is a small hand-drawn SVG tinted with the garment colour.
 */
import { useId, type ReactNode } from 'react';
import type { Subtype } from '../domain/types';

function hexToRgb(hex: string) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function shade(hex: string, amt: number) {
  const [r, g, b] = hexToRgb(hex);
  const f = (c: number) => Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
export const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

type Shape = { body: string[]; under?: string[]; sole?: string; details: (line: string, soft: string) => ReactNode; ground?: number };

const TOP_LONG = 'M72 36 L88 30 Q100 40 112 30 L128 36 Q148 42 152 62 L164 150 L148 154 L138 84 L138 168 Q100 172 62 168 L62 84 L52 154 L36 150 L48 62 Q52 42 72 36 Z';
const TEE = 'M70 38 L88 30 Q100 42 112 30 L130 38 L160 60 L149 84 L136 77 L136 168 Q100 172 64 168 L64 77 L51 84 L40 60 Z';
const TROUSERS = 'M68 22 L132 22 L139 178 L107 178 L100 76 L93 178 L61 178 Z';

const SHAPES: Record<Subtype, Shape> = {
  tshirt: {
    body: [TEE],
    details: (l, s) => (<>
      <path d="M88 30 Q100 46 112 30" stroke={l} strokeWidth="2.4" fill="none" />
      <path d="M64 77 L68 42 M136 77 L132 42" stroke={s} strokeWidth="1.2" fill="none" />
      <path d="M64 161 Q100 165 136 161" stroke={s} strokeWidth="1.2" fill="none" />
    </>),
  },
  polo: {
    body: [TEE],
    details: (l, s) => (<>
      <path d="M88 30 L100 44 L93 50 L84 34 Z M112 30 L100 44 L107 50 L116 34 Z" fill={s} stroke={l} strokeWidth="1.2" />
      <path d="M100 44 L100 72" stroke={l} strokeWidth="1.4" />
      <circle cx="100" cy="54" r="2" fill={l} /><circle cx="100" cy="66" r="2" fill={l} />
      <path d="M64 161 Q100 165 136 161" stroke={s} strokeWidth="1.2" fill="none" />
    </>),
  },
  longsleeve: {
    body: [TOP_LONG],
    details: (l, s) => (<>
      <path d="M88 30 Q100 44 112 30" stroke={l} strokeWidth="2.2" fill="none" />
      <path d="M62 84 L66 46 M138 84 L134 46" stroke={s} strokeWidth="1.2" fill="none" />
      {[70, 80, 90, 100, 110, 120, 130].map((x) => <path key={x} d={`M${x} 60 L${x} 160`} stroke={s} strokeWidth="0.8" opacity=".5" />)}
    </>),
  },
  knit: {
    body: [TOP_LONG],
    details: (l, s) => (<>
      <path d="M86 30 Q100 48 114 30 M90 32 Q100 42 110 32" stroke={l} strokeWidth="2" fill="none" />
      <path d="M62 158 Q100 162 138 158" stroke={l} strokeWidth="1.6" fill="none" />
      {[66, 74, 82, 90, 98, 106, 114, 122, 130].map((x) => <path key={x} d={`M${x} 160 L${x} 168`} stroke={s} strokeWidth="1.2" />)}
      <path d="M38 141 L52 145 M162 141 L148 145" stroke={l} strokeWidth="1.6" />
      <path d="M100 56 L100 150 M86 58 Q82 100 86 150 M114 58 Q118 100 114 150" stroke={s} strokeWidth="1" fill="none" opacity=".7" />
    </>),
  },
  shirt: {
    body: [TOP_LONG],
    details: (l, s) => (<>
      <path d="M88 30 L100 46 L93 53 L82 35 Z M112 30 L100 46 L107 53 L118 35 Z" fill={s} stroke={l} strokeWidth="1.2" />
      <path d="M100 46 L100 170" stroke={l} strokeWidth="1.4" />
      {[64, 84, 104, 124, 144].map((y) => <circle key={y} cx="103.5" cy={y} r="1.9" fill={l} />)}
      <path d="M112 74 L130 74 L130 92 Q121 96 112 92 Z" fill="none" stroke={s} strokeWidth="1.2" />
      <path d="M36 140 L52 144 M164 140 L148 144" stroke={l} strokeWidth="1.4" />
    </>),
  },
  hoodie: {
    under: ['M80 36 Q78 10 100 10 Q122 10 120 36 Z'],
    body: [TOP_LONG],
    details: (l, s) => (<>
      <path d="M82 34 Q100 52 118 34" stroke={l} strokeWidth="2.2" fill="none" />
      <path d="M94 44 L92 70 M106 44 L108 70" stroke={l} strokeWidth="1.6" />
      <path d="M74 118 L126 118 L134 150 L66 150 Z" fill="none" stroke={s} strokeWidth="1.4" />
      <path d="M62 158 Q100 162 138 158" stroke={l} strokeWidth="1.4" fill="none" />
    </>),
  },
  trousers: {
    body: [TROUSERS],
    details: (l, s) => (<>
      <path d="M68 32 L132 32" stroke={l} strokeWidth="1.6" />
      <path d="M100 32 L100 74" stroke={l} strokeWidth="1.2" />
      <path d="M71 40 Q80 54 86 40 M129 40 Q120 54 114 40" stroke={s} strokeWidth="1.2" fill="none" />
      <path d="M78 42 L76 176 M122 42 L124 176" stroke={s} strokeWidth="1" opacity=".8" />
      <path d="M84 32 L84 22 M116 32 L116 22" stroke={s} strokeWidth="1.2" />
    </>),
  },
  jeans: {
    body: [TROUSERS],
    details: (l, s) => (<>
      <path d="M68 32 L132 32" stroke={l} strokeWidth="1.6" />
      <path d="M100 32 L100 66 Q98 72 92 68" stroke="#d9a441" strokeWidth="1.1" fill="none" strokeDasharray="2.5 2" />
      <path d="M70 38 Q82 56 90 38 M130 38 Q118 56 110 38" stroke="#d9a441" strokeWidth="1.1" fill="none" strokeDasharray="2.5 2" />
      <path d="M63 170 L91 170 M109 170 L137 170" stroke="#d9a441" strokeWidth="1" strokeDasharray="2.5 2" />
      <circle cx="100" cy="27" r="2.4" fill="#c9a35a" />
      <path d="M76 80 Q80 120 78 160 M124 80 Q120 120 122 160" stroke={s} strokeWidth="1" opacity=".6" fill="none" />
    </>),
  },
  shorts: {
    body: ['M64 52 L136 52 L142 132 L106 136 L100 94 L94 136 L58 132 Z'],
    details: (l, s) => (<>
      <path d="M64 62 L136 62" stroke={l} strokeWidth="1.6" />
      <path d="M100 62 L100 92" stroke={l} strokeWidth="1.2" />
      <path d="M67 70 Q76 82 84 70 M133 70 Q124 82 116 70" stroke={s} strokeWidth="1.2" fill="none" />
      <path d="M59 124 L94 128 M106 128 L141 124" stroke={s} strokeWidth="1" />
    </>),
  },
  skirt: {
    body: ['M74 40 L126 40 L148 162 Q100 170 52 162 Z'],
    details: (l, s) => (<>
      <path d="M74 50 L126 50" stroke={l} strokeWidth="1.6" />
      <path d="M88 52 L76 162 M100 52 L100 166 M112 52 L124 162" stroke={s} strokeWidth="1" />
    </>),
  },
  sneakers: {
    body: ['M34 130 Q33 104 56 100 L84 92 Q96 80 110 86 L127 104 Q157 106 168 120 Q172 128 168 134 L34 134 Z'],
    sole: 'M30 132 L172 132 Q175 146 163 148 L39 148 Q27 146 30 132 Z',
    details: (l, s) => (<>
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M${90 + i * 8} ${92 + i * 4} L${100 + i * 8} ${98 + i * 4}`} stroke={l} strokeWidth="1.8" strokeLinecap="round" />)}
      <path d="M140 112 Q150 124 169 126" stroke={s} strokeWidth="1.2" fill="none" />
      <path d="M58 108 Q80 120 118 118" stroke={s} strokeWidth="1.2" fill="none" />
      <path d="M36 116 L46 104" stroke={s} strokeWidth="1.2" />
    </>),
    ground: 150,
  },
  boots: {
    body: ['M60 42 L92 42 L95 102 Q130 104 160 117 Q171 126 167 136 L50 136 Q47 118 55 98 Z'],
    sole: 'M48 134 L169 134 Q171 144 162 146 L54 146 Q46 144 48 134 Z',
    details: (l, s) => (<>
      <path d="M82 48 L90 100 L70 100 Z" fill={s} opacity=".55" />
      <path d="M86 42 Q90 30 94 42" stroke={l} strokeWidth="2" fill="none" />
      <path d="M95 106 Q90 120 100 134" stroke={s} strokeWidth="1.2" fill="none" />
    </>),
    ground: 148,
  },
  loafers: {
    body: ['M34 128 Q36 108 62 104 L118 102 Q156 106 168 122 Q172 130 166 136 L34 136 Z'],
    sole: 'M30 134 L169 134 Q171 144 162 145 L36 145 Q28 144 30 134 Z',
    details: (l, s) => (<>
      <path d="M96 106 Q122 102 140 112 Q124 120 100 118 Z" fill={s} opacity=".6" stroke={l} strokeWidth="1.2" />
      <path d="M108 112 L128 111" stroke={l} strokeWidth="1.6" />
      <path d="M62 104 Q80 114 96 106" stroke={s} strokeWidth="1.2" fill="none" />
    </>),
    ground: 147,
  },
  derbies: {
    body: ['M34 128 Q36 104 64 100 L112 96 Q154 104 168 122 Q172 130 166 136 L34 136 Z'],
    sole: 'M30 134 L169 134 Q171 144 162 145 L36 145 Q28 144 30 134 Z',
    details: (l, s) => (<>
      <path d="M86 100 L128 104 L120 118 L90 116 Z" fill="none" stroke={s} strokeWidth="1.2" />
      {[0, 1, 2].map((i) => <path key={i} d={`M${94 + i * 10} 104 L${100 + i * 10} 114`} stroke={l} strokeWidth="1.6" />)}
    </>),
    ground: 147,
  },
  coat: {
    body: ['M70 20 L88 16 L100 40 L112 16 L130 20 Q150 26 154 50 L166 172 L150 174 L142 82 L142 186 L58 186 L58 82 L50 174 L34 172 L46 50 Q50 26 70 20 Z'],
    details: (l, s) => (<>
      <path d="M88 16 L100 40 L94 92 L78 30 Z M112 16 L100 40 L106 92 L122 30 Z" fill={s} opacity=".55" stroke={l} strokeWidth="1.2" />
      <path d="M100 92 L100 186" stroke={l} strokeWidth="1.2" />
      <circle cx="108" cy="110" r="2.6" fill={l} /><circle cx="108" cy="140" r="2.6" fill={l} />
      <path d="M66 140 L84 136 M134 136 L116 140" stroke={s} strokeWidth="1.4" />
    </>),
  },
  jacket: {
    body: ['M70 30 L88 26 L100 38 L112 26 L130 30 Q150 36 154 58 L164 148 L148 150 L140 88 L140 156 L60 156 L60 88 L52 150 L36 148 L46 58 Q50 36 70 30 Z'],
    details: (l, s) => (<>
      <path d="M82 26 L100 40 L118 26 L124 36 L100 50 L76 36 Z" fill={s} opacity=".5" stroke={l} strokeWidth="1.2" />
      <path d="M100 50 L100 156" stroke={l} strokeWidth="1.2" />
      {[64, 88, 112, 136].map((y) => <circle key={y} cx="104" cy={y} r="2.2" fill="#c9a35a" />)}
      <path d="M70 70 L92 70 L92 88 L70 88 Z M108 70 L130 70 L130 88 L108 88 Z" fill="none" stroke={s} strokeWidth="1.2" />
      <path d="M60 144 L140 144" stroke={s} strokeWidth="1.4" />
    </>),
  },
  blazer: {
    body: ['M70 26 L88 22 L100 44 L112 22 L130 26 Q150 32 154 54 L164 164 L148 166 L140 86 L140 170 L60 170 L60 86 L52 166 L36 164 L46 54 Q50 32 70 26 Z'],
    details: (l, s) => (<>
      <path d="M88 22 L100 44 L96 108 L80 50 L86 44 L78 34 Z M112 22 L100 44 L104 108 L120 50 L114 44 L122 34 Z" fill={s} opacity=".55" stroke={l} strokeWidth="1.2" />
      <circle cx="92" cy="118" r="2.4" fill={l} /><circle cx="108" cy="118" r="2.4" fill={l} />
      <circle cx="92" cy="136" r="2.4" fill={l} /><circle cx="108" cy="136" r="2.4" fill={l} />
      <path d="M66 140 L86 138 M114 138 L134 140 M116 74 L130 72" stroke={l} strokeWidth="1.4" />
    </>),
  },
  puffer: {
    body: ['M68 30 Q100 22 132 30 Q156 38 158 64 L166 150 Q158 156 146 152 L142 96 L142 166 Q100 174 58 166 L58 96 L54 152 Q42 156 34 150 L42 64 Q44 38 68 30 Z'],
    details: (l, s) => (<>
      <path d="M84 28 Q100 40 116 28 L116 20 Q100 14 84 20 Z" fill={s} stroke={l} strokeWidth="1.2" />
      <path d="M100 32 L100 170" stroke={l} strokeWidth="1.4" />
      {[56, 80, 104, 128, 152].map((y) => <path key={y} d={`M58 ${y} Q100 ${y + 6} 142 ${y}`} stroke={s} strokeWidth="1.4" fill="none" />)}
      {[80, 108, 136].map((y) => <path key={y} d={`M44 ${y} L56 ${y + 2} M156 ${y} L144 ${y + 2}`} stroke={s} strokeWidth="1.2" />)}
    </>),
  },
  bag: {
    body: ['M52 80 L148 80 L158 170 Q100 176 42 170 Z'],
    details: (l, s) => (<>
      <path d="M76 80 Q74 34 100 34 Q126 34 124 80" stroke="currentColor" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M52 92 L148 92" stroke={s} strokeWidth="1.2" />
      <path d="M58 86 L150 86" stroke={l} strokeWidth="0.8" strokeDasharray="3 2" opacity=".6" />
    </>),
  },
  cap: {
    body: ['M50 122 Q52 66 104 64 Q148 66 150 122 Z', 'M98 120 L172 116 Q178 132 150 136 L98 132 Z'],
    details: (l, s) => (<>
      <circle cx="102" cy="64" r="4" fill={l} />
      <path d="M102 66 Q90 92 92 122 M102 66 Q122 92 124 120" stroke={s} strokeWidth="1.2" fill="none" />
      <path d="M52 112 Q100 104 150 112" stroke={s} strokeWidth="1" fill="none" />
    </>),
    ground: 140,
  },
  beanie: {
    body: ['M54 142 Q50 58 100 56 Q150 58 146 142 Z'],
    details: (l, s) => (<>
      <path d="M52 112 Q100 104 148 112" stroke={l} strokeWidth="1.8" fill="none" />
      {[62, 72, 82, 92, 102, 112, 122, 132, 140].map((x) => <path key={x} d={`M${x} ${x < 100 ? 112 - (100 - x) * 0.05 : 110} L${x} 140`} stroke={s} strokeWidth="1.2" />)}
      {[76, 88, 100, 112, 124].map((x) => <path key={x} d={`M${x} 72 Q${x} 90 ${x} 104`} stroke={s} strokeWidth="0.8" opacity=".6" fill="none" />)}
    </>),
    ground: 146,
  },
  scarf: {
    body: ['M66 26 L112 26 L106 118 L122 178 L94 182 L82 120 Z', 'M112 26 L134 26 L138 150 L114 152 L112 70 Z'],
    details: (l, s) => (<>
      {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${96 + i * 4.5} ${181 - i * 0.6} L${96 + i * 4.5} 190`} stroke="currentColor" strokeWidth="1.6" />)}
      {[0, 1, 2, 3, 4].map((i) => <path key={'b' + i} d={`M${116 + i * 5} 151 L${116 + i * 5} 160`} stroke="currentColor" strokeWidth="1.6" />)}
      <path d="M70 50 L110 50 M74 80 L108 80" stroke={s} strokeWidth="1" />
      <path d="M82 120 Q96 112 106 118" stroke={l} strokeWidth="1.2" fill="none" />
    </>),
  },
  watch: {
    under: ['M86 24 L114 24 L114 176 L86 176 Z'],
    body: [],
    details: (l, s) => (<>
      <path d="M86 24 L114 24 L114 176 L86 176 Z" fill="#6e4f37" />
      {[44, 56, 144, 156].map((y) => <circle key={y} cx="100" cy={y} r="1.6" fill="#3b2a1e" />)}
      <circle cx="100" cy="100" r="34" fill="#cfcac0" stroke="#a8a297" strokeWidth="2" />
      <circle cx="100" cy="100" r="28" fill="currentColor" />
      {Array.from({ length: 12 }).map((_, i) => { const a = (i / 12) * Math.PI * 2; return <path key={i} d={`M${100 + Math.sin(a) * 23} ${100 - Math.cos(a) * 23} L${100 + Math.sin(a) * 26} ${100 - Math.cos(a) * 26}`} stroke={l} strokeWidth="1.4" />; })}
      <path d="M100 100 L100 82 M100 100 L112 106" stroke="#2a2522" strokeWidth="2" strokeLinecap="round" />
      <rect x="133" y="96" width="5" height="8" rx="1.5" fill="#a8a297" />
      <path d="M0 0" stroke={s} />
    </>),
  },
  belt: {
    body: ['M20 92 L180 92 Q184 100 180 108 L20 108 Z'],
    details: (l, s) => (<>
      <rect x="38" y="86" width="26" height="28" rx="4" fill="none" stroke="#b9a37a" strokeWidth="4" />
      <path d="M51 86 L51 100" stroke="#b9a37a" strokeWidth="3" />
      {[100, 116, 132, 148].map((x) => <circle key={x} cx={x} cy="100" r="2" fill={l} />)}
      <path d="M20 95 L180 95 M20 105 L180 105" stroke={s} strokeWidth="0.8" strokeDasharray="3 2" />
    </>),
    ground: 120,
  },
  sunglasses: {
    body: ['M30 90 Q30 80 42 80 L86 80 Q94 80 92 92 L88 112 Q84 126 66 126 L50 126 Q34 126 32 110 Z', 'M170 90 Q170 80 158 80 L114 80 Q106 80 108 92 L112 112 Q116 126 134 126 L150 126 Q166 126 168 110 Z'],
    details: (l) => (<path d="M92 88 Q100 80 108 88" stroke={l} strokeWidth="4" fill="none" />),
    ground: 136,
  },
};

/** Creases (shadow) and raised folds (light), drawn soft and clipped to the garment. */
const TOP_FOLDS = { dark: 'M66 82 Q72 96 69 116 M134 82 Q128 96 131 116 M70 146 Q84 152 98 148 M108 152 Q120 147 130 150', light: 'M84 60 Q90 100 86 150 M116 64 Q112 104 118 146' };
const LONG_FOLDS = { dark: TOP_FOLDS.dark + ' M48 92 Q55 100 52 112 M152 92 Q145 100 148 112 M42 128 Q48 134 46 142 M158 128 Q152 134 154 142', light: TOP_FOLDS.light + ' M50 72 Q56 100 50 140 M150 72 Q144 100 150 140' };
const LEG_FOLDS = { dark: 'M96 74 Q90 96 92 118 M104 74 Q110 96 108 118 M68 112 Q76 118 88 114 M112 114 Q124 118 132 112 M66 152 Q76 156 86 152 M114 152 Q124 156 134 152', light: 'M74 50 Q80 110 76 170 M126 50 Q120 110 124 170' };
const FOLDS: Partial<Record<Subtype, { dark: string; light: string }>> = {
  tshirt: TOP_FOLDS, polo: TOP_FOLDS, longsleeve: LONG_FOLDS, knit: LONG_FOLDS, shirt: LONG_FOLDS, hoodie: LONG_FOLDS,
  trousers: LEG_FOLDS, jeans: LEG_FOLDS,
  shorts: { dark: 'M96 66 Q92 84 94 100 M104 66 Q108 84 106 100 M64 110 Q76 114 88 110', light: 'M74 66 Q78 100 72 128 M126 66 Q122 100 128 128' },
  skirt: { dark: 'M90 60 Q84 110 74 160 M110 60 Q116 110 126 160', light: 'M100 60 Q100 110 100 164' },
  coat: { dark: 'M62 96 Q66 140 62 182 M138 96 Q134 140 138 182 M48 96 Q55 104 52 120 M152 96 Q145 104 148 120 M84 120 Q90 150 86 184', light: 'M74 60 Q80 120 76 184 M126 60 Q120 120 124 184' },
  jacket: { dark: 'M64 96 Q68 124 64 152 M136 96 Q132 124 136 152 M48 96 Q55 104 52 120 M152 96 Q145 104 148 120', light: 'M80 56 Q84 100 80 150 M120 56 Q116 100 120 150' },
  blazer: { dark: 'M64 96 Q68 130 64 166 M136 96 Q132 130 136 166 M48 96 Q55 104 52 120 M152 96 Q145 104 148 120', light: 'M80 60 Q84 110 80 166 M120 60 Q116 110 120 166' },
  puffer: { dark: 'M60 70 Q100 76 140 70 M60 94 Q100 100 140 94 M60 118 Q100 124 140 118 M60 142 Q100 148 140 142', light: 'M60 62 Q100 66 140 62 M60 86 Q100 90 140 86 M60 110 Q100 114 140 110 M60 134 Q100 138 140 134 M60 158 Q100 162 140 158' },
  sneakers: { dark: 'M60 124 Q100 128 160 126', light: 'M60 104 Q90 96 120 96 M130 108 Q150 110 164 120' },
  boots: { dark: 'M64 60 Q66 90 62 120', light: 'M70 48 Q74 80 70 116 M110 108 Q140 112 160 122' },
  loafers: { dark: 'M50 126 Q100 130 160 128', light: 'M60 110 Q100 104 140 108' },
  derbies: { dark: 'M50 126 Q100 130 160 128', light: 'M60 108 Q100 100 140 106' },
  beanie: { dark: 'M60 110 Q100 116 140 110', light: 'M80 64 Q74 90 78 104' },
  cap: { dark: 'M58 116 Q100 112 146 116', light: 'M80 74 Q70 92 72 110' },
  scarf: { dark: 'M86 60 Q90 90 88 118 M120 40 Q124 90 122 140', light: 'M76 40 Q80 80 78 110' },
  bag: { dark: 'M60 150 Q100 156 150 150 M70 96 Q74 130 68 164', light: 'M120 96 Q126 130 122 166' },
};

type Texture = 'twill' | 'rib' | 'waffle' | 'oxford' | 'quilt' | 'mesh' | 'leather' | 'suede' | 'wool' | 'cotton' | 'none';

function textureFor(subtype: Subtype, material = ''): Texture {
  const m = material.toLowerCase();
  if (subtype === 'watch' || subtype === 'sunglasses') return 'none';
  if (m.includes('denim') || m.includes('jean') || subtype === 'jeans') return 'twill';
  if (m.includes('cuir') || m.includes('vernis')) return 'leather';
  if (m.includes('daim') || m.includes('nubuck') || m.includes('velours')) return 'suede';
  if (m.includes('mesh') || m.includes('maille filet')) return 'mesh';
  if (subtype === 'puffer' || m.includes('nylon') || m.includes('polyester')) return 'quilt';
  if (subtype === 'knit' || subtype === 'beanie' || subtype === 'scarf' || m.includes('cachemire') || m.includes('mérinos')) return 'rib';
  if (subtype === 'longsleeve') return 'waffle';
  if (subtype === 'shirt') return 'oxford';
  if (m.includes('laine') || m.includes('flanelle') || m.includes('tweed') || m.includes('molleton')) return 'wool';
  return 'cotton';
}

/** Grain shared by every illustration: one small noise tile, rendered once. */
let grainUrl: string | null | undefined;
function grain(): string | null {
  if (grainUrl !== undefined) return grainUrl;
  grainUrl = null;
  try {
    const n = 96, c = document.createElement('canvas');
    c.width = c.height = n;
    const ctx = c.getContext('2d');
    if (ctx) {
      const img = ctx.createImageData(n, n);
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < n * n; i++) {
        const v = 128 + (rnd() - 0.5) * 150;
        img.data.set([v, v, v, 255], i * 4);
      }
      ctx.putImageData(img, 0, 0);
      grainUrl = c.toDataURL('image/png');
    }
  } catch { /* no canvas: plain fabric */ }
  return grainUrl;
}

const GRAIN_STRENGTH: Record<Texture, number> = { twill: .14, rib: .08, waffle: .06, oxford: .06, quilt: .04, mesh: .06, leather: .03, suede: .2, wool: .16, cotton: .07, none: 0 };

function Weave({ id, t, line }: { id: string; t: Texture; line: string }) {
  const p = (w: number, h: number, body: ReactNode, rotate = 0) => (
    <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse" patternTransform={rotate ? `rotate(${rotate})` : undefined}>{body}</pattern>
  );
  switch (t) {
    case 'twill': return p(3, 3, <><path d="M0 3 L3 0" stroke="#fff" strokeOpacity=".22" strokeWidth=".7" /><path d="M-1 1 L1 -1 M2 4 L4 2" stroke="#000" strokeOpacity=".12" strokeWidth=".5" /></>);
    case 'rib': return p(4, 5, <path d="M0 0 L2 2.6 L4 0 M0 2.5 L2 5.1 L4 2.5" stroke={line} strokeOpacity=".32" strokeWidth=".55" fill="none" />);
    case 'waffle': return p(4, 4, <path d="M0 .5 H4 M.5 0 V4" stroke={line} strokeOpacity=".14" strokeWidth=".6" />);
    case 'oxford': return p(2, 2, <path d="M0 .5 H2 M.5 0 V2" stroke="#fff" strokeOpacity=".16" strokeWidth=".45" />);
    case 'mesh': return p(3, 3, <circle cx="1.5" cy="1.5" r=".7" fill="#000" fillOpacity=".18" />);
    case 'cotton': return p(2.4, 2.4, <path d="M0 1.2 H2.4" stroke="#000" strokeOpacity=".05" strokeWidth=".5" />);
    default: return null;
  }
}

export function GarmentArt({ subtype, color, material, size = '100%' }: { subtype: Subtype; color: string; material?: string; size?: number | string }) {
  const id = useId().replace(/:/g, '');
  const sh = SHAPES[subtype] ?? SHAPES.tshirt;
  const lum = luminance(color);
  const dark = lum < 0.32;
  const line = dark ? shade(color, 0.32) : shade(color, -0.32);
  const soft = dark ? shade(color, 0.18) : shade(color, -0.16);
  const soleColor = lum > 0.82 ? '#e4ddd1' : subtype === 'sneakers' ? '#f4f0e8' : '#2b2420';
  const isFlat = sh.ground === undefined; // clothes laid flat (shadow all around) vs objects standing (ground shadow)
  const ground = sh.ground ?? 190;
  const tex = textureFor(subtype, material);
  const g = tex === 'none' ? null : grain();
  const folds = FOLDS[subtype];
  const all = [...(sh.under ?? []), ...sh.body].join(' ');
  const hasWeave = !['quilt', 'leather', 'suede', 'wool', 'none'].includes(tex);
  // Shadows read on dark fabric too: deepen them less, lift highlights more.
  const shadowOp = dark ? .45 : .3;
  const lightOp = dark ? .1 : .38;
  const deep = dark ? '#000' : shade(color, -0.42);
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-hidden="true" style={{ color, display: 'block' }}>
      <defs>
        <linearGradient id={`v${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={dark ? .14 : .26} />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".2" />
        </linearGradient>
        <radialGradient id={`s${id}`} cx=".36" cy=".26" r=".6">
          <stop offset="0" stopColor="#fff" stopOpacity={tex === 'leather' || tex === 'quilt' ? (dark ? .3 : .45) : dark ? .1 : .18} />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`c${id}`}><path d={all} /></clipPath>
        <filter id={`b${id}`} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="4" /></filter>
        <filter id={`f${id}`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3.2" /></filter>
        <filter id={`e${id}`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5" /></filter>
        <filter id={`d${id}`} x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2.5" stdDeviation="2.6" floodColor="#2a1f14" floodOpacity=".26" /></filter>
        {g && <pattern id={`g${id}`} width="48" height="48" patternUnits="userSpaceOnUse"><image href={g} width="48" height="48" /></pattern>}
        {hasWeave && <Weave id={`w${id}`} t={tex} line={line} />}
      </defs>
      {!isFlat && <ellipse cx="100" cy={ground} rx="62" ry="5" fill="#3a2a1c" opacity=".2" filter={`url(#b${id})`} />}
      <g filter={isFlat ? `url(#d${id})` : undefined}>
        {sh.under?.map((d, i) => <path key={'u' + i} d={d} fill={shade(color, dark ? 0.08 : -0.12)} />)}
        {sh.sole && <path d={sh.sole} fill={soleColor} stroke={shade(soleColor.startsWith('#') ? soleColor : '#888888', -0.2)} strokeWidth="0.8" />}
        {sh.body.map((d, i) => <path key={i} d={d} fill={color} />)}
      </g>
      {sh.sole && <path d={sh.sole} fill="none" stroke="#000" strokeOpacity=".12" strokeWidth="1" strokeDasharray="1 2.5" transform="translate(0 -3)" />}
      <g clipPath={`url(#c${id})`}>
        {hasWeave && <rect width="200" height="200" fill={`url(#w${id})`} />}
        {g && <rect width="200" height="200" fill={`url(#g${id})`} opacity={GRAIN_STRENGTH[tex]} style={{ mixBlendMode: 'overlay' }} />}
        {tex === 'quilt' && <rect width="200" height="200" fill={`url(#v${id})`} />}
        <rect width="200" height="200" fill={`url(#v${id})`} />
        <rect width="200" height="200" fill={`url(#s${id})`} />
        {folds && <path d={folds.dark} stroke={deep} strokeOpacity={shadowOp} strokeWidth="4.5" fill="none" strokeLinecap="round" filter={`url(#f${id})`} />}
        {folds && <path d={folds.light} stroke="#fff" strokeOpacity={lightOp} strokeWidth="8" fill="none" strokeLinecap="round" filter={`url(#e${id})`} />}
        {/* Volume: the fabric darkens where it turns away at the edges. */}
        <path d={all} stroke={deep} strokeOpacity={dark ? .4 : .3} strokeWidth="10" fill="none" filter={`url(#e${id})`} />
      </g>
      {sh.body.map((d, i) => <path key={'o' + i} d={d} fill="none" stroke={line} strokeOpacity=".4" strokeWidth=".9" />)}
      <g strokeLinecap="round" strokeLinejoin="round">{sh.details(line, soft)}</g>
    </svg>
  );
}
