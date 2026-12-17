import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Heart, RefreshCw, ArrowRight, Sparkles, Check, ScanLine, Plus, Cpu, WashingMachine, Users, UserPlus, CalendarHeart } from 'lucide-react';
import { outfitIds } from '../services/stylist/taste';
import { useVesti } from '../store/store';
import { useNav } from '../lib/nav';
import { OutfitBoard } from '../components/OutfitBoard';
import { WeatherIcon, WeatherSheet } from '../components/WeatherSheet';
import { Logo, Progress } from '../components/ui';
import { readiness, canGenerate } from '../services/stylist/engine';
import { frenchDate, greeting, todayKey, cx } from '../lib/util';
import { WEATHER_LABEL } from '../domain/catalog';
import type { Outfit } from '../domain/types';
import { Avatar } from '../components/Avatar';
import { StreakCard } from '../components/StreakCard';
import { StreakSheet } from '../components/StreakSheet';
import { useFriends } from '../store/friends';
import { FriendAvatar, StreakPill } from '../components/FriendsSheet';
import { boardOf, isFresh, liveCurrent } from '../services/friends/share';
import { MAX_OCCASION, OCCASION_IDEAS } from '../services/stylist/occasion';

export function SourceBadge({ o }: { o: Outfit }) {
  return o.source === 'claude'
    ? <span className="source"><Sparkles size={13} /> Composé par Claude</span>
    : <span className="source local"><Cpu size={13} /> Moteur local</span>;
}

export function MiniOutfit({ o, onOpen }: { o: Outfit; onOpen: () => void }) {
  return (
    <button className="mini" onClick={onOpen}>
      <div className="frame"><OutfitBoard items={o.items} compact /></div>
      {o.name && <p className="t">{o.name}</p>}
      <p className="s">{o.saved && <Heart size={12} fill="currentColor" />}{o.source === 'claude' ? 'Claude' : 'Moteur local'}{o.feedback === 'like' ? ' · aimé' : ''}</p>
    </button>
  );
}

export function Home() {
  const { state, dispatch, generate, generating, ai } = useVesti();
  const nav = useNav();
  const friends = useFriends();
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [moreBusy, setMoreBusy] = useState(false);
  const [streakOpen, setStreakOpen] = useState(false);
  const ready = readiness(state.wardrobe);
  const dirtyIds = new Set(state.wardrobe.filter((g) => g.dirty).map((g) => g.id));
  const hasDirty = (o: Outfit) => outfitIds(o).some((id) => dirtyIds.has(id));
  const cleanReady = canGenerate(state.wardrobe.filter((g) => !g.dirty));
  const today = state.todayDate === todayKey() ? state.outfits.find((o) => o.id === state.todayOutfitId) : undefined;
  const asked = useRef(false);

  // First look of the day: computed locally on open (instant, no AI consent prompt).
  useEffect(() => {
    if (!state.onboarded || !cleanReady || today || asked.current) return;
    asked.current = true;
    generate({ today: true, forceLocal: true }).then(() => {
      if (state.outfits.length < 3) generate({ count: 3, forceLocal: true });
    });
  }, [state.onboarded, cleanReady, today, generate, state.outfits.length]);

  const inspirations = state.outfits.filter((o) => o.id !== today?.id && !o.saved && o.feedback !== 'dislike' && !hasDirty(o)).slice(0, 6);
  const saved = state.outfits.filter((o) => o.saved);
  const name = state.profile.name.trim();

  const more = async () => { dispatch({ type: 'checkIn' }); setMoreBusy(true); await generate({ count: 3 }); setMoreBusy(false); };

  return (
    <>
      <header className="topbar">
        <Logo />
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="icon-btn f-top" aria-label={`Mes amis${friends.data.incoming.length ? `, ${friends.data.incoming.length} demande(s)` : ''}`} onClick={() => friends.openSheet()}>
            <Users size={19} />{friends.data.incoming.length > 0 && <span className="f-badge">{friends.data.incoming.length}</span>}
          </button>
          <button className="icon-btn avatar-btn" aria-label="Profil" onClick={() => nav.go('profile')}>
            <Avatar src={state.profile.avatar} name={name} size={state.profile.avatar ? 44 : 30} />
          </button>
        </div>
      </header>

      <section className="hello">
        <h1 className="h1">{greeting()}{name ? `, ${name}` : ''}<span className="serif-i">.</span></h1>
        <div className="hello-meta">
          <span className="eyebrow">{frenchDate()}</span>
          <button className="weather-pill" onClick={() => setWeatherOpen(true)} aria-label="Changer la météo">
            <WeatherIcon c={state.weather.condition} /> {state.weather.tempC}°C · {WEATHER_LABEL[state.weather.condition]}
            {state.weather.source === 'demo' && <span className="muted" style={{ fontWeight: 500 }}>· démo</span>}
          </button>
        </div>
      </section>

      {state.onboarded && <StreakCard onOpen={() => setStreakOpen(true)} />}

      {!ready.ready ? (
        <section className="card build-card">
          <p className="eyebrow">Ton dressing prend forme</p>
          <h2 className="h2" style={{ marginTop: 4 }}>{ready.count} pièce{ready.count > 1 ? 's' : ''} sur {ready.target}</h2>
          <div style={{ marginTop: 14 }}><Progress value={ready.progress} /></div>
          <div className="build-steps">
            {[['un haut', 'Ajoute un haut'], ['un bas', 'Ajoute un bas'], ['une paire de chaussures', 'Ajoute des chaussures']].map(([k, label]) => (
              <div key={k} className={cx('build-step', !ready.missing.includes(k) && 'done')}>
                <span className="dot">{!ready.missing.includes(k) ? <Check size={14} /> : <Plus size={14} />}</span><span>{label}</span>
              </div>
            ))}
          </div>
          <p className="muted small" style={{ margin: '0 0 14px' }}>Dès qu’un haut, un bas et des chaussures sont enregistrés, ton premier look apparaît ici.</p>
          <div style={{ display: 'grid', gap: 8 }}>
            <button className="btn btn-primary btn-block" onClick={() => nav.go('scan')}><ScanLine size={18} /> Scanner un vêtement</button>
            <button className="btn btn-ghost btn-block" onClick={() => dispatch({ type: 'loadDemo' })}>Essayer avec un dressing de démo</button>
          </div>
        </section>
      ) : (
        <section className="look" aria-labelledby="look-title">
          <div className="look-head">
            <span className="eyebrow" style={{ color: 'var(--brown)' }}>Ton look du jour</span>
            {today && <SourceBadge o={today} />}
          </div>
          <div style={{ marginTop: 14 }}>
            {generating ? (
              <div className="loading-board"><div><p>{ai && state.engine === 'auto' ? 'Claude compose ta tenue…' : 'Composition en cours…'}</p><span className="muted small">Uniquement avec les pièces de ton dressing</span></div></div>
            ) : today ? (
              <button onClick={() => nav.openOutfit(today.id)} style={{ width: '100%', display: 'block' }} aria-label="Voir la tenue complète">
                <OutfitBoard items={today.items} />
              </button>
            ) : !cleanReady ? (
              <div className="loading-board" style={{ animation: 'none' }}><div style={{ padding: 20 }}><WashingMachine size={26} style={{ margin: '0 auto 8px' }} /><p style={{ animation: 'none' }}>Trop de pièces au sale</p>
                <span className="muted small">Il manque un haut, un bas ou des chaussures propres. Sors des pièces du sale dans ton dressing.</span>
                <button className="btn btn-primary btn-sm" style={{ marginTop: 14 }} onClick={() => nav.go('wardrobe')}>Ouvrir le dressing</button></div></div>
            ) : <div className="loading-board"><p>Préparation…</p></div>}
          </div>
          {today && !generating && hasDirty(today) && (
            <div className="ai-note warn" style={{ position: 'relative', zIndex: 1, alignItems: 'center', margin: '12px 0 0' }}>
              <WashingMachine size={18} style={{ flex: 'none' }} /><span style={{ flex: 1 }}>Une pièce de ce look est au sale.</span>
              {cleanReady && <button className="btn btn-primary btn-sm" onClick={() => generate({ today: true })}>Autre tenue</button>}
            </div>
          )}
          {today && <>
            {today.name && <h2 className="h2 look-title" id="look-title">{today.name}</h2>}
            <p className="look-why">{today.explanation}</p>
            <div className="look-actions">
              <button className="btn btn-primary" onClick={() => nav.openOutfit(today.id)}>Voir la tenue complète <ArrowRight size={17} /></button>
              <button className="icon-btn" style={{ width: 50, height: 50 }} aria-label="Générer une autre tenue" disabled={generating}
                onClick={() => { dispatch({ type: 'checkIn' }); generate({ today: true }); }}>
                <RefreshCw size={19} className={generating ? 'spin' : ''} />
              </button>
              <button className={cx('icon-btn', today.saved && 'on')} style={{ width: 50, height: 50 }} aria-label={today.saved ? 'Retirer des looks' : 'Sauvegarder le look'}
                onClick={() => dispatch({ type: 'toggleSave', id: today.id })}>
                <Heart size={19} fill={today.saved ? 'currentColor' : 'none'} />
              </button>
            </div>
          </>}
        </section>
      )}

      {ready.ready && <OccasionCard />}

      {state.onboarded && <FriendsLooks />}

      {ready.ready && (
        <section className="section">
          <div className="section-head">
            <h2 className="h2">Autres inspirations</h2>
            <button className="link" onClick={more} disabled={moreBusy}>{moreBusy ? 'Création…' : 'Nouvelles idées'} {!moreBusy && <Sparkles size={14} />}</button>
          </div>
          <div className="rail">
            {moreBusy && [0, 1].map((i) => <div key={i} className="mini"><div className="loading-board" style={{ aspectRatio: '1/1.15' }} /></div>)}
            {inspirations.map((o) => <MiniOutfit key={o.id} o={o} onOpen={() => nav.openOutfit(o.id)} />)}
          </div>
          {!ai && <p className="muted small" style={{ margin: '4px 0 0' }}>Propositions du moteur local. Connecte Claude pour des tenues composées par IA (voir Profil).</p>}
        </section>
      )}

      {ready.ready && (
        <section className="section">
          <div className="section-head"><h2 className="h2">Looks sauvegardés</h2><span className="muted small">{saved.length}</span></div>
          <div className="rail">
            {saved.map((o) => <MiniOutfit key={o.id} o={o} onOpen={() => nav.openOutfit(o.id)} />)}
            {saved.length === 0 && <div className="add-tile" style={{ height: 190 }}><div><Heart size={20} style={{ margin: '0 auto 8px' }} />Touche le cœur d’une tenue pour la retrouver ici.</div></div>}
          </div>
        </section>
      )}

      {weatherOpen && <WeatherSheet onClose={() => setWeatherOpen(false)} />}
      {streakOpen && <StreakSheet onClose={() => setStreakOpen(false)} />}
    </>
  );
}

/** Today's outfits that my friends made visible, with their series. */
function FriendsLooks() {
  const f = useFriends();
  const looks = f.data.friends.filter((fr) => fr.share?.outfit && isFresh(fr.share.outfit));
  if (f.loading) return null;
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="h2">Les looks de mes amis</h2>
        <button className="link" onClick={() => f.openSheet()}>{f.data.friends.length ? `${f.data.friends.length} ami${f.data.friends.length > 1 ? 's' : ''}` : 'Ajouter'}</button>
      </div>
      <div className="rail">
        {looks.map((fr) => (
          <button key={fr.id} className="mini f-mini" onClick={() => f.openSheet({ friendId: fr.id })}>
            <div className="frame"><OutfitBoard {...boardOf(fr.share!.outfit!)} compact /></div>
            <p className="t f-mini-who"><FriendAvatar name={fr.name} size={22} />{fr.name}</p>
            <p className="s">{fr.share?.streak ? <StreakPill current={liveCurrent(fr.share.streak)} patch={fr.share.streak.patch} /> : fr.share!.outfit!.title || 'Look du jour'}</p>
          </button>
        ))}
        <button className="add-tile f-add-tile" onClick={() => f.openSheet()}>
          <div><UserPlus size={20} style={{ margin: '0 auto 8px' }} />{looks.length ? 'Ajouter un ami' : f.data.friends.length ? 'Tes amis n’ont pas encore partagé leur look du jour' : 'Ajoute tes amis par QR code ou code d’ami'}</div>
        </button>
      </div>
    </section>
  );
}

/** "Where are you going?": an outfit for one event only (restaurant date, job interview…). */
function OccasionCard() {
  const { state, generate, generating, toast } = useVesti();
  const nav = useNav();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const cleanReady = canGenerate(state.wardrobe.filter((g) => !g.dirty));
  const submit = async (e?: FormEvent, value = text) => {
    e?.preventDefault();
    const occasion = value.trim();
    if (!occasion || busy || generating) return;
    if (!cleanReady) { toast('Il manque un haut, un bas ou des chaussures propres.', 'error'); return; }
    setBusy(true);
    const [o] = await generate({ occasion });
    setBusy(false);
    if (o) nav.openOutfit(o.id);
  };
  return (
    <section className="section">
      <form className="card occasion" onSubmit={submit}>
        <div className="occasion-head"><CalendarHeart size={20} /><h2 className="h2">Une occasion ?</h2></div>
        <p className="muted small" style={{ margin: '0 0 12px' }}>Dis où tu vas, VESTY compose une tenue rien que pour ça, avec ton dressing.</p>
        <label className="sr-only" htmlFor="occasion-input">Où vas-tu ?</label>
        <div className="occasion-row">
          <input id="occasion-input" className="input" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_OCCASION}
            placeholder="Ex. un restau en amoureux ce soir" enterKeyHint="go" autoComplete="off" />
          <button type="submit" className="btn btn-primary" disabled={!text.trim() || busy || generating}>{busy ? <RefreshCw size={17} className="spin" /> : <Sparkles size={17} />}<span>{busy ? 'Je compose…' : 'Ma tenue'}</span></button>
        </div>
        <div className="chips occasion-ideas">
          {OCCASION_IDEAS.map((idea) => <button key={idea} type="button" className="chip" disabled={busy || generating} onClick={() => { setText(idea); submit(undefined, idea); }}>{idea}</button>)}
        </div>
      </form>
    </section>
  );
}
