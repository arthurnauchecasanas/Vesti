import { useState } from 'react';
import { Sparkles, ChevronLeft } from 'lucide-react';
import { useVesti } from '../store/store';
import { useNav } from '../lib/nav';
import { GarmentVisual } from '../components/GarmentVisual';
import { outfitIds } from '../services/stylist/taste';
import { CATEGORIES, COLORS } from '../domain/catalog';
import type { Garment, OutfitItems } from '../domain/types';
import { streakOf } from '../store/store';
import { Patch } from '../components/Patch';
import { StreakSheet } from '../components/StreakSheet';
import { patchState } from '../services/streak/streak';
import { todayKey } from '../lib/util';

/** Full-screen statistics page, opened from the « Mes statistiques » button in Profile. */
export function StatsPage({ onClose }: { onClose: () => void }) {
  return (
    <div className="page" role="dialog" aria-label="Statistiques">
      <div className="screen">
        <header className="topbar">
          <button className="back" onClick={onClose}><ChevronLeft size={22} /> Profil</button>
        </header>
        <h1 className="h1" style={{ fontSize: 34, margin: '0 0 18px' }}>Statistiques</h1>
        <Stats />
      </div>
    </div>
  );
}

/** Wardrobe statistics: series card, key figures, most and least worn, palette, categories. */
export function Stats() {
  const { state, generate } = useVesti();
  const nav = useNav();
  const [busy, setBusy] = useState<string | null>(null);
  const [streakOpen, setStreakOpen] = useState(false);
  const streak = streakOf(state);
  const w = state.wardrobe;
  const used = new Set(state.outfits.flatMap(outfitIds));
  const usedPct = w.length ? Math.round((w.filter((g) => used.has(g.id)).length / w.length) * 100) : 0;
  const most = [...w].sort((a, b) => b.wearCount - a.wearCount).slice(0, 5);
  const maxWear = Math.max(1, ...most.map((g) => g.wearCount));
  const least = [...w].sort((a, b) => (a.wearCount + (used.has(a.id) ? 100 : 0)) - (b.wearCount + (used.has(b.id) ? 100 : 0))).slice(0, 4);
  const saved = state.outfits.filter((o) => o.saved).length;
  const palette = COLORS.map((c) => ({ ...c, n: w.filter((g) => g.color === c.name).length })).filter((c) => c.n).sort((a, b) => b.n - a.n);

  const styleWith = async (g: Garment) => {
    setBusy(g.id);
    const keep: Partial<OutfitItems> = g.category === 'accessory' ? { accessories: [g.id] } : { [g.category]: g.id };
    const [o] = await generate({ keep });
    setBusy(null);
    if (o) nav.openOutfit(o.id);
  };

  const R = 44, C = 2 * Math.PI * R;

  return (
    <>
      <button className="card streak-stat" onClick={() => setStreakOpen(true)}>
        <Patch size={30} state={patchState(streak, todayKey())} id={streak.patch} />
        <span className="grow"><b>Série : {streak.current} jour{streak.current > 1 ? 's' : ''}</b><br /><span className="muted small">Record {streak.best} · {streak.reached.length} badge{streak.reached.length > 1 ? 's' : ''} sur 8 · voir mes récompenses</span></span>
      </button>
      {streakOpen && <StreakSheet onClose={() => setStreakOpen(false)} />}
      {w.length === 0 ? <div className="empty"><h2 className="h2">Pas encore de données</h2><p>Ajoute des vêtements pour voir tes statistiques.</p></div> : <>
        <div className="kpis">
          <div className="kpi dark"><div className="v">{w.length}</div><div className="l">Vêtements enregistrés</div></div>
          <div className="kpi"><div className="v">{state.generatedCount}</div><div className="l">Tenues générées</div></div>
          <div className="kpi"><div className="v">{saved}</div><div className="l">Looks sauvegardés</div></div>
          <div className="kpi"><div className="v">{state.outfits.filter((o) => o.feedback === 'like').length}</div><div className="l">Tenues aimées</div></div>
        </div>

        <section className="card ring" style={{ marginTop: 12 }}>
          <svg width="108" height="108" viewBox="0 0 108 108" role="img" aria-label={`${usedPct} % du dressing utilisé`} style={{ flex: 'none' }}>
            <circle cx="54" cy="54" r={R} fill="none" stroke="var(--cream)" strokeWidth="10" />
            <circle cx="54" cy="54" r={R} fill="none" stroke="var(--brown)" strokeWidth="10" strokeLinecap="round"
              strokeDasharray={`${(usedPct / 100) * C} ${C}`} transform="rotate(-90 54 54)" style={{ transition: 'stroke-dasharray .8s var(--ease)' }} />
            <text x="54" y="62" textAnchor="middle" fontFamily="Manrope, system-ui, sans-serif" fontWeight="700" fontSize="24" fill="var(--ink)">{usedPct}%</text>
          </svg>
          <div><h3 className="h3">Du dressing utilisé dans tes tenues</h3>
            <p className="muted small" style={{ margin: '4px 0 0' }}>{used.size} pièce{used.size > 1 ? 's' : ''} sur {w.length} apparaissent dans au moins une composition.</p></div>
        </section>

        <section className="section">
          <div className="section-head"><h2 className="h2">Les plus portés</h2></div>
          <div className="card bars">
            {most.map((g) => (
              <button key={g.id} className="bar-row" style={{ textAlign: 'left' }} onClick={() => nav.openGarment(g.id)}>
                <span className="th"><GarmentVisual g={g} /></span>
                <span><span className="nm" style={{ display: 'block' }}>{g.name}</span><span className="track" style={{ display: 'block' }}><i style={{ width: `${(g.wearCount / maxWear) * 100}%` }} /></span></span>
                <span className="n">{g.wearCount}×</span>
              </button>
            ))}
          </div>
        </section>

        <section className="section">
          <div className="section-head"><h2 className="h2">À redécouvrir</h2><span className="muted small">Peu utilisés</span></div>
          <div className="pieces">
            {least.map((g) => (
              <div className="piece" key={g.id}>
                <div className="th"><GarmentVisual g={g} /></div>
                <div className="meta"><b>{g.name}</b><span>Portée {g.wearCount} fois{used.has(g.id) ? '' : ' · jamais proposée'}</span></div>
                <button className="btn btn-soft btn-sm" disabled={!!busy || !!g.dirty} title={g.dirty ? 'Au sale' : undefined} onClick={() => styleWith(g)}><Sparkles size={14} /> {busy === g.id ? '…' : 'Styler'}</button>
              </div>
            ))}
          </div>
        </section>

        <section className="section">
          <div className="section-head"><h2 className="h2">Ta palette</h2></div>
          <div className="palette" role="img" aria-label="Répartition des couleurs">{palette.map((c) => <i key={c.name} title={`${c.name} : ${c.n}`} style={{ width: `${(c.n / w.length) * 100}%`, background: c.hex }} />)}</div>
          <div className="chips wrap" style={{ marginTop: 12 }}>{palette.slice(0, 6).map((c) => <span key={c.name} className="tag"><span className="swatch" style={{ background: c.hex, marginRight: 6, width: 10, height: 10 }} />{c.name} · {c.n}</span>)}</div>
        </section>

        <section className="section">
          <div className="section-head"><h2 className="h2">Par catégorie</h2></div>
          <div className="card bars">
            {CATEGORIES.map((c) => { const n = w.filter((g) => g.category === c.id).length; return (
              <div key={c.id} className="bar-row" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
                <span><span className="nm" style={{ display: 'block' }}>{c.label}</span><span className="track" style={{ display: 'block' }}><i style={{ width: `${(n / w.length) * 100}%`, background: 'var(--ink)' }} /></span></span>
                <span className="n">{n}</span>
              </div>); })}
          </div>
        </section>
      </>}
    </>
  );
}
