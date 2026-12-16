import { useEffect, useState } from 'react';
import type { Category, Subtype } from '../domain/types';
import { CATEGORIES, SUBTYPES } from '../domain/catalog';
import { GarmentArt } from './GarmentArt';
import { cx } from '../lib/util';

/** Visual garment-type picker: category tabs, then a grid of illustrated types. */
export function TypePicker({ value, color, onChange }: { value: Subtype; color: string; onChange: (s: Subtype) => void }) {
  const current = SUBTYPES.find((s) => s.id === value);
  const [cat, setCat] = useState<Category>(current?.category ?? 'top');
  // Follow the value when it changes from outside (AI scan, next photo…).
  useEffect(() => { if (current) setCat(current.category); }, [current?.category]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="field type-picker">
      <span>Type de vêtement · {current?.label}</span>
      <div className="type-cats" role="tablist" aria-label="Catégorie">
        {CATEGORIES.map((c) => (
          <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} className={cx('type-cat', cat === c.id && 'on', current?.category === c.id && 'has')}
            onClick={() => setCat(c.id)}>{c.short}</button>
        ))}
      </div>
      <div className="type-grid" role="radiogroup" aria-label={CATEGORIES.find((c) => c.id === cat)?.label}>
        {SUBTYPES.filter((s) => s.category === cat).map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={value === s.id} className={cx('type-tile', value === s.id && 'on')} onClick={() => onChange(s.id)}>
            <span className="art"><GarmentArt subtype={s.id} color={color} /></span>
            <span className="lbl">{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
