import { useState } from 'react';
import { Sparkles, Cpu, RotateCcw, Shirt, Trash2, KeyRound, LogIn, LogOut, UserPlus, Cloud, CloudOff, UserX, Users } from 'lucide-react';
import { useFriends } from '../store/friends';
import { useAuth } from '../store/auth';
import { AccountSheet, type AccountMode } from '../components/AccountSheet';
import { useVesti } from '../store/store';
import { Chip, Logo, Segmented, Switch } from '../components/ui';
import { COLORS, FITS, STYLES } from '../domain/catalog';
import { StyleIcon } from '../components/StyleIcon';
import { describeTaste } from '../services/stylist/taste';
import type { StyleTag } from '../domain/types';
import { Check } from 'lucide-react';
import { setAppearance, useAppearance } from '../lib/theme';
import { themeChoice } from '../services/streak/theme';
import { STREAK_THEMES, unlockedThemes } from '../services/streak/streak';
import { streakOf } from '../store/store';
import { Patch } from '../components/Patch';
import { StreakSheet } from '../components/StreakSheet';
import { patchState } from '../services/streak/streak';
import { todayKey } from '../lib/util';

export function Profile() {
  const { state, dispatch, ai, aiReady, toast, storageWarning, sync, flush } = useVesti();
  const auth = useAuth();
  const friends = useFriends();
  const p = state.profile;
  const [confirmReset, setConfirmReset] = useState(false);
  const [sheet, setSheet] = useState<AccountMode | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const logout = async (force = false) => {
    setBusy(true);
    if (!force && !(await flush())) { setBusy(false); setConfirmLogout(true); return; }
    await auth.logout();
  };
  const deleteAccount = async () => {
    setBusy(true);
    try { await auth.deleteAccount(); } catch { setBusy(false); toast('Suppression impossible pour le moment, réessaie.', 'error'); }
  };
  const syncLabel = sync === 'saving' ? 'Sauvegarde en cours…' : sync === 'saved' ? 'Dressing sauvegardé sur ton compte' : 'Modifications en attente d’envoi (hors connexion ?)';
  const { appearance } = useAppearance();
  const set = (patch: Partial<typeof p>) => dispatch({ type: 'profile', profile: patch });
  const themeName = themeChoice(state).name;
  const streak = streakOf(state);
  const [streakOpen, setStreakOpen] = useState(false);
  const toggle = (key: 'styles' | 'dislikedStyles', s: StyleTag) => {
    const other = key === 'styles' ? 'dislikedStyles' : 'styles';
    set({ [key]: p[key].includes(s) ? p[key].filter((x) => x !== s) : [...p[key], s], [other]: p[other].filter((x) => x !== s) });
  };

  return (
    <>
      <header className="topbar"><h1 className="h1" style={{ fontSize: 34 }}>Profil</h1></header>
      {storageWarning && <div className="banner">{storageWarning}</div>}

      <section className="card" style={{ padding: 16, display: 'flex', gap: 14, alignItems: 'center' }}>
        <div className="avatar">{(p.name || 'V').charAt(0).toUpperCase()}</div>
        <label className="field" style={{ margin: 0, flex: 1 }}><span>Prénom</span>
          <input className="input" value={p.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ton prénom" maxLength={30} />
        </label>
      </section>

      <section className="section">
        <div className="list">
          <button className="list-row" onClick={() => setStreakOpen(true)}>
            <Patch size={22} state={patchState(streak, todayKey())} id={streak.patch} />
            <span className="grow"><b>Ma série et mes récompenses</b><br /><span className="muted small">{streak.current} jour{streak.current > 1 ? 's' : ''} · record {streak.best} · {streak.reached.length} badge{streak.reached.length > 1 ? 's' : ''}</span></span>
          </button>
          <button className="list-row" onClick={() => friends.openSheet()}>
            <Users size={22} />
            <span className="grow"><b>Mes amis</b><br /><span className="muted small">{friends.data.friends.length} ami{friends.data.friends.length > 1 ? 's' : ''} · QR code et code d’ami · tenue {(p.outfitVisibility ?? 'private') === 'private' ? 'privée' : 'visible par mes amis'}</span></span>
            {friends.data.incoming.length > 0 && <span className="count-dot">{friends.data.incoming.length}</span>}
          </button>
        </div>
        {streakOpen && <StreakSheet onClose={() => setStreakOpen(false)} />}
      </section>

      <section className="section">
        <div className="section-head"><h2 className="h2">Mon style</h2></div>
        <div className="chips wrap">{STYLES.map((s) => <Chip key={s.id} on={p.styles.includes(s.id)} onClick={() => toggle('styles', s.id)}><StyleIcon style={s.id} />{s.label}</Chip>)}</div>
        <h3 className="h3" style={{ margin: '20px 0 10px' }}>Styles que je n’aime pas</h3>
        <div className="chips wrap">{STYLES.map((s) => <Chip key={s.id} neg on={p.dislikedStyles.includes(s.id)} onClick={() => toggle('dislikedStyles', s.id)}><StyleIcon style={s.id} />{s.label}</Chip>)}</div>
      </section>

      <section className="section">
        <div className="section-head"><h2 className="h2">Couleurs préférées</h2></div>
        <p className="muted small" style={{ margin: '-6px 0 12px' }}>Elles guident les tenues proposées, et la couleur du thème habille toute l’app.</p>
        <div className="color-grid">
          {COLORS.map((c) => { const on = p.favoriteColors.includes(c.name); return (
            <button key={c.name} className={`color-dot${on ? ' on' : ''}`} style={{ background: c.hex }} aria-label={c.name} aria-pressed={on}
              onClick={() => set(on ? { favoriteColors: p.favoriteColors.filter((x) => x !== c.name), ...(p.themeColor === c.name ? { themeColor: undefined } : {}) }
              : { favoriteColors: [...p.favoriteColors, c.name], themeColor: c.name })}>{on && <Check size={16} className="ck" />}</button>); })}
        </div>
      </section>

      <section className="section">
        <div className="section-head"><h2 className="h2">Thème de l’app</h2></div>
        <div className="chips wrap">
          <Chip on={themeName === null} onClick={() => set({ themeColor: null })}><span className="swatch" style={{ background: '#c9cbd2' }} />Original</Chip>
          {p.favoriteColors.map((name) => { const c = COLORS.find((x) => x.name === name); return c && (
            <Chip key={name} on={themeName === name} onClick={() => set({ themeColor: name })}><span className="swatch" style={{ background: c.hex }} />{name}</Chip>); })}
          {unlockedThemes(streak).map((name) => (
            <Chip key={name} on={themeName === name} onClick={() => set({ themeColor: name })}><span className="swatch" style={{ background: STREAK_THEMES[name] }} />{name} 🧵</Chip>))}
        </div>
        {!p.favoriteColors.length && <p className="muted small" style={{ margin: '10px 0 0' }}>Choisis une couleur préférée ci-dessus pour teinter l’app.</p>}
        <div className="field" style={{ marginTop: 18 }}><span>Apparence</span>
          <Segmented label="Apparence" value={appearance} onChange={setAppearance}
            options={[{ id: 'light', label: 'Clair' }, { id: 'dark', label: 'Sombre' }, { id: 'auto', label: 'Auto' }]} /></div>
        <p className="muted small" style={{ margin: '-4px 0 0' }}>Auto suit le réglage clair ou sombre de ton téléphone.</p>
      </section>

      <section className="section">
        <div className="section-head"><h2 className="h2">Préférences de tenue</h2></div>
        <div className="field"><span>Coupe</span><Segmented label="Coupe" value={p.fit} onChange={(v) => set({ fit: v })} options={FITS} /></div>
        <label className="field"><span>Formalité · {['', 'Très décontractée', 'Décontractée', 'Polyvalente', 'Habillée', 'Très habillée'][p.formality]}</span>
          <input className="range" type="range" min={1} max={5} value={p.formality} onChange={(e) => set({ formality: Number(e.target.value) })} /></label>
        <div className="field"><span>Accessoires</span><Segmented label="Accessoires" value={p.accessories} onChange={(v) => set({ accessories: v })}
          options={[{ id: 'minimal', label: 'Minimal' }, { id: 'equilibre', label: 'Équilibré' }, { id: 'genereux', label: 'Généreux' }]} /></div>
        <div className="field"><span>Couleurs dans les tenues</span><Segmented label="Audace des couleurs" value={p.colorBoldness} onChange={(v) => set({ colorBoldness: v })}
          options={[{ id: 'neutre', label: 'Neutres' }, { id: 'equilibre', label: 'Équilibré' }, { id: 'audacieux', label: 'Audacieux' }]} /></div>
        <div className="list"><div className="list-row"><span className="grow"><b>Superpositions</b><br /><span className="muted small">Ajouter une veste même quand il fait doux</span></span><Switch label="Superpositions" on={p.layering} onChange={(v) => set({ layering: v })} /></div></div>
      </section>

      <section className="section">
        <div className="section-head"><h2 className="h2">Intelligence artificielle</h2></div>
        <div className="list">
          <div className="list-row">
            <span className={`status-dot${ai ? ' on' : ''}`} />
            <span className="grow"><b>{!aiReady ? 'Vérification…' : ai ? ai.label : 'Claude non connecté'}</b><br />
              <span className="muted small">{ai ? `Reconnaissance photo ${ai.supportsImages ? 'active' : 'indisponible'} · génération de tenues active` : 'Le moteur local (règles de style, sans IA) compose les tenues.'}</span></span>
          </div>
          {ai && <div className="list-row">
            <span className="grow"><b>Tenues composées par Claude</b><br /><span className="muted small">Sinon, moteur local instantané</span></span>
            <Switch label="Utiliser Claude" on={state.engine === 'auto'} onChange={(v) => dispatch({ type: 'engine', engine: v ? 'auto' : 'local' })} />
          </div>}
          <div className="list-row"><span className="grow"><b>Ce que VESTY a appris</b><br /><span className="muted small">{describeTaste(state.taste, state.wardrobe)}</span></span></div>
        </div>
        {!ai && aiReady && <div className="config"><KeyRound size={14} style={{ verticalAlign: -2 }} /> Pour activer Claude : ajoute la variable <code>ANTHROPIC_API_KEY</code> dans les réglages du site (Netlify, Environment variables), puis redéploie (voir README).</div>}
      </section>

      <section className="section">
        <div className="section-head"><h2 className="h2">Compte et données</h2></div>
        <div className="list">
          {auth.session ? (<>
            <div className="list-row">{sync === 'pending' ? <CloudOff size={18} /> : <Cloud size={18} />}<span className="grow"><b>{auth.session.user.email}</b><br /><span className="muted small">{syncLabel}</span></span></div>
            <button className="list-row" disabled={busy} onClick={() => logout()}><LogOut size={18} /><span className="grow">Se déconnecter</span></button>
          </>) : auth.available ? (<>
            <div className="list-row"><Cpu size={18} /><span className="grow"><b>Mode invité</b><br /><span className="muted small">Tes données restent sur cet appareil. Crée un compte pour les sauvegarder et les retrouver partout.</span></span></div>
            <button className="list-row" onClick={() => setSheet('signup')}><UserPlus size={18} /><span className="grow"><b>Créer un compte</b></span></button>
            <button className="list-row" onClick={() => setSheet('login')}><LogIn size={18} /><span className="grow">Se connecter</span></button>
          </>) : (
            <div className="list-row"><Cpu size={18} /><span className="grow"><b>Profil local</b><br /><span className="muted small">{auth.available === null ? 'Vérification des comptes…' : 'Tes données restent sur cet appareil. Les comptes ne sont pas disponibles sur cette version.'}</span></span></div>
          )}
          <button className="list-row" onClick={() => { dispatch({ type: 'loadDemo' }); toast('Dressing de démo ajouté'); }}><Shirt size={18} /><span className="grow">Ajouter le dressing de démo</span></button>
          <button className="list-row" onClick={() => setConfirmReset(true)}><Trash2 size={18} color="var(--danger)" /><span className="grow" style={{ color: 'var(--danger)' }}>Tout réinitialiser</span></button>
          {auth.session && <button className="list-row" onClick={() => setConfirmDelete(true)}><UserX size={18} color="var(--danger)" /><span className="grow" style={{ color: 'var(--danger)' }}>Supprimer mon compte</span></button>}
        </div>
        {confirmLogout && (
          <div className="card" style={{ padding: 16, marginTop: 12 }}>
            <p style={{ margin: '0 0 12px', fontWeight: 600 }}>Tes dernières modifications n’ont pas pu être envoyées (pas de connexion ?). Si tu te déconnectes maintenant, elles seront perdues.</p>
            <div className="row2">
              <button className="btn btn-secondary" onClick={() => setConfirmLogout(false)}>Rester connecté</button>
              <button className="btn btn-danger" disabled={busy} onClick={() => logout(true)}><LogOut size={16} /> Déconnecter</button>
            </div>
          </div>
        )}
        {confirmDelete && (
          <div className="card" style={{ padding: 16, marginTop: 12 }}>
            <p style={{ margin: '0 0 12px', fontWeight: 600 }}>Supprimer définitivement ton compte et le dressing sauvegardé en ligne ? Cette action est irréversible.</p>
            <div className="row2">
              <button className="btn btn-secondary" onClick={() => setConfirmDelete(false)}>Annuler</button>
              <button className="btn btn-danger" disabled={busy} onClick={deleteAccount}><UserX size={16} /> Supprimer</button>
            </div>
          </div>
        )}
        {sheet && <AccountSheet mode={sheet} onClose={() => setSheet(null)} />}
        {confirmReset && (
          <div className="card" style={{ padding: 16, marginTop: 12 }}>
            <p style={{ margin: '0 0 12px', fontWeight: 600 }}>{auth.session ? 'Effacer ton dressing, tes tenues et tes préférences, aussi sur ton compte ? L’introduction se relancera.' : 'Effacer ton dressing, tes tenues et tes préférences ? L’introduction se relancera.'}</p>
            <div className="row2">
              <button className="btn btn-secondary" onClick={() => setConfirmReset(false)}>Annuler</button>
              <button className="btn btn-danger" onClick={() => dispatch({ type: 'reset' })}><RotateCcw size={16} /> Réinitialiser</button>
            </div>
          </div>
        )}
        <p className="muted small" style={{ textAlign: 'center', margin: '28px 0 0' }}><Logo height={14} /><br />Ton dressing, ton style, des possibilités infinies.<br />Version 0.1 · <Sparkles size={11} /> {state.generatedCount} tenues composées</p>
      </section>
    </>
  );
}
