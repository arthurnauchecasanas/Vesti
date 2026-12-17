import { useMemo } from 'react';
import { encode } from 'uqr';

/** QR code drawn in SVG (dark modules in `color`, on a light card so every phone camera reads it). */
export function QrCode({ text, size = 200, color = '#16171a', label }: { text: string; size?: number; color?: string; label?: string }) {
  const { path, n } = useMemo(() => {
    const qr = encode(text, { ecc: 'M', border: 2 });
    let d = '';
    qr.data.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x} ${y}h1v1h-1z`; }));
    return { path: d, n: qr.size };
  }, [text]);
  return (
    <svg className="qr" width={size} height={size} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" role="img" aria-label={label ?? 'QR code'}>
      <rect width={n} height={n} fill="#fff" />
      <path d={path} fill={color} />
    </svg>
  );
}
