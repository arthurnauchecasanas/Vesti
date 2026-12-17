import type { Garment, OutfitItems } from '../domain/types';
import { GarmentVisual } from './GarmentVisual';
import { useVesti } from '../store/store';
import { cx } from '../lib/util';

/**
 * Flat-lay composition.
 * With a coat/jacket: outer layer tall on the left, top + bottom on the right, shoes & accessories below.
 * Without: top + shoes on the left, bottom tall on the right, accessories below.
 */
export function OutfitBoard({ items, compact, labels, garments }: { items: OutfitItems; compact?: boolean; labels?: boolean; garments?: Garment[] }) {
  const { state } = useVesti();
  const pool = garments ?? state.wardrobe; // a friend's outfit brings its own pieces
  const get = (id?: string) => (id ? pool.find((g) => g.id === id) : undefined);
  const top = get(items.top), bottom = get(items.bottom), shoes = get(items.shoes), outer = get(items.outerwear);
  const acc = (items.accessories.map(get).filter(Boolean) as Garment[]).slice(0, compact ? 2 : 3);
  const tile = (g: Garment | undefined, area: string) => g && (
    <div className={cx('tile', area)} key={g.id + area} style={{ gridArea: area }}>
      <GarmentVisual g={g} />
      {labels && <span className="tile-label">{g.name}</span>}
    </div>
  );
  const foot = outer ? [shoes && { g: shoes, a: 'f-shoes' }, ...acc.map((g) => ({ g, a: 'f-acc' }))].filter(Boolean) as { g: Garment; a: string }[]
    : acc.map((g) => ({ g, a: 'f-acc' }));
  return (
    <div className={cx('board', outer ? 'with-outer' : 'no-outer', !foot.length && 'no-foot', compact && 'compact')}>
      {outer && tile(outer, 'outer')}
      {tile(top, 'top')}
      {tile(bottom, 'bottom')}
      {!outer && tile(shoes, 'shoes')}
      {foot.length > 0 && (
        <div className="foot" style={{ gridArea: 'foot', gridTemplateColumns: `repeat(${Math.max(3, foot.length)}, minmax(0, 1fr))` }}>
          {foot.map(({ g, a }) => (
            <div className="tile" key={g.id + a}><GarmentVisual g={g} />{labels && <span className="tile-label">{g.name}</span>}</div>
          ))}
        </div>
      )}
    </div>
  );
}
