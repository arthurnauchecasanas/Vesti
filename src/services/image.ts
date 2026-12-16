/** Client-side photo helpers: resize/compress before storage, dominant colour. */
import { COLORS } from '../domain/catalog';

export async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/**
 * Downscale to `max` px, JPEG. Keeps storage small and speeds up AI calls.
 * Uses canvas.toBlob (never fetch on a data: URL, which sandboxed previews block).
 * The output is always JPEG, so HEIC/large originals never reach the AI as-is.
 */
export async function compress(file: Blob, max = 720, quality = 0.82): Promise<{ blob: Blob; dataUrl: string }> {
  let img: HTMLImageElement;
  try {
    img = await loadImage(file);
  } catch {
    throw new ImageError(/hei[cf]/i.test(file.type) ? 'heic' : 'unreadable');
  }
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = c.getContext('2d');
  if (!ctx) throw new ImageError('unreadable');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const dataUrl = c.toDataURL('image/jpeg', quality);
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', quality));
  if (!blob) throw new ImageError('unreadable');
  return { blob, dataUrl };
}

export class ImageError extends Error {
  constructor(public reason: 'heic' | 'unreadable') { super(reason); }
}

/**
 * Pixel-based estimate of the garment colour: samples the centre of the photo,
 * ignores near-background pixels, snaps to the VESTY palette. Not AI.
 */
export async function dominantColor(file: Blob): Promise<string> {
  const img = await loadImage(file);
  const c = document.createElement('canvas');
  c.width = 48; c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, 48, 48);
  const d = ctx.getImageData(12, 12, 24, 24).data;
  const corner = ctx.getImageData(0, 0, 4, 4).data;
  const bg = [corner[0], corner[1], corner[2]];
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]);
    if (dist < 40) continue;
    r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
  }
  if (!n) { for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } }
  const rgb = [r / n, g / n, b / n];
  let best = COLORS[0]; let bestD = Infinity;
  for (const col of COLORS) {
    const h = col.hex.match(/\w\w/g)!.map((x) => parseInt(x, 16));
    const dd = (h[0] - rgb[0]) ** 2 * 0.3 + (h[1] - rgb[1]) ** 2 * 0.59 + (h[2] - rgb[2]) ** 2 * 0.11;
    if (dd < bestD) { bestD = dd; best = col; }
  }
  return best.name;
}
