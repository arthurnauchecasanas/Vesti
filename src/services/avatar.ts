/** Profile photo: square crop, shown in a circle, stored small (256 px JPEG, ~15-25 KB). */

export const AVATAR_SIZE = 256;

export interface Crop {
  /** 1 = the photo just covers the frame; up to MAX_ZOOM. */
  zoom: number;
  /** Offset of the photo centre from the frame centre, in frame pixels. */
  x: number;
  y: number;
}

export const MAX_ZOOM = 4;

/** Photo size in frame pixels for a given zoom (cover fit at zoom 1). */
export function displaySize(w: number, h: number, frame: number, zoom: number) {
  const base = frame / Math.min(w, h);
  return { dw: w * base * zoom, dh: h * base * zoom };
}

/** Keeps the photo covering the whole frame (no empty corner inside the circle). */
export function clampCrop(c: Crop, w: number, h: number, frame: number): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, c.zoom));
  const { dw, dh } = displaySize(w, h, frame, zoom);
  const mx = Math.max(0, (dw - frame) / 2);
  const my = Math.max(0, (dh - frame) / 2);
  return { zoom, x: Math.min(mx, Math.max(-mx, c.x)), y: Math.min(my, Math.max(-my, c.y)) };
}

/** Renders the framed square to a compressed JPEG data: URL. */
export function renderAvatar(img: HTMLImageElement, c: Crop, frame: number, size = AVATAR_SIZE, quality = 0.85): string {
  const w = img.naturalWidth, h = img.naturalHeight;
  const { dw, dh } = displaySize(w, h, frame, c.zoom);
  const k = size / frame;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (frame / 2 + c.x - dw / 2) * k, (frame / 2 + c.y - dh / 2) * k, dw * k, dh * k);
  return canvas.toDataURL('image/jpeg', quality);
}
