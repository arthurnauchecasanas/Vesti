/**
 * Garment photo clean-up, 100 % in the browser (no network, works in the preview).
 *
 * Pipeline
 *  1. optional crop to the box Claude found around the garment, rotation so it stands upright;
 *  2. a garment mask, by the best method available:
 *     a. Claude's outline of the garment, refined locally on colours (any background),
 *     b. flood-fill from the photo edges (plain, uniform background),
 *     c. colour segmentation with a "garment in the centre" prior (busy background, no AI);
 *  3. garment centred on a white square.
 * Every step degrades gracefully: at worst the photo is fitted on white (cutout = false).
 */

export type Rotation = 0 | 90 | 180 | 270;
export interface BBox { x: number; y: number; w: number; h: number }
export type Outline = [number, number][];
export type CutMethod = 'outline' | 'plain' | 'colors' | 'none';
export interface CleanResult { dataUrl: string; cutout: boolean; method: CutMethod }

const OUT = 640;
const S = 380; // analysis resolution

type Src = HTMLImageElement | HTMLCanvasElement;
const sizeOf = (s: Src) => (s instanceof HTMLImageElement ? { w: s.naturalWidth, h: s.naturalHeight } : { w: s.width, h: s.height });

async function load(src: string | Blob): Promise<HTMLImageElement> {
  const url = typeof src === 'string' ? src : URL.createObjectURL(src);
  try {
    const img = new Image();
    img.src = url;
    await img.decode(); // browsers apply EXIF orientation when decoding
    return img;
  } finally {
    if (typeof src !== 'string') setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}

/** Crop (normalised box, padded) then rotate clockwise. */
function cropRotate(img: Src, rotation: Rotation, bbox?: BBox, max = 900) {
  const full = sizeOf(img);
  let sx = 0, sy = 0, sw = full.w, sh = full.h;
  if (bbox && bbox.w > 0.05 && bbox.h > 0.05) {
    const pad = 0.08;
    const x0 = Math.max(0, bbox.x - pad), y0 = Math.max(0, bbox.y - pad);
    const x1 = Math.min(1, bbox.x + bbox.w + pad), y1 = Math.min(1, bbox.y + bbox.h + pad);
    sx = x0 * sw; sy = y0 * sh; sw = (x1 - x0) * sw; sh = (y1 - y0) * sh;
  }
  const scale = Math.min(1, max / Math.max(sw, sh));
  const w = sw * scale, h = sh * scale;
  const turn = rotation === 90 || rotation === 270;
  const c = canvas(turn ? h : w, turn ? w : h);
  const ctx = c.getContext('2d')!;
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(img, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
  return c;
}

const dist = (d: ArrayLike<number>, i: number, c: ArrayLike<number>) =>
  Math.abs(d[i] - c[0]) * 0.9 + Math.abs(d[i + 1] - c[1]) * 1.1 + Math.abs(d[i + 2] - c[2]);

function pixels(src: HTMLCanvasElement) {
  const k = Math.min(1, S / Math.max(src.width, src.height));
  const c = canvas(src.width * k, src.height * k);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return { d: ctx.getImageData(0, 0, c.width, c.height).data, W: c.width, H: c.height };
}

function borderIdx(W: number, H: number, band = 1) {
  const out: number[] = [];
  for (let b = 0; b < band; b++) {
    for (let x = 0; x < W; x++) out.push(b * W + x, (H - 1 - b) * W + x);
    for (let y = 0; y < H; y++) out.push(y * W + b, y * W + W - 1 - b);
  }
  return out;
}

/** Mask convention: 1 = background, 0 = garment. */
interface Mask { mask: Uint8Array; W: number; H: number; box: BBox; ratio: number }

function finalize(mask: Uint8Array, W: number, H: number): Mask | null {
  let fg = 0, minX = W, minY = H, maxX = 0, maxY = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!mask[y * W + x]) {
    fg++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const ratio = fg / (W * H);
  if (ratio < 0.03 || ratio > 0.93) return null;
  return { mask, W, H, ratio, box: { x: minX / W, y: minY / H, w: (maxX - minX + 1) / W, h: (maxY - minY + 1) / H } };
}

/** (b) Plain background: flood-fill from the edges. */
function plainMask(d: Uint8ClampedArray, W: number, H: number): Mask | { rect: BBox } | null {
  const border = borderIdx(W, H);
  const ch = [0, 1, 2].map((o) => border.map((p) => d[p * 4 + o]).sort((a, b) => a - b));
  const bg = ch.map((a) => a[a.length >> 1]);
  const spread = border.reduce((s, p) => s + dist(d, p * 4, bg), 0) / border.length;
  if (spread > 55) return null;
  const T = Math.min(70, Math.max(30, spread * 2.4 + 22));
  const mask = new Uint8Array(W * H);
  const stack: number[] = [];
  for (const p of border) if (!mask[p] && dist(d, p * 4, bg) < T) { mask[p] = 1; stack.push(p); }
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % W, y = (p / W) | 0;
    for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]) {
      if (q < 0 || mask[q]) continue;
      if (dist(d, q * 4, bg) < T || (dist(d, q * 4, [d[p * 4], d[p * 4 + 1], d[p * 4 + 2]]) < 9 && dist(d, q * 4, bg) < T * 1.6)) { mask[q] = 1; stack.push(q); }
    }
  }
  tidy(mask, W, H, undefined, 1);
  const m = finalize(mask, W, H);
  // A perfectly rectangular "garment" is a photo pasted on a uniform margin, not a garment.
  if (m && m.ratio / (m.box.w * m.box.h) > 0.97) return { rect: m.box };
  return m;
}

/** Small k-means on sampled pixels → cluster centres. */
function centres(d: Uint8ClampedArray, idx: number[], k: number): number[][] {
  if (!idx.length) return [];
  const step = Math.max(1, Math.floor(idx.length / 2500));
  const pts: number[][] = [];
  for (let i = 0; i < idx.length; i += step) { const p = idx[i] * 4; pts.push([d[p], d[p + 1], d[p + 2]]); }
  let c = Array.from({ length: Math.min(k, pts.length) }, (_, i) => pts[Math.floor((i * pts.length) / Math.min(k, pts.length))].slice());
  for (let it = 0; it < 8; it++) {
    const sum = c.map(() => [0, 0, 0, 0]);
    for (const p of pts) {
      let best = 0, bd = Infinity;
      c.forEach((cc, j) => { const dd = dist(p, 0, cc); if (dd < bd) { bd = dd; best = j; } });
      sum[best][0] += p[0]; sum[best][1] += p[1]; sum[best][2] += p[2]; sum[best][3]++;
    }
    c = sum.map((s, j) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : c[j]));
  }
  return c;
}
const nearest = (d: Uint8ClampedArray, p: number, cs: number[][]) => cs.reduce((m, c) => Math.min(m, dist(d, p * 4, c)), Infinity);

/** Clean a raw garment mask: smooth, keep the main piece, fill holes. */
/** Grow (grow=true) or shrink the garment (0 pixels) by r steps. */
function morphFg(mask: Uint8Array, W: number, H: number, r: number, grow: boolean) {
  let cur = mask;
  for (let k = 0; k < r; k++) {
    const nx = cur.slice();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const p = y * W + x;
      const bgN = cur[p - 1] + cur[p + 1] + cur[p - W] + cur[p + W];
      // garment = 0
      nx[p] = grow ? (cur[p] === 0 || bgN < 4 ? 0 : 1) : (cur[p] === 1 || bgN > 0 ? 1 : 0);
    }
    cur = nx;
  }
  return cur;
}

function tidy(mask: Uint8Array, W: number, H: number, seed?: Uint8Array, open = 0) {
  if (open > 0) mask.set(morphFg(mask, W, H, open, false)); // cut thin bridges to the background
  // majority filter ×2
  for (let pass = 0; pass < 2; pass++) {
    const m2 = mask.slice();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      let s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += mask[(y + dy) * W + x + dx];
      m2[y * W + x] = s >= 5 ? 1 : 0;
    }
    mask.set(m2);
  }
  // keep the largest garment component (or the one touching the seed area)
  const label = new Int32Array(W * H).fill(-1);
  let bestId = -1, bestScore = -1;
  for (let i = 0, id = 0; i < W * H; i++) {
    if (mask[i] || label[i] >= 0) continue;
    const stack = [i]; label[i] = id; let n = 0, seeded = 0;
    while (stack.length) {
      const p = stack.pop()!; n++; if (seed?.[p]) seeded++;
      const x = p % W, y = (p / W) | 0;
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1])
        if (q >= 0 && !mask[q] && label[q] < 0) { label[q] = id; stack.push(q); }
    }
    const score = seeded * 4 + n;
    if (score > bestScore) { bestScore = score; bestId = id; }
    id++;
  }
  for (let i = 0; i < W * H; i++) if (!mask[i] && label[i] !== bestId) mask[i] = 1;
  if (open > 0) mask.set(morphFg(mask, W, H, open, true));
  // fill holes: background not reachable from the border becomes garment
  const reach = new Uint8Array(W * H);
  const stack = borderIdx(W, H).filter((p) => mask[p]);
  stack.forEach((p) => (reach[p] = 1));
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % W, y = (p / W) | 0;
    for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1])
      if (q >= 0 && mask[q] && !reach[q]) { reach[q] = 1; stack.push(q); }
  }
  for (let i = 0; i < W * H; i++) if (mask[i] && !reach[i]) mask[i] = 0;
  return mask;
}

/** Classify every pixel against garment / background colour models built from seeds. */
function segment(d: Uint8ClampedArray, W: number, H: number, fgSeed: Uint8Array, bgSeed: Uint8Array, bias = 1, open = 0) {
  const fgIdx: number[] = [], bgIdx: number[] = [];
  for (let i = 0; i < W * H; i++) { if (fgSeed[i]) fgIdx.push(i); else if (bgSeed[i]) bgIdx.push(i); }
  const fc = centres(d, fgIdx, 5), bc = centres(d, bgIdx, 7);
  if (!fc.length || !bc.length) return null;
  const mask = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (fgSeed[i]) continue;
    if (bgSeed[i] === 2) { mask[i] = 1; continue; } // certain background
    mask[i] = nearest(d, i, fc) * bias <= nearest(d, i, bc) ? 0 : 1;
  }
  return tidy(mask, W, H, fgSeed, open);
}

/** (a) Claude's outline (already in the processed photo's coordinates) refined on colours. */
function outlineMask(d: Uint8ClampedArray, W: number, H: number, poly: HTMLCanvasElement): Mask | null {
  const c = canvas(W, H);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(poly, 0, 0, W, H);
  const a = ctx.getImageData(0, 0, W, H).data;
  const inside = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) inside[i] = a[i * 4 + 3] > 127 ? 1 : 0;
  // distance-ish bands by repeated erosion / dilation
  const r = Math.max(3, Math.round(Math.min(W, H) * 0.035));
  const morph = (m: Uint8Array, grow: boolean) => {
    let cur = m;
    for (let k = 0; k < r; k++) {
      const nx = cur.slice();
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const p = y * W + x;
        const n = cur[p - 1] + cur[p + 1] + cur[p - W] + cur[p + W];
        nx[p] = grow ? (cur[p] || n > 0 ? 1 : 0) : (cur[p] && n === 4 ? 1 : 0);
      }
      cur = nx;
    }
    return cur;
  };
  const sure = morph(inside, false);
  const maybe = morph(inside, true);
  const fgSeed = sure;
  const bgSeed = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) if (!maybe[i]) bgSeed[i] = 2;
  const m = segment(d, W, H, fgSeed, bgSeed, 1);
  const res = m && finalize(m, W, H);
  if (res) return res;
  // Fall back to the raw outline
  const raw = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) raw[i] = inside[i] ? 0 : 1;
  return finalize(raw, W, H);
}

/** (c) No AI, busy background: garment assumed around the centre. */
function colorMask(d: Uint8ClampedArray, W: number, H: number): Mask | null {
  const fgSeed = new Uint8Array(W * H), bgSeed = new Uint8Array(W * H);
  const cx = W / 2, cy = H / 2, rx = W * 0.16, ry = H * 0.2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x;
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) fgSeed[p] = 1;
  }
  for (const p of borderIdx(W, H, Math.max(2, Math.round(Math.min(W, H) * 0.05)))) bgSeed[p] = 2;
  const m = segment(d, W, H, fgSeed, bgSeed, 1.1, Math.max(2, Math.round(Math.min(W, H) * 0.012)));
  return m && finalize(m, W, H);
}

function whiteSquare() {
  const c = canvas(OUT, OUT);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, OUT, OUT);
  return { c, ctx };
}

/** Outline polygon (fractions of the original photo) drawn as an alpha mask the size of the photo. */
function outlineCanvas(img: HTMLImageElement, outline: Outline) {
  const { w, h } = sizeOf(img);
  const c = canvas(w, h);
  const ctx = c.getContext('2d')!;
  ctx.beginPath();
  outline.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)));
  ctx.closePath();
  ctx.fillStyle = '#000';
  ctx.fill();
  return c;
}

export async function cleanPhoto(src: string | Blob, opts: { rotation?: Rotation; bbox?: BBox; outline?: Outline; cutout?: boolean } = {}): Promise<CleanResult> {
  const img = await load(src);
  const rotation = opts.rotation ?? 0;
  let base = cropRotate(img, rotation, opts.bbox);
  const { c, ctx } = whiteSquare();

  let m: Mask | null = null;
  let method: CutMethod = 'none';
  if (opts.cutout !== false) {
    const { d, W, H } = pixels(base);
    if (opts.outline && opts.outline.length >= 3) {
      const poly = cropRotate(outlineCanvas(img, opts.outline), rotation, opts.bbox);
      m = outlineMask(d, W, H, poly); method = 'outline';
    }
    let work = base;
    if (!m) {
      const p = plainMask(d, W, H);
      if (p && 'rect' in p) {
        // Strip the margin, then segment what is inside.
        const r = p.rect;
        work = canvas(r.w * base.width, r.h * base.height);
        work.getContext('2d')!.drawImage(base, r.x * base.width, r.y * base.height, work.width, work.height, 0, 0, work.width, work.height);
        const px = pixels(work);
        m = plainMask(px.d, px.W, px.H) as Mask | null;
        if (m && 'rect' in m) m = null;
        if (!m) m = colorMask(px.d, px.W, px.H);
        method = 'colors';
      } else if (p) { m = p; method = 'plain'; }
    }
    if (!m && work === base) { m = colorMask(d, W, H); method = 'colors'; }
    if (m && work !== base) base = work;
  }

  if (!m) {
    const s = Math.min(OUT / base.width, OUT / base.height);
    ctx.drawImage(base, (OUT - base.width * s) / 2, (OUT - base.height * s) / 2, base.width * s, base.height * s);
    return { dataUrl: c.toDataURL('image/jpeg', 0.86), cutout: false, method: 'none' };
  }

  // Alpha mask at full size, softened by the upscale.
  const small = canvas(m.W, m.H);
  const sctx = small.getContext('2d')!;
  const md = sctx.createImageData(m.W, m.H);
  for (let i = 0; i < m.mask.length; i++) md.data[i * 4 + 3] = m.mask[i] ? 0 : 255;
  sctx.putImageData(md, 0, 0);
  const cut = canvas(base.width, base.height);
  const cctx = cut.getContext('2d')!;
  cctx.imageSmoothingEnabled = true;
  cctx.imageSmoothingQuality = 'high';
  cctx.drawImage(small, 0, 0, cut.width, cut.height);
  cctx.globalCompositeOperation = 'source-in';
  cctx.drawImage(base, 0, 0);

  const bx = m.box.x * cut.width, by = m.box.y * cut.height, bw = m.box.w * cut.width, bh = m.box.h * cut.height;
  const s = (OUT * 0.86) / Math.max(bw, bh);
  ctx.drawImage(cut, bx, by, bw, bh, (OUT - bw * s) / 2, (OUT - bh * s) / 2, bw * s, bh * s);
  return { dataUrl: c.toDataURL('image/jpeg', 0.86), cutout: true, method };
}

/** Rotate an already-stored photo by 90° clockwise steps (keeps it on white). */
export async function rotatePhoto(dataUrl: string, rotation: Rotation): Promise<string> {
  const img = await load(dataUrl);
  const base = cropRotate(img, rotation, undefined, OUT);
  const { c, ctx } = whiteSquare();
  const s = Math.min(OUT / base.width, OUT / base.height);
  ctx.drawImage(base, (OUT - base.width * s) / 2, (OUT - base.height * s) / 2, base.width * s, base.height * s);
  return c.toDataURL('image/jpeg', 0.86);
}
