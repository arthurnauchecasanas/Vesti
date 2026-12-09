/**
 * Builds the whole app palette from one colour (the user's favourite).
 * Soft UI: one lightly tinted ground shared by every surface, relief from shadows.
 * A chromatic favourite becomes a vivid, saturated accent that leads the buttons,
 * the active states, the progress bars and the scanner card.
 */
const DEFAULT = {
  '--bg': '#e8e9ed', '--paper': '#e8e9ed', '--cream': '#e1e2e7', '--sand': '#d3d5dc', '--linen': '#e4e5ea',
  '--look2': '#e4e5ea', '--taupe': '#9a9ca6', '--brown': '#2f6fdf', '--ink': '#23252c', '--ink-2': '#4a4d57',
  '--muted': '#717480', '--line': '#d6d8de', '--stage': '#e8e9ed', '--accent-soft': '#a9c3f2',
  '--btn': 'color-mix(in srgb, #23252c 64%, #e8e9ed)', '--on-btn': '#ffffff',
};
type Vars = typeof DEFAULT;

function hsl(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return { h, s, l };
}
const c = (h: number, s: number, l: number) => `hsl(${h.toFixed(1)} ${(Math.min(1, s) * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%)`;

/** Relative luminance (WCAG) of an HSL colour. */
function lum(h: number, s: number, l: number) {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(f(0)) + 0.7152 * lin(f(8)) + 0.0722 * lin(f(4));
}

export function paletteFor(hex: string | null): Vars {
  if (!hex) return DEFAULT;
  const { h, s, l } = hsl(hex);
  const vivid = s > 0.12;
  // Grounds: a clear tint of the colour, light enough for the soft shadows to read.
  const G = vivid ? Math.min(0.55, s * 0.5 + 0.15) : s * 0.3;
  const bg = c(h, G, 0.905);
  // Accent used as text and thin marks: as saturated as possible, dark enough to read on the ground.
  const AS = vivid ? Math.max(0.85, s) : 0;
  let al = vivid ? 0.52 : Math.min(Math.max(l, 0.3), 0.42);
  while (vivid && al > 0.28 && lum(h, AS, al) > 0.2) al -= 0.02;
  // Big filled surfaces (buttons, scanner card): the colour at full brightness.
  const bl = vivid ? Math.min(Math.max(l, 0.48), 0.58) : 0.42;
  const btn = vivid ? c(h, Math.max(0.9, s), bl) : c(h, s * 0.3, Math.min(Math.max(l * 0.9, 0.22), 0.4));
  const onBtn = vivid && lum(h, Math.max(0.9, s), bl) > 0.36 ? c(h, 0.6, 0.14) : '#ffffff';
  return {
    '--bg': bg,
    '--paper': bg,
    '--cream': c(h, G, 0.88),
    '--linen': c(h, G, 0.895),
    '--look2': c(h, G, 0.895),
    '--sand': c(h, G, 0.8),
    '--line': c(h, G * 0.8, 0.83),
    '--stage': bg,
    '--taupe': c(h, G * 0.5, 0.58),
    '--muted': c(h, G * 0.35, 0.43),
    '--brown': c(h, AS, al),
    '--ink': c(h, G * 0.5, 0.15),
    '--ink-2': c(h, G * 0.35, 0.29),
    '--accent-soft': c(h, vivid ? 0.9 : 0, 0.78),
    '--btn': btn,
    '--on-btn': onBtn,
  };
}

export function applyTheme(hex: string | null) {
  const vars = paletteFor(hex);
  const root = document.documentElement;
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', vars['--bg']);
}
