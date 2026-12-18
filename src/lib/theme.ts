import { useSyncExternalStore } from 'react';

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

/** Same roles, dark grounds. Default accent lifted so it reads on the dark ground. */
const DEFAULT_DARK: Vars = {
  '--bg': '#1f2127', '--paper': '#1f2127', '--cream': '#24262d', '--sand': '#3a3d47', '--linen': '#23252b',
  '--look2': '#23252b', '--taupe': '#6f727d', '--brown': '#6b9cf5', '--ink': '#dcdee4', '--ink-2': '#b9bcc6',
  '--muted': '#979aa6', '--line': '#30323a', '--stage': '#1f2127', '--accent-soft': '#a9c3f2',
  '--btn': '#4a4e5a', '--on-btn': '#ffffff',
};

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

/** Calmer than the raw favourite: saturation is capped so tinted grounds, accents and buttons stay restful. */
const SOFT_ACCENT = (s: number) => Math.min(0.78, Math.max(0.62, s * 0.85));
const SOFT_FILL = (s: number) => Math.min(0.8, Math.max(0.66, s * 0.85));

export function paletteFor(hex: string | null, dark = false): Vars {
  if (!hex) return dark ? DEFAULT_DARK : DEFAULT;
  const { h, s, l } = hsl(hex);
  const vivid = s > 0.12;
  if (dark) return darkPalette(h, s, l, vivid);
  // Grounds: a clear tint of the colour, light enough for the soft shadows to read.
  const G = vivid ? Math.min(0.34, s * 0.3 + 0.1) : s * 0.25;
  const bg = c(h, G, 0.912);
  // Accent used as text and thin marks: as saturated as possible, dark enough to read on the ground.
  const AS = vivid ? SOFT_ACCENT(s) : 0;
  let al = vivid ? 0.52 : Math.min(Math.max(l, 0.3), 0.42);
  while (vivid && al > 0.28 && lum(h, AS, al) > 0.2) al -= 0.02;
  // Big filled surfaces (buttons, scanner card): the colour at full brightness.
  const bl = vivid ? Math.min(Math.max(l, 0.48), 0.58) : 0.42;
  const btn = vivid ? c(h, SOFT_FILL(s), bl) : c(h, s * 0.3, Math.min(Math.max(l * 0.9, 0.22), 0.4));
  const onBtn = vivid && lum(h, SOFT_FILL(s), bl) > 0.36 ? c(h, 0.6, 0.14) : '#ffffff';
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

/**
 * Dark mode: only the neutral grounds and text flip. Everything the favourite colour paints
 * (buttons, scanner card, soft accent) keeps exactly the light-mode values; the accent used
 * as text keeps its hue and saturation, only lifted until it reads on the dark ground.
 */
function darkPalette(h: number, s: number, l: number, vivid: boolean): Vars {
  const G = vivid ? Math.min(0.16, s * 0.12 + 0.05) : s * 0.15;
  const bg = c(h, G, 0.145);
  const AS = vivid ? SOFT_ACCENT(s) : 0;
  let al = vivid ? Math.min(Math.max(l, 0.5), 0.62) : 0.78;
  while (vivid && al < 0.8 && lum(h, AS, al) < 0.22) al += 0.02;
  const bl = vivid ? Math.min(Math.max(l, 0.48), 0.58) : 0.42;
  // Neutral favourites (black, grey…): keep them a step above the ground so buttons stay visible.
  const btn = vivid ? c(h, SOFT_FILL(s), bl) : c(h, s * 0.3, Math.min(Math.max(l * 0.9, 0.32), 0.42));
  const onBtn = vivid && lum(h, SOFT_FILL(s), bl) > 0.36 ? c(h, 0.6, 0.14) : '#ffffff';
  return {
    '--bg': bg,
    '--paper': bg,
    '--cream': c(h, G, 0.17),
    '--linen': c(h, G, 0.165),
    '--look2': c(h, G, 0.165),
    '--sand': c(h, G, 0.27),
    '--line': c(h, G * 0.8, 0.22),
    '--stage': bg,
    '--taupe': c(h, G * 0.6, 0.47),
    '--muted': c(h, G * 0.4, 0.65),
    '--brown': c(h, AS, al),
    '--ink': c(h, G * 0.4, 0.89),
    '--ink-2': c(h, G * 0.35, 0.8),
    '--accent-soft': c(h, vivid ? 0.9 : 0, 0.78),
    '--btn': btn,
    '--on-btn': onBtn,
  };
}

export function applyTheme(hex: string | null, dark = false) {
  const vars = paletteFor(hex, dark);
  const root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.style.colorScheme = dark ? 'dark' : 'light';
  root.style.background = vars['--bg'];
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', vars['--bg']);
}

/* ---------- Appearance: light / dark / follow the system, kept on this device ---------- */
export type Appearance = 'light' | 'dark' | 'auto';
const KEY = 'vesty-appearance';
const listeners = new Set<() => void>();
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

function read(): Appearance {
  try { const v = localStorage.getItem(KEY); if (v === 'light' || v === 'dark' || v === 'auto') return v; } catch { /* sandboxed */ }
  return 'auto';
}
let current = read();
let systemDark = !!media?.matches;
media?.addEventListener?.('change', (e) => { systemDark = e.matches; listeners.forEach((f) => f()); });

export function setAppearance(a: Appearance) {
  current = a;
  try { localStorage.setItem(KEY, a); } catch { /* sandboxed */ }
  listeners.forEach((f) => f());
}
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const snapshot = () => `${current}|${systemDark ? 1 : 0}`;

/** Current choice and whether the app is dark right now. */
export function useAppearance(): { appearance: Appearance; dark: boolean } {
  const snap = useSyncExternalStore(subscribe, snapshot, snapshot);
  const [a, sys] = snap.split('|');
  const appearance = a as Appearance;
  return { appearance, dark: appearance === 'dark' || (appearance === 'auto' && sys === '1') };
}

/* ---------- Button style: how buttons are drawn, kept on this device ---------- */
export type ButtonStyle = 'doux' | 'touche' | 'chrome' | 'classique' | 'ombre' | 'relief' | 'degrade' | 'argile';
export const BUTTON_STYLES: { id: ButtonStyle; label: string }[] = [
  { id: 'doux', label: 'Doux' },
  { id: 'touche', label: 'Touche' },
  { id: 'chrome', label: 'Chrome' },
  { id: 'classique', label: 'Classique' },
  { id: 'ombre', label: 'Ombre' },
  { id: 'relief', label: 'Relief 3D' },
  { id: 'degrade', label: 'Dégradé' },
  { id: 'argile', label: 'Argile' },
];
const BTN_KEY = 'vesty-button-style';
const btnListeners = new Set<() => void>();

function readButtonStyle(): ButtonStyle {
  try { const v = localStorage.getItem(BTN_KEY); if (BUTTON_STYLES.some((s) => s.id === v)) return v as ButtonStyle; } catch { /* sandboxed */ }
  return 'doux';
}
let currentBtn = readButtonStyle();
/** Drawn by the CSS through html[data-btn] (see "STYLES DE BOUTON" in global.css). */
function paintButtonStyle() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (currentBtn === 'doux') delete root.dataset.btn; else root.dataset.btn = currentBtn;
}
paintButtonStyle();

export function setButtonStyle(s: ButtonStyle) {
  currentBtn = s;
  try { localStorage.setItem(BTN_KEY, s); } catch { /* sandboxed */ }
  paintButtonStyle();
  btnListeners.forEach((f) => f());
}
const subscribeBtn = (f: () => void) => { btnListeners.add(f); return () => { btnListeners.delete(f); }; };
const btnSnapshot = () => currentBtn;
export function useButtonStyle(): ButtonStyle {
  return useSyncExternalStore(subscribeBtn, btnSnapshot, btnSnapshot);
}
