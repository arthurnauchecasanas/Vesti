/** Friends' wardrobes and the setting of who sees mine. */
import { useMemo, useState } from 'react';
import { Lock, Users, Heart } from 'lucide-react';
import { useVesti } from '../store/store';
import { Segmented } from './ui';
import { GarmentVisual } from './GarmentVisual';
import { CATEGORIES } from '../domain/catalog';
import { garmentOf } from '../services/friends/share';
import type { SharedGarment, WardrobeVisibility } from '../services/friends';
import { cx } from '../lib/util';

export function SharedWardrobe({ pieces, owner }: { pieces: SharedGarment[]; owner: string }) {
  const [cat, setCat] = useState<string>('all');
  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c.id, pieces.filter((p) => p.category === c.id).length])), [pieces]);
  const shown = cat === 'all' ? pieces : pieces.filter((p) => p.category === cat);
  if (!pieces.length) return <div className="card f-empty"><Users size={22} /><span><b>Dressing vide</b><br />{owner} n’a pas encore ajouté de vêtements.</span></div>;
  return (
    <>
      <div className="chips sw-cats">
        <button className={cx('chip', cat === 'all' && 'on')} onClick={() => setCat('all')}>Tout <span className="count">{pieces.length}</span></button>
        {CATEGORIES.filter((c) => counts[c.id]).map((c) => (
          <button key={c.id} className={cx('chip', cat === c.id && 'on')} onClick={() => setCat(c.id)}>{c.short} <span className="count">{counts[c.id]}</span></button>
        ))}
      </div>
      <div className="sw-grid">
        {shown.map((p) => (
          <div className="sw-piece" key={p.id}>
            <div className="ph"><GarmentVisual g={garmentOf(p)} />{p.favorite && <span className="fav"><Heart size={12} fill="currentColor" /></span>}</div>
            <b>{p.name}</b><span className="muted">{[p.color, p.brand].filter(Boolean).join(' · ')}</span>
          </div>
        ))}
      </div>
    </>
  );
}

export const LockedWardrobe = ({ name, visibility }: { name: string; visibility?: WardrobeVisibility }) => (
  <div className="card f-empty"><Lock size={22} /><span><b>Dressing privé</b><br />
    {visibility === 'friends' ? `${name} montre son dressing à ses amis seulement. Ajoute-le pour le voir.` : `${name} garde son dressing pour lui.`}</span></div>
);

const VIS_TEXT: Record<'private' | 'friends', string> = {
  private: 'Ton dressing reste sur ton téléphone. Personne d’autre ne le voit.',
  friends: 'Tes amis peuvent parcourir ton dressing (photos réduites, noms, couleurs). Jamais ton nombre de ports ni ce qui est au sale.',
};

/** Who can see my wardrobe. */
export function WardrobeVisibilityField() {
  const { state, dispatch } = useVesti();
  // 'public' came from the people search, now removed: it behaves like 'friends'.
  const v = (state.profile.wardrobeVisibility ?? 'private') === 'private' ? 'private' : 'friends';
  return (
    <>
      <div className="field"><span>Mon dressing</span>
        <Segmented label="Qui voit mon dressing" value={v} onChange={(x) => dispatch({ type: 'profile', profile: { wardrobeVisibility: x } })}
          options={[{ id: 'private', label: 'Privé' }, { id: 'friends', label: 'Mes amis' }]} />
      </div>
      <p className="muted small" style={{ margin: '-4px 0 12px' }}>{VIS_TEXT[v]}</p>
    </>
  );
}
