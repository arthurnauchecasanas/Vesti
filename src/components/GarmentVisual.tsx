import type { Garment } from '../domain/types';
import { GarmentArt } from './GarmentArt';
import { cx } from '../lib/util';

/** Photo if the user scanned it, otherwise the tinted illustration. */
export function GarmentVisual({ g, className }: { g: Garment; className?: string }) {
  if (g.photo) return <div className={cx('art photo', className)}><img src={g.photo} alt={g.name} loading="lazy" /></div>;
  return <div className={cx('art', className)}><GarmentArt subtype={g.subtype} color={g.colorHex} material={g.material} /></div>;
}
