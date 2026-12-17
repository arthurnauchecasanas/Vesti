import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Heart, ThumbsUp, ThumbsDown, Repeat, Check, Shirt, WashingMachine, CalendarHeart, Pencil, ShoppingBag, ExternalLink, X } from 'lucide-react';
import type { FormEvent } from 'react';
import { useVesti, MAX_OUTFIT_NAME } from '../store/store';
import { hasProfanity, PROFANITY_MESSAGE } from '../lib/profanity';
import { OutfitBoard } from '../components/OutfitBoard';
import { GarmentVisual } from '../components/GarmentVisual';
import { Sheet } from '../components/ui';
import { SourceBadge } from './Home';
import { alternativesFor, describe } from '../services/stylist/engine';
import { parseOccasion } from '../services/stylist/occasion';
import { suggestPurchase, readSkipped, skipIdea } from '../services/stylist/shopping';
import { categoryShort, styleLabel } from '../domain/catalog';
import type { Garment, Slot } from '../domain/types';
import { cx, isToday } from '../lib/util';

export function OutfitDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { state, dispatch, styleContext, toast } = useVesti();
  const o = state.outfits.find((x) => x.id === id);
  const [replace, setReplace] = useState<{ slot: Slot; current?: string } | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const [skipped, setSkipped] = useState(readSkipped);
  // Looking at an outfit is enough to make today count for the series.
  useEffect(() => { dispatch({ type: 'checkIn' }); }, [dispatch]);

  const pieces = useMemo(() => {
    if (!o) return [];
    const get = (gid?: string) => state.wardrobe.find((g) => g.id === gid);
    const list: { slot: Slot; g?: Garment }[] = [
      { slot: 'outerwear', g: get(o.items.outerwear) },
      { slot: 'top', g: get(o.items.top) },
      { slot: 'bottom', g: get(o.items.bottom) },
      { slot: 'shoes', g: get(o.items.shoes) },
      ...o.items.accessories.map((a) => ({ slot: 'accessory' as Slot, g: get(a) })),
    ];
    return list.filter((p) => p.g);
  }, [o, state.wardrobe]);

  const alts = useMemo(() => {
    if (!o || !replace) return [];
    const list = alternativesFor(replace.slot, o.items, styleContext(), replace.current);
    if (!list.length) return [];
    const hi = list[0].score, lo = list[list.length - 1].score;
    return list.map((a) => ({ ...a, pct: Math.round(hi === lo ? 90 : 62 + ((a.score - lo) / (hi - lo)) * 36) }));
  }, [o, replace, styleContext]);

  // One piece I don't own that would complete this look (whole wardrobe: laundry pieces are still mine).
  const idea = useMemo(() => {
    if (!o || state.profile.shopIdeas === false) return null;
    return suggestPurchase(o, { ...styleContext(), wardrobe: state.wardrobe, occasion: parseOccasion(o.occasion) }, skipped);
  }, [o, state.wardrobe, state.profile.shopIdeas, styleContext, skipped]);

  if (!o) return null;
  const worn = isToday(o.wornAt);
  const saveName = (e?: FormEvent) => {
    e?.preventDefault();
    if (naming === null) return;
    if (hasProfanity(naming)) { toast(PROFANITY_MESSAGE, 'error'); return; }
    if (naming.trim() !== (o.name ?? '')) dispatch({ type: 'renameOutfit', id, name: naming });
    setNaming(null);
  };

  return (
    <div className="page" role="dialog" aria-label={o.name || 'Tenue'}>
      <div className="screen">
        <header className="topbar">
          <button className="back" onClick={onClose}><ChevronLeft size={22} /> Retour</button>
          <div className="actions">
            <button className={cx('icon-btn', o.saved && 'on')} aria-label={o.saved ? 'Retirer des looks' : 'Sauvegarder'}
              onClick={() => { dispatch({ type: 'toggleSave', id }); toast(o.saved ? 'Retiré de tes looks' : 'Ajouté à tes looks'); }}>
              <Heart size={18} fill={o.saved ? 'currentColor' : 'none'} />
            </button>
          </div>
        </header>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}><SourceBadge o={o} />
          {o.weather && <span className="tag">{o.weather.tempC}°C</span>}</div>
        {o.occasion && <p className="occasion-tag"><CalendarHeart size={14} /> Pour : {o.occasion}</p>}
        {naming !== null ? (
          <form className="name-form" onSubmit={saveName}>
            <input className="input" autoFocus value={naming} maxLength={MAX_OUTFIT_NAME} placeholder="Nom de la tenue" aria-label="Nom de la tenue"
              onChange={(e) => setNaming(e.target.value)} onBlur={() => saveName()} onKeyDown={(e) => e.key === 'Escape' && setNaming(null)} enterKeyHint="done" />
          </form>
        ) : o.name ? (
          <button className="name-btn" onClick={() => setNaming(o.name ?? '')} aria-label={`Renommer « ${o.name} »`}>
            <h1 className="h1">{o.name}</h1><Pencil size={16} />
          </button>
        ) : (
          <button className="btn btn-soft btn-sm name-add" onClick={() => setNaming('')}><Pencil size={14} /> Donner un nom</button>
        )}
        <p className="lead">{o.explanation}</p>

        <div className="look" style={{ marginTop: 18 }}><OutfitBoard items={o.items} labels /></div>

        <section className="section">
          <div className="section-head"><h2 className="h2">Les pièces</h2><span className="muted small">Toutes issues de ton dressing</span></div>
          <div className="pieces">
            {pieces.map(({ slot, g }) => g && (
              <div className={cx('piece', g.dirty && 'dirty')} key={slot + g.id}>
                <div className="th"><GarmentVisual g={g} /></div>
                <div className="meta"><b>{g.name}</b><span>{g.dirty ? <span className="dirty-tag"><WashingMachine size={12} /> Au sale</span> : <>{categoryShort(g.category)} · {g.color}{g.styles[0] ? ` · ${styleLabel(g.styles[0])}` : ''}</>}</span></div>
                <button className={cx('icon-btn', g.dirty && 'on')} style={{ width: 40, height: 40 }} aria-label={g.dirty ? `Sortir ${g.name} du sale` : `Mettre ${g.name} au sale`} aria-pressed={!!g.dirty}
                  onClick={() => { dispatch({ type: 'setDirty', ids: [g.id], dirty: !g.dirty }); toast(g.dirty ? `${g.name} : de retour dans le dressing` : `${g.name} mise au sale`); }}>
                  <WashingMachine size={17} />
                </button>
                <button className="btn btn-soft btn-sm" onClick={() => setReplace({ slot, current: g.id })} aria-label={`Remplacer ${g.name}`}><Repeat size={15} /> Remplacer</button>
              </div>
            ))}
            {!o.items.outerwear && state.wardrobe.some((g) => g.category === 'outerwear') && (
              <button className="btn btn-ghost btn-block" onClick={() => setReplace({ slot: 'outerwear' })}>+ Ajouter une veste</button>
            )}
          </div>
        </section>

        {idea && (
          <section className="section">
            <div className="shop-idea">
              <div className="th"><GarmentVisual g={idea.garment} /></div>
              <div className="meta">
                <span className="eyebrow"><ShoppingBag size={12} /> {idea.mode === 'add' ? 'La pièce qui manque' : 'Une idée pour aller plus loin'}</span>
                <b>{idea.garment.name}</b>
                <p>{idea.reason}</p>
                <a className="btn btn-soft btn-sm" href={idea.url} target="_blank" rel="noopener noreferrer">Voir en boutique <ExternalLink size={14} /></a>
              </div>
              <button className="shop-close" aria-label="Pas intéressé" onClick={() => setSkipped(skipIdea(idea.garment.id))}><X size={16} /></button>
            </div>
          </section>
        )}

        <section className="section">
          <h2 className="h2" style={{ marginBottom: 12 }}>Ton avis</h2>
          <p className="muted small" style={{ marginTop: -4 }}>VESTY apprend de tes réactions pour affiner les prochaines propositions.</p>
          <div className="rate">
            <button className={cx('btn btn-secondary', o.feedback === 'like' && 'on-like')} onClick={() => dispatch({ type: 'feedback', id, value: o.feedback === 'like' ? undefined : 'like' })}>
              <ThumbsUp size={17} /> J’aime</button>
            <button className={cx('btn btn-secondary', o.feedback === 'dislike' && 'on-dislike')} onClick={() => dispatch({ type: 'feedback', id, value: o.feedback === 'dislike' ? undefined : 'dislike' })}>
              <ThumbsDown size={17} /> Pas pour moi</button>
          </div>
          <button className="btn btn-primary btn-block" style={{ marginTop: 10 }} disabled={worn}
            onClick={() => { dispatch({ type: 'wear', id }); toast('Bonne journée ! Tenue notée comme portée.'); }}>
            {worn ? <><Check size={18} /> Portée aujourd’hui</> : <><Shirt size={18} /> Je la porte aujourd’hui</>}
          </button>
          <button className="btn btn-secondary btn-block" style={{ marginTop: 10 }} onClick={() => {
            const ids = pieces.map((p) => p.g!.id);
            const allDirty = pieces.every((p) => p.g!.dirty);
            dispatch({ type: 'setDirty', ids, dirty: !allDirty });
            toast(allDirty ? 'Toute la tenue est de retour dans le dressing' : 'Tenue mise au sale : ces pièces ne seront plus proposées');
          }}>
            <WashingMachine size={18} /> {pieces.every((p) => p.g!.dirty) ? 'Sortir la tenue du sale' : 'Mettre la tenue au sale'}
          </button>
        </section>
      </div>

      {replace && (
        <Sheet title={replace.current ? 'Remplacer la pièce' : 'Ajouter une pièce'} onClose={() => setReplace(null)}>
          <p className="muted small" style={{ marginTop: 0 }}>Classées selon leur accord avec le reste de la tenue. Les pièces au sale ne sont pas proposées.</p>
          {alts.length === 0 && <p className="empty">Aucune autre pièce de cette catégorie dans ton dressing.</p>}
          {alts.map((a) => (
            <button key={a.garment.id} className="alt" onClick={() => {
              const ctx = styleContext();
              dispatch({ type: 'updateItems', id, items: a.items, explanation: describe(a.items, { ...ctx, wardrobe: state.wardrobe }).explanation });
              setReplace(null); toast('Pièce remplacée');
            }}>
              <span className="th"><GarmentVisual g={a.garment} /></span>
              <span><b style={{ fontSize: 14.5 }}>{a.garment.name}</b><br /><span className="muted small">{a.garment.color}{a.garment.material ? ` · ${a.garment.material}` : ''}</span></span>
              <span className="match">{a.pct}% accord</span>
            </button>
          ))}
        </Sheet>
      )}
    </div>
  );
}
