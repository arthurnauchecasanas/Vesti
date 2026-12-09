import type { Garment, StyleTag, Subtype } from '../domain/types';
import { CATEGORIES, COLORS, MATERIALS, STYLES, SUBTYPES, subtypeCategory } from '../domain/catalog';
import { Chip, Segmented } from './ui';
import { Check } from 'lucide-react';

export type GarmentDraft = Omit<Garment, 'id' | 'createdAt' | 'wearCount'>;

/** Editable garment sheet, used after a scan and in the editor. */
export function GarmentForm({ value, onChange }: { value: GarmentDraft; onChange: (v: GarmentDraft) => void }) {
  const set = <K extends keyof GarmentDraft>(k: K, v: GarmentDraft[K]) => onChange({ ...value, [k]: v });
  const toggleStyle = (s: StyleTag) => set('styles', value.styles.includes(s) ? value.styles.filter((x) => x !== s) : [...value.styles, s].slice(-3));
  return (
    <div>
      <label className="field"><span>Nom</span>
        <input className="input" value={value.name} maxLength={60} onChange={(e) => set('name', e.target.value)} placeholder="Ex. Pull col rond camel" />
      </label>
      <div className="row2">
        <label className="field"><span>Type</span>
          <select className="input" value={value.subtype} onChange={(e) => { const st = e.target.value as Subtype; onChange({ ...value, subtype: st, category: subtypeCategory(st) }); }}>
            {CATEGORIES.map((c) => (
              <optgroup key={c.id} label={c.label}>
                {SUBTYPES.filter((s) => s.category === c.id).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="field"><span>Matière</span>
          <input className="input" list="materials" value={value.material ?? ''} onChange={(e) => set('material', e.target.value || undefined)} placeholder="Inconnue" />
          <datalist id="materials">{MATERIALS.map((m) => <option key={m} value={m} />)}</datalist>
        </label>
      </div>
      <p className="muted small" style={{ margin: '-6px 0 14px' }}>Catégorie : {CATEGORIES.find((c) => c.id === value.category)?.label}</p>
      <div className="field"><span>Couleur · {value.color}</span>
        <div className="color-grid">
          {COLORS.map((c) => (
            <button type="button" key={c.name} className={`color-dot${value.color === c.name ? ' on' : ''}`} style={{ background: c.hex }} aria-label={c.name} aria-pressed={value.color === c.name}
              onClick={() => onChange({ ...value, color: c.name, colorHex: c.hex })}>
              {value.color === c.name && <Check size={16} className="ck" />}
            </button>
          ))}
        </div>
      </div>
      <div className="field"><span>Style (3 max)</span>
        <div className="chips wrap">{STYLES.map((s) => <Chip key={s.id} on={value.styles.includes(s.id)} onClick={() => toggleStyle(s.id)}>{s.label}</Chip>)}</div>
      </div>
      <div className="field"><span>Saison</span>
        <Segmented label="Saison" value={String(value.warmth) as '1' | '2' | '3'} onChange={(v) => set('warmth', Number(v) as 1 | 2 | 3)}
          options={[{ id: '1', label: 'Été' }, { id: '2', label: 'Mi-saison' }, { id: '3', label: 'Hiver' }]} />
      </div>
      <label className="field"><span>Formalité · {['', 'Très décontracté', 'Décontracté', 'Polyvalent', 'Habillé', 'Très habillé'][value.formality]}</span>
        <input className="range" type="range" min={1} max={5} value={value.formality} onChange={(e) => set('formality', Number(e.target.value) as Garment['formality'])} />
      </label>
      <label className="field"><span>Marque (facultatif)</span>
        <input className="input" value={value.brand ?? ''} maxLength={40} onChange={(e) => set('brand', e.target.value || undefined)} />
      </label>
    </div>
  );
}

export const emptyDraft = (): GarmentDraft => ({
  name: '', category: 'top', subtype: 'tshirt', color: 'Blanc', colorHex: '#f7f5f0', styles: ['casual'], warmth: 2, formality: 2,
});
