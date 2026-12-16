import { useState } from 'react';
import { ChevronLeft, Heart, Trash2, WashingMachine, RotateCw, Eraser, Undo2 } from 'lucide-react';
import { cleanPhoto, rotatePhoto } from '../services/cutout';
import { Switch } from '../components/ui';
import { useVesti } from '../store/store';
import { GarmentForm, emptyDraft, type GarmentDraft } from '../components/GarmentForm';
import { GarmentVisual } from '../components/GarmentVisual';
import { outfitIds } from '../services/stylist/taste';
import { uid, cx } from '../lib/util';

export function GarmentEditor({ id, onClose }: { id: string; onClose: () => void }) {
  const { state, dispatch, toast } = useVesti();
  const existing = state.wardrobe.find((g) => g.id === id);
  const [draft, setDraft] = useState<GarmentDraft>(() => existing ? { ...existing } : emptyDraft());
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const photoOp = async (kind: 'rotate' | 'cutout') => {
    if (!draft.photo) return;
    setBusy(kind);
    try {
      if (kind === 'rotate') setDraft({ ...draft, photo: await rotatePhoto(draft.photo, 90), photoClean: true });
      else {
        const r = await cleanPhoto(draft.photo);
        setDraft({ ...draft, photo: r.dataUrl, photoOriginal: draft.photoOriginal ?? draft.photo, photoClean: true });
        toast(r.cutout ? 'Fond blanc appliqué. Enregistre pour garder.' : 'Détourage impossible sur cette photo : recentrée sur blanc.', r.cutout ? 'info' : 'error');
      }
    } catch { toast('Impossible de traiter cette photo.', 'error'); }
    setBusy(null);
  };
  const inOutfits = existing ? state.outfits.filter((o) => outfitIds(o).includes(existing.id)).length : 0;
  const preview = { ...draft, id: existing?.id ?? 'preview', wearCount: 0, createdAt: '' };

  const save = () => {
    const name = draft.name.trim() || 'Nouvelle pièce';
    if (existing) { dispatch({ type: 'updateGarment', garment: { ...existing, ...draft, name } }); toast('Pièce mise à jour'); }
    else { dispatch({ type: 'addGarment', garment: { ...draft, name, id: uid('g'), wearCount: 0, createdAt: new Date().toISOString() } }); toast('Ajoutée à ton dressing'); }
    onClose();
  };

  return (
    <div className="page" role="dialog" aria-label={existing ? existing.name : 'Nouvelle pièce'}>
      <div className="screen">
        <header className="topbar">
          <button className="back" onClick={onClose}><ChevronLeft size={22} /> Dressing</button>
          <button className={cx('icon-btn', draft.favorite && 'on')} aria-label="Favori" onClick={() => setDraft({ ...draft, favorite: !draft.favorite })}>
            <Heart size={18} fill={draft.favorite ? 'currentColor' : 'none'} />
          </button>
        </header>
        <div className="review-photo" style={{ aspectRatio: '1/1', display: 'grid', placeItems: 'center', background: draft.photo ? '#fff' : undefined }}>
          <div style={{ width: draft.photo ? '100%' : '72%', height: draft.photo ? '100%' : '72%', opacity: busy ? .5 : 1, transition: 'opacity .3s' }}><GarmentVisual g={preview} /></div>
        </div>
        {draft.photo && (
          <div className="photo-tools">
            <button className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => photoOp('rotate')}><RotateCw size={16} /> Pivoter</button>
            <button className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => photoOp('cutout')}><Eraser size={16} /> {busy === 'cutout' ? 'Détourage…' : 'Fond blanc'}</button>
            {draft.photoOriginal && <button className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => setDraft({ ...draft, photo: draft.photoOriginal, photoOriginal: undefined })}><Undo2 size={16} /> Photo d’origine</button>}
          </div>
        )}
        <h1 className="h2" style={{ margin: '18px 0 4px' }}>{existing ? 'Modifier la pièce' : 'Ajouter une pièce'}</h1>
        {existing && <p className="muted small" style={{ margin: '0 0 16px' }}>Portée {existing.wearCount} fois · présente dans {inOutfits} tenue{inOutfits > 1 ? 's' : ''}</p>}
        <GarmentForm value={draft} onChange={setDraft} />
        <div className="list" style={{ marginBottom: 18 }}>
          <div className="list-row">
            <WashingMachine size={20} />
            <span className="grow"><b>Au sale</b><br /><span className="muted small">{draft.dirty ? 'Plus proposée tant que tu ne l’as pas décochée.' : 'Coche-la pour qu’elle ne soit plus proposée.'}</span></span>
            <Switch label="Au sale" on={!!draft.dirty} onChange={(v) => {
              setDraft({ ...draft, dirty: v || undefined });
              if (existing) { dispatch({ type: 'setDirty', ids: [existing.id], dirty: v }); toast(v ? 'Mise au sale' : 'De retour dans le dressing'); }
            }} />
          </div>
        </div>
        <button className="btn btn-primary btn-block" onClick={save}>{existing ? 'Enregistrer' : 'Ajouter au dressing'}</button>
        {existing && (!confirm ? (
          <button className="btn btn-ghost btn-block" style={{ marginTop: 8, color: 'var(--danger)' }} onClick={() => setConfirm(true)}><Trash2 size={17} /> Supprimer la pièce</button>
        ) : (
          <div className="card" style={{ padding: 16, marginTop: 12 }}>
            <p style={{ margin: '0 0 12px', fontWeight: 600 }}>Supprimer « {existing.name} » ?{inOutfits ? ` Les ${inOutfits} tenue(s) qui l’utilisent seront aussi retirées.` : ''}</p>
            <div className="row2">
              <button className="btn btn-secondary" onClick={() => setConfirm(false)}>Annuler</button>
              <button className="btn btn-danger" onClick={() => { dispatch({ type: 'deleteGarment', id: existing.id }); toast('Pièce supprimée'); onClose(); }}>Supprimer</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
