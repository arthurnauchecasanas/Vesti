import { useState } from 'react';
import { ChevronLeft, Sparkles, Cpu, RotateCcw, Shirt, Trash2, KeyRound, LogIn, LogOut, UserPlus, Cloud, CloudOff, UserX, Lock, Users, Palette, Ban, SlidersHorizontal, SunMoon, Check, Heart, Shield, Database, User, ChevronRight } from 'lucide-react';
import { useAuth } from '../store/auth';
import { useFriends } from '../store/friends';
import { AccountSheet, type AccountMode } from '../components/AccountSheet';
import { AvatarSheet } from '../components/AvatarSheet';
import { Avatar } from '../components/Avatar';
import { WardrobeVisibilityField } from '../components/People';
import { hasProfanity } from '../lib/profanity';
import { useVesti, streakOf } from '../store/store';
import { Chip, Logo, Segmented, Switch } from '../components/ui';
import { COLORS, FITS, STYLES } from '../domain/catalog';
import { StyleIcon } from '../components/StyleIcon';
import type { StyleTag } from '../domain/types';
import { describeTaste } from '../services/stylist/taste';
import { BUTTON_STYLES, setAppearance, setButtonStyle, useAppearance, useButtonStyle } from '../lib/theme';
import { themeChoice } from '../services/streak/theme';
import { STREAK_THEMES, unlockedThemes } from '../services/streak/streak';

export type SettingsSection = 'profile' | 'style' | 'colors' | 'outfit' | 'appearance' | 'privacy' | 'ai' | 'account' | 'data';

const SECTIONS: { id: SettingsSection; title: string; hint: string; icon: typeof User }[] = [
  { id: 'profile', title: 'Profil', hint: 'Photo et prénom', icon: User },
  { id: 'style', title: 'Mon style', hint: 'Les styles que tu aimes, ou pas', icon: Shirt },
  { id: 'colors', title: 'Mes couleurs', hint: 'Tes couleurs préférées', icon: Palette },
  { id: 'outfit', title: 'Préférences de tenue', hint: 'Coupe, formalité, accessoires', icon: SlidersHorizontal },
  { id: 'appearance', title: 'Apparence', hint: 'Mode clair ou sombre, couleur du thème, style des boutons', icon: SunMoon },
  { id: 'privacy', title: 'Confidentialité', hint: 'Ce que tes amis peuvent voir', icon: Shield },
  { id: 'ai', title: 'Intelligence artificielle', hint: 'Claude et ce que VESTY a appris', icon: Sparkles },
  { id: 'account', title: 'Compte', hint: 'Connexion et sauvegarde', icon: Users },
  { id: 'data', title: 'Données', hint: 'Dressing de démo, réinitialiser', icon: Database },
];

/** Opened from their own rows in Profile, so they stay off the settings list. */
const IN_PROFILE: SettingsSection[] = ['style', 'colors'];

/**
 * Settings: a short list of buttons, each opening its own page (profile, outfit preferences,
 * appearance, privacy, AI, account, data). `initial` opens one page directly; back then closes.
 */
export function Settings({ onClose, initial }: { onClose: () => void; initial?: SettingsSection }) {
  const [section, setSection] = useState<SettingsSection | null>(initial ?? null);
  const current = SECTIONS.find((s) => s.id === section);
  const top = () => document.querySelector('.page .screen')?.scrollTo({ top: 0 });
  const open = (id: SettingsSection) => { setSection(id); top(); };
  const back = () => { if (section && !initial) { setSection(null); top(); } else onClose(); };
  const { state, dispatch, ai, aiReady, toast, sync, flush } = useVesti();
  const auth = useAuth();
  const friends = useFriends();
  const blocked = friends.data.blocked ?? [];
  const p = state.profile;
  const set = (patch: Partial<typeof p>) => dispatch({ type: 'profile', profile: patch });
  const [sheet, setSheet] = useState<AccountMode | null>(null);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const { appearance } = useAppearance();
  const buttonStyle = useButtonStyle();
  const themeName = themeChoice(state).name;
  const streak = streakOf(state);
  const visibility = p.outfitVisibility ?? 'private';
  const toggle = (key: 'styles' | 'dislikedStyles', st: StyleTag) => {
    const other = key === 'styles' ? 'dislikedStyles' : 'styles';
    set({ [key]: p[key].includes(st) ? p[key].filter((x) => x !== st) : [...p[key], st], [other]: p[other].filter((x) => x !== st) });
  };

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

  return (
    <div className="page" role="dialog" aria-label="Paramètres">
      <div className="screen">
        <header className="topbar">
          <button className="back" onClick={back}><ChevronLeft size={22} /> {current && !initial ? 'Paramètres' : 'Profil'}</button>
        </header>
        <h1 className="h1" style={{ fontSize: 30, margin: '0 0 22px' }}>{current ? current.title : 'Paramètres'}</h1>

        {!current && (
          <div className="list settings-hub">
            {SECTIONS.filter((s) => !IN_PROFILE.includes(s.id)).map((s) => (
              <button key={s.id} className="list-row" onClick={() => open(s.id)}>
                <span className="settings-ic"><s.icon size={18} /></span>
                <span className="grow"><b>{s.title}</b><br /><span className="muted small">{s.hint}</span></span>
                <ChevronRight size={18} className="muted" />
              </button>
            ))}
          </div>
        )}
        {!current && <p className="muted small settings-foot"><Logo height={14} /><br />Version 0.1 · {state.generatedCount} tenues composées</p>}

        {section === 'profile' && <section className="settings-body">
          <div className="list">
            <button className="list-row" onClick={() => setAvatarOpen(true)}>
              <Avatar src={p.avatar} name={p.name} size={44} />
              <span className="grow"><b>Photo de profil</b><br /><span className="muted small">{p.avatar ? 'Changer ou retirer ta photo' : 'Ajoute une photo depuis la caméra ou ta galerie'}</span></span>
              <ChevronRight size={18} className="muted" />
            </button>
            <label className="list-row">
              <span className="grow"><b>Prénom</b></span>
              <input className="input settings-input" value={p.name} onChange={(e) => (hasProfanity(e.target.value) ? toast('Pas de gros mots dans ton prénom.', 'error') : set({ name: e.target.value }))} placeholder="Ton prénom" maxLength={30} aria-label="Prénom" />
            </label>
          </div>
        </section>}
        {section === 'style' && <section className="settings-body">
          <h3 className="h3" style={{ margin: '0 0 12px' }}>J’aime</h3>
          <div className="chips wrap">{STYLES.map((st) => <Chip key={st.id} on={p.styles.includes(st.id)} onClick={() => toggle('styles', st.id)}><StyleIcon style={st.id} />{st.label}</Chip>)}</div>
          <h3 className="h3" style={{ margin: '28px 0 12px' }}>Je n’aime pas</h3>
          <div className="chips wrap">{STYLES.map((st) => <Chip key={st.id} neg on={p.dislikedStyles.includes(st.id)} onClick={() => toggle('dislikedStyles', st.id)}><StyleIcon style={st.id} />{st.label}</Chip>)}</div>
        </section>}
        {section === 'colors' && <section className="settings-body">
          <p className="muted small" style={{ margin: '-8px 0 16px' }}>Elles guident les tenues proposées. La dernière choisie teinte l’app.</p>
          <div className="color-grid">
            {COLORS.map((c) => { const on = p.favoriteColors.includes(c.name); return (
              <button key={c.name} className={`color-dot${on ? ' on' : ''}`} style={{ background: c.hex }} aria-label={c.name} aria-pressed={on}
                onClick={() => set(on ? { favoriteColors: p.favoriteColors.filter((x) => x !== c.name), ...(p.themeColor === c.name ? { themeColor: undefined } : {}) }
                : { favoriteColors: [...p.favoriteColors, c.name], themeColor: c.name })}>{on && <Check size={16} className="ck" />}</button>); })}
          </div>
        </section>}
        {section === 'outfit' && <section className="settings-body">
          <div className="field"><span>Coupe</span><Segmented label="Coupe" value={p.fit} onChange={(v) => set({ fit: v })} options={FITS} /></div>
          <label className="field"><span>Formalité · {['', 'Très décontractée', 'Décontractée', 'Polyvalente', 'Habillée', 'Très habillée'][p.formality]}</span>
            <input className="range" type="range" min={1} max={5} value={p.formality} onChange={(e) => set({ formality: Number(e.target.value) })} /></label>
          <div className="field"><span>Accessoires</span><Segmented label="Accessoires" value={p.accessories} onChange={(v) => set({ accessories: v })}
            options={[{ id: 'minimal', label: 'Minimal' }, { id: 'equilibre', label: 'Équilibré' }, { id: 'genereux', label: 'Généreux' }]} /></div>
          <div className="field"><span>Couleurs dans les tenues</span><Segmented label="Audace des couleurs" value={p.colorBoldness} onChange={(v) => set({ colorBoldness: v })}
            options={[{ id: 'neutre', label: 'Neutres' }, { id: 'equilibre', label: 'Équilibré' }, { id: 'audacieux', label: 'Audacieux' }]} /></div>
          <div className="list"><div className="list-row"><span className="grow"><b>Superpositions</b><br /><span className="muted small">Ajouter une veste même quand il fait doux</span></span><Switch label="Superpositions" on={p.layering} onChange={(v) => set({ layering: v })} /></div></div>
        </section>}
        {section === 'appearance' && <section className="settings-body">
          <div className="field"><span>Mode</span>
            <Segmented label="Apparence" value={appearance} onChange={setAppearance}
              options={[{ id: 'light', label: 'Clair' }, { id: 'dark', label: 'Sombre' }, { id: 'auto', label: 'Auto' }]} /></div>
          <p className="muted small" style={{ margin: '-4px 0 16px' }}>Auto suit le réglage clair ou sombre de ton téléphone.</p>
          <div className="field" style={{ marginBottom: 0 }}><span>Couleur du thème</span></div>
          <div className="chips wrap">
            <Chip on={themeName === null} onClick={() => set({ themeColor: null })}><span className="swatch" style={{ background: '#c9cbd2' }} />Original</Chip>
            {p.favoriteColors.map((name) => { const c = COLORS.find((x) => x.name === name); return c && (
              <Chip key={name} on={themeName === name} onClick={() => set({ themeColor: name })}><span className="swatch" style={{ background: c.hex }} />{name}</Chip>); })}
            {unlockedThemes(streak).map((name) => (
              <Chip key={name} on={themeName === name} onClick={() => set({ themeColor: name })}><span className="swatch" style={{ background: STREAK_THEMES[name] }} />{name} 🧵</Chip>))}
          </div>
          <p className="muted small" style={{ margin: '10px 0 0' }}>{p.favoriteColors.length
            ? 'Tes couleurs préférées et celles gagnées avec ta série.'
            : 'Choisis des couleurs dans « Mes couleurs » pour teinter l’app.'}</p>
          <div className="field" style={{ margin: '26px 0 0' }}><span>Style des boutons</span></div>
          <div className="bs-grid" role="radiogroup" aria-label="Style des boutons">
            {BUTTON_STYLES.map((b) => (
              <button key={b.id} type="button" role="radio" aria-checked={buttonStyle === b.id}
                className={`bs-demo${buttonStyle === b.id ? ' on' : ''}`} data-bs={b.id} onClick={() => setButtonStyle(b.id)}>
                <span className="bs-row" aria-hidden="true">
                  <span className="btn btn-primary">Ok</span>
                  <span className="icon-btn"><Heart size={17} /></span>
                </span>
                <span className="bs-name">{buttonStyle === b.id && <Check size={14} />}{b.label}</span>
              </button>))}
          </div>
          <p className="muted small" style={{ margin: '6px 0 0' }}>Les boutons prennent la couleur de ton thème.</p>
        </section>}
        {section === 'privacy' && <section className="settings-body">
          <div className="field"><span>Ma tenue du jour</span>
            <Segmented label="Qui voit ma tenue du jour" value={visibility} onChange={(v) => set({ outfitVisibility: v })}
              options={[{ id: 'private', label: 'Privée' }, { id: 'friends', label: 'Visible par mes amis' }]} />
          </div>
          <p className="muted small" style={{ margin: '-4px 0 12px' }}>{visibility === 'private'
            ? 'Ta tenue reste sur ton téléphone. Tes amis voient seulement un cadenas.'
            : 'Tes amis voient la tenue que tu portes aujourd’hui (ou ton look du jour).'}</p>
          <WardrobeVisibilityField />
          <div className="list">
            <div className="list-row">
              <span className="grow"><b>Partager ma série</b><br /><span className="muted small">Tes amis voient tes jours de série et ton patch, pour comparer</span></span>
              <Switch label="Partager ma série" on={p.shareStreak !== false} onChange={(v) => set({ shareStreak: v })} />
            </div>
            <div className="list-row">
              <Lock size={18} />
              <span className="grow"><b>Toujours privé</b><br /><span className="muted small">Tes looks sauvegardés, ce qui est au sale et le nombre de fois où tu portes une pièce ne sont jamais montrés.</span></span>
            </div>
          </div>
          <h3 className="h3" style={{ margin: '24px 0 10px' }}>Comptes bloqués</h3>
          {blocked.length ? (
            <div className="list">
              {blocked.map((b) => (
                <div className="list-row" key={b.id}><Ban size={18} /><span className="grow"><b>{b.name || 'Sans prénom'}</b></span>
                  <button className="btn btn-secondary btn-sm" onClick={() => friends.unblock(b.id)}>Débloquer</button></div>
              ))}
            </div>
          ) : <p className="muted small" style={{ margin: 0 }}>Personne. Pour bloquer quelqu’un, ouvre sa page ou votre conversation.</p>}
        </section>}
        {section === 'ai' && <section className="settings-body">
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
            <div className="list-row">
              <span className="grow"><b>Idées shopping</b><br /><span className="muted small">Sous chaque tenue, une pièce que tu n’as pas et qui la compléterait</span></span>
              <Switch label="Idées shopping" on={p.shopIdeas !== false} onChange={(v) => set({ shopIdeas: v })} />
            </div>
            <div className="list-row"><span className="grow"><b>Ce que VESTY a appris</b><br /><span className="muted small">{describeTaste(state.taste, state.wardrobe)}</span></span></div>
          </div>
          {!ai && aiReady && <div className="config"><KeyRound size={14} style={{ verticalAlign: -2 }} /> {auth.available && !auth.session ? 'Connecte-toi à ton compte pour utiliser Claude.' : <>Pour activer Claude : déploie la fonction <code>ai</code> et ajoute le secret <code>ANTHROPIC_API_KEY</code> dans Supabase (voir README).</>}</div>}
        </section>}
        {section === 'account' && <section className="settings-body">
          <div className="list">
            {auth.session ? (<>
              <div className="list-row">{sync === 'pending' ? <CloudOff size={18} /> : <Cloud size={18} />}<span className="grow"><b>{auth.session.user.email}</b><br /><span className="muted small">{syncLabel}</span></span></div>
              <button className="list-row" disabled={busy} onClick={() => logout()}><LogOut size={18} /><span className="grow">Se déconnecter</span></button>
              <button className="list-row" onClick={() => setConfirmDelete(true)}><UserX size={18} color="var(--danger)" /><span className="grow" style={{ color: 'var(--danger)' }}>Supprimer mon compte</span></button>
            </>) : auth.available ? (<>
              <div className="list-row"><Cpu size={18} /><span className="grow"><b>Mode invité</b><br /><span className="muted small">Tes données restent sur cet appareil. Crée un compte pour les sauvegarder et les retrouver partout.</span></span></div>
              <button className="list-row" onClick={() => setSheet('signup')}><UserPlus size={18} /><span className="grow"><b>Créer un compte</b></span></button>
              <button className="list-row" onClick={() => setSheet('login')}><LogIn size={18} /><span className="grow">Se connecter</span></button>
            </>) : (
              <div className="list-row"><Cpu size={18} /><span className="grow"><b>Profil local</b><br /><span className="muted small">Tes données restent sur cet appareil. Les comptes ne sont pas disponibles sur cette version.</span></span></div>
            )}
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
              <p style={{ margin: '0 0 12px', fontWeight: 600 }}>Supprimer définitivement ton compte, ta photo de profil et le dressing sauvegardé en ligne ? Cette action est irréversible.</p>
              <div className="row2">
                <button className="btn btn-secondary" onClick={() => setConfirmDelete(false)}>Annuler</button>
                <button className="btn btn-danger" disabled={busy} onClick={deleteAccount}><UserX size={16} /> Supprimer</button>
              </div>
            </div>
          )}
        </section>}
        {section === 'data' && <section className="settings-body">
          <div className="list">
            <button className="list-row" onClick={() => { dispatch({ type: 'loadDemo' }); toast('Dressing de démo ajouté'); }}><Shirt size={18} /><span className="grow">Ajouter le dressing de démo</span></button>
            <button className="list-row" onClick={() => setConfirmReset(true)}><Trash2 size={18} color="var(--danger)" /><span className="grow" style={{ color: 'var(--danger)' }}>Tout réinitialiser</span></button>
          </div>
          {confirmReset && (
            <div className="card" style={{ padding: 16, marginTop: 12 }}>
              <p style={{ margin: '0 0 12px', fontWeight: 600 }}>{auth.session ? 'Effacer ton dressing, tes tenues et tes préférences, aussi sur ton compte ? L’introduction se relancera.' : 'Effacer ton dressing, tes tenues et tes préférences ? L’introduction se relancera.'}</p>
              <div className="row2">
                <button className="btn btn-secondary" onClick={() => setConfirmReset(false)}>Annuler</button>
                <button className="btn btn-danger" onClick={() => { dispatch({ type: 'reset' }); onClose(); }}><RotateCcw size={16} /> Réinitialiser</button>
              </div>
            </div>
          )}
        </section>}
      </div>
      {sheet && <AccountSheet mode={sheet} onClose={() => setSheet(null)} />}
      {avatarOpen && <AvatarSheet onClose={() => setAvatarOpen(false)} />}
    </div>
  );
}
