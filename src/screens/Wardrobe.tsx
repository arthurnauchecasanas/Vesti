import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, SlidersHorizontal, Plus, Heart, ScanLine, PencilLine, X, WashingMachine, Sparkles, CheckCircle2, Circle, ListChecks } from 'lucide-react';
import { useVesti } from '../store/store';
import { useNav } from '../lib/nav';
import { GarmentVisual } from '../components/GarmentVisual';
import { Chip, Sheet } from '../components/ui';
import { CATEGORIES, COLORS, STYLES, styleLabel } from '../domain/catalog';
import type { Category, StyleTag } from '../domain/types';

export function Wardrobe() {
  const { state, dispatch, toast } = useVesti();
  const nav = useNav();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Category | 'all' | 'dirty'>('all');
  const [colors, setColors] = useState<string[]>([]);
  const [styles, setStyles] = useState<StyleTag[]>([]);
  const [season, setSeason] = useState<number | null>(null);
  const [favOnly, setFavOnly] = useState(false);
  const [filters, setFilters] = useState(false);
  const [add, setAdd] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const toggleSel = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const exitSel = () => { setSelecting(false); setSelected([]); };
  const applyDirty = (dirty: boolean) => {
    const ids = selected.filter((id) => !!state.wardrobe.find((g) => g.id === id)?.dirty !== dirty);
    const n = ids.length;
    dispatch({ type: 'setDirty', ids, dirty });
    toast(dirty ? `${n} pièce${n > 1 ? 's' : ''} mise${n > 1 ? 's' : ''} au sale` : `${n} pièce${n > 1 ? 's' : ''} de retour dans le dressing`);
    exitSel();
  };
  const [sort, setSort] = useState<'recent' | 'worn' | 'name'>('recent');

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return state.wardrobe
      .filter((g) => cat === 'all' || (cat === 'dirty' ? g.dirty : g.category === cat))
      .filter((g) => !n || [g.name, g.color, g.material, g.brand, ...g.styles.map(styleLabel)].some((t) => t?.toLowerCase().includes(n)))
      .filter((g) => !colors.length || colors.includes(g.color))
      .filter((g) => !styles.length || g.styles.some((s) => styles.includes(s)))
      .filter((g) => season == null || g.warmth === season)
      .filter((g) => !favOnly || g.favorite)
      .sort((a, b) => sort === 'worn' ? b.wearCount - a.wearCount : sort === 'name' ? a.name.localeCompare(b.name) : b.createdAt.localeCompare(a.createdAt));
  }, [state.wardrobe, q, cat, colors, styles, season, favOnly, sort]);

  const dirtyCount = state.wardrobe.filter((g) => g.dirty).length;
  const activeFilters = colors.length + styles.length + (season != null ? 1 : 0) + (favOnly ? 1 : 0);
  const usedColors = COLORS.filter((c) => state.wardrobe.some((g) => g.color === c.name));
  const toggle = <T,>(arr: T[], v: T, set: (a: T[]) => void) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <>
      <header className="topbar">
        <h1 className="h1" style={{ fontSize: 32 }}>Mon dressing</h1>
        <div className="actions">
          {state.wardrobe.length > 0 && (selecting
            ? <button className="btn btn-soft btn-sm" onClick={exitSel}>Annuler</button>
            : <button className="btn btn-secondary btn-sm" aria-label="Sélectionner plusieurs pièces" onClick={() => setSelecting(true)}><ListChecks size={17} /> Sélectionner</button>)}
          {!selecting && <button className="icon-btn on" aria-label="Ajouter un vêtement" onClick={() => setAdd(true)}><Plus size={20} /></button>}
        </div>
      </header>

      {selecting && (
        <div className="sel-head">
          <span>{selected.length ? `${selected.length} sur ${list.length} sélectionnée${selected.length > 1 ? 's' : ''}` : 'Aucune pièce cochée'}</span>
          <button className="btn btn-primary btn-sm" onClick={() => setSelected(selected.length === list.length ? [] : list.map((g) => g.id))}>
            <CheckCircle2 size={16} /> {selected.length === list.length && list.length > 0 ? 'Tout désélectionner' : 'Tout sélectionner'}
          </button>
        </div>
      )}
      <label className="search">
        <Search size={18} className="muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une pièce, une couleur…" aria-label="Rechercher" />
        {q && <button aria-label="Effacer" onClick={() => setQ('')}><X size={16} /></button>}
        <button className="icon-btn plain" style={{ width: 36, height: 36, position: 'relative' }} aria-label="Filtres" onClick={() => setFilters(true)}>
          <SlidersHorizontal size={18} />
          {activeFilters > 0 && <span style={{ position: 'absolute', top: 2, right: 2, width: 16, height: 16, borderRadius: 9, background: 'var(--btn)', color: 'var(--on-btn)', fontSize: 10, display: 'grid', placeItems: 'center', fontWeight: 700 }}>{activeFilters}</span>}
        </button>
      </label>

      <div className="chips" style={{ marginTop: 14 }}>
        <Chip on={cat === 'all'} onClick={() => setCat('all')}>Tout <span className="count">{state.wardrobe.length}</span></Chip>
        {(dirtyCount > 0 || cat === 'dirty') && <Chip on={cat === 'dirty'} onClick={() => setCat('dirty')}><WashingMachine size={15} /> Au sale <span className="count">{dirtyCount}</span></Chip>}
        {CATEGORIES.map((c) => (
          <Chip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)}>{c.label} <span className="count">{state.wardrobe.filter((g) => g.category === c.id).length}</span></Chip>
        ))}
      </div>

      <div className="count-line">
        <span className="eyebrow">{list.length} pièce{list.length > 1 ? 's' : ''}</span>
        <select className="link" style={{ border: 0, background: 'transparent', fontSize: 14 }} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Trier">
          <option value="recent">Plus récentes</option><option value="worn">Plus portées</option><option value="name">De A à Z</option>
        </select>
      </div>

      {cat === 'dirty' && dirtyCount > 0 && (
        <div className="ai-note" style={{ marginTop: 0, alignItems: 'center' }}>
          <WashingMachine size={18} style={{ flex: 'none' }} /><span style={{ flex: 1 }}>Ces pièces ne sont plus proposées dans tes tenues.</span>
          <button className="btn btn-primary btn-sm" onClick={() => { dispatch({ type: 'setDirty', ids: state.wardrobe.filter((g) => g.dirty).map((g) => g.id), dirty: false }); setCat('all'); }}><Sparkles size={14} /> Tout est lavé</button>
        </div>
      )}
      {state.wardrobe.length === 0 ? (
        <div className="empty">
          <h2 className="h2">Ton dressing est vide</h2>
          <p>Scanne tes premières pièces ou explore VESTY avec un dressing de démonstration.</p>
          <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
            <button className="btn btn-primary" onClick={() => nav.go('scan')}><ScanLine size={18} /> Scanner un vêtement</button>
            <button className="btn btn-ghost" onClick={() => dispatch({ type: 'loadDemo' })}>Charger le dressing de démo</button>
          </div>
        </div>
      ) : list.length === 0 ? (
        <div className="empty"><h2 className="h2">Aucun résultat</h2><p>Essaie une autre recherche ou retire des filtres.</p></div>
      ) : (
        <div className="grid" style={selecting ? { paddingBottom: 130 } : undefined}>
          {list.map((g, i) => (
            <button key={g.id} className={`gcard${g.dirty ? ' dirty' : ''}${selected.includes(g.id) ? ' sel' : ''}`} style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}
              aria-pressed={selecting ? selected.includes(g.id) : undefined}
              onClick={() => (selecting ? toggleSel(g.id) : nav.openGarment(g.id))}>
              <div className="ph"><GarmentVisual g={g} />{g.favorite && <span className="fav"><Heart size={14} fill="currentColor" /></span>}{g.dirty && <span className="dirty-badge"><WashingMachine size={13} /> Au sale</span>}
                {selecting && <span className="sel-mark">{selected.includes(g.id) ? <CheckCircle2 size={26} fill="var(--ink)" color="#fff" /> : <Circle size={26} />}</span>}</div>
              <p className="nm">{g.name}</p>
              <p className="mt"><span className="swatch" style={{ background: g.colorHex }} />{g.color} · {g.styles[0] ? styleLabel(g.styles[0]) : ''}</p>
            </button>
          ))}
        </div>
      )}

      {selecting && document.querySelector('.device') && createPortal(
        <div className="selbar" role="toolbar" aria-label="Actions sur la sélection">
          <div className="selbar-top">
            <b>{selected.length ? `${selected.length} sélectionnée${selected.length > 1 ? 's' : ''}` : 'Touche les pièces à sélectionner'}</b>
            <button className="link" onClick={() => setSelected(selected.length === list.length ? [] : list.map((g) => g.id))}>
              {selected.length === list.length && list.length > 0 ? 'Tout désélectionner' : 'Tout sélectionner'}</button>
          </div>
          <div className="row2">
            <button className="btn btn-secondary" disabled={!selected.some((id) => state.wardrobe.find((g) => g.id === id)?.dirty)} onClick={() => applyDirty(false)}><Sparkles size={16} /> Au propre</button>
            <button className="btn btn-primary" disabled={!selected.length} onClick={() => applyDirty(true)}><WashingMachine size={17} /> Mettre au sale</button>
          </div>
        </div>, document.querySelector('.device')!)}

      {filters && (
        <Sheet title="Filtres" onClose={() => setFilters(false)}>
          <div className="field"><span>Couleur</span>
            <div className="chips wrap">{usedColors.map((c) => <Chip key={c.name} on={colors.includes(c.name)} onClick={() => toggle(colors, c.name, setColors)}><span className="swatch" style={{ background: c.hex }} />{c.name}</Chip>)}</div>
          </div>
          <div className="field"><span>Style</span>
            <div className="chips wrap">{STYLES.map((s) => <Chip key={s.id} on={styles.includes(s.id)} onClick={() => toggle(styles, s.id, setStyles)}>{s.label}</Chip>)}</div>
          </div>
          <div className="field"><span>Saison</span>
            <div className="chips wrap">{[[1, 'Été'], [2, 'Mi-saison'], [3, 'Hiver']].map(([v, l]) => <Chip key={v} on={season === v} onClick={() => setSeason(season === v ? null : (v as number))}>{l}</Chip>)}</div>
          </div>
          <div className="field"><span>Autres</span>
            <div className="chips wrap"><Chip on={favOnly} onClick={() => setFavOnly(!favOnly)}><Heart size={14} /> Favoris</Chip></div>
          </div>
          <div className="row2" style={{ marginTop: 8 }}>
            <button className="btn btn-secondary" onClick={() => { setColors([]); setStyles([]); setSeason(null); setFavOnly(false); }}>Tout effacer</button>
            <button className="btn btn-primary" onClick={() => setFilters(false)}>Voir {list.length}</button>
          </div>
        </Sheet>
      )}

      {add && (
        <Sheet title="Ajouter une pièce" onClose={() => setAdd(false)}>
          <div style={{ display: 'grid', gap: 10 }}>
            <button className="choice" onClick={() => { setAdd(false); nav.go('scan'); }}>
              <span className="ic"><ScanLine size={20} /></span><span><b>Scanner avec l’appareil photo</b><span>Reconnaissance automatique, plusieurs pièces à la suite</span></span>
            </button>
            <button className="choice" onClick={() => { setAdd(false); nav.openGarment('new'); }}>
              <span className="ic"><PencilLine size={20} /></span><span><b>Saisie manuelle</b><span>Décris la pièce en quelques secondes</span></span>
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
