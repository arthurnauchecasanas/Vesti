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

export function GarmentArt({ subtype, color, size = '100%' }: { subtype: Subtype; color: string; size?: number | string }) {
  const id = useId().replace(/:/g, '');
  const sh = SHAPES[subtype] ?? SHAPES.tshirt;
  const dark = luminance(color) < 0.32;
  const line = dark ? shade(color, 0.32) : shade(color, -0.32);
  const soft = dark ? shade(color, 0.18) : shade(color, -0.16);
  const soleColor = luminance(color) > 0.82 ? '#e4ddd1' : subtype === 'sneakers' ? '#f4f0e8' : '#2b2420';
  const ground = sh.ground ?? 190;
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-hidden="true" style={{ color, display: 'block' }}>
      <defs>
        <linearGradient id={`v${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".28" />
          <stop offset=".45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".16" />
        </linearGradient>
        <filter id={`b${id}`} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="4" /></filter>
      </defs>
      <ellipse cx="100" cy={ground} rx="62" ry="5" fill="#3a2a1c" opacity=".14" filter={`url(#b${id})`} />
      {sh.under?.map((d, i) => <g key={'u' + i}><path d={d} fill={shade(color, dark ? 0.08 : -0.1)} /><path d={d} fill={`url(#v${id})`} /></g>)}
      {sh.sole && <path d={sh.sole} fill={soleColor} stroke={shade(soleColor.startsWith('#') ? soleColor : '#888888', -0.15)} strokeWidth="0.8" />}
      {sh.body.map((d, i) => <g key={i}><path d={d} fill={color} /><path d={d} fill={`url(#v${id})`} /><path d={d} fill="none" stroke={line} strokeOpacity=".35" strokeWidth="1" /></g>)}
      <g strokeLinecap="round" strokeLinejoin="round">{sh.details(line, soft)}</g>
    </svg>
  );
}
