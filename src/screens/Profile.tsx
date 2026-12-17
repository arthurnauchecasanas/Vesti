import { useState } from 'react';
import { Users, Camera, Settings, ChevronRight, Check, ChartColumn } from 'lucide-react';
import { useFriends } from '../store/friends';
import { hasProfanity } from '../lib/profanity';
import { useVesti, streakOf } from '../store/store';
import { useNav } from '../lib/nav';
import { Chip } from '../components/ui';
import { Avatar } from '../components/Avatar';
import { AvatarSheet } from '../components/AvatarSheet';
import { COLORS, STYLES } from '../domain/catalog';
import { StyleIcon } from '../components/StyleIcon';
import type { StyleTag } from '../domain/types';
import { Patch } from '../components/Patch';
import { StreakSheet } from '../components/StreakSheet';
import { patchState } from '../services/streak/streak';
import { todayKey } from '../lib/util';

export function Profile() {
  const { state, dispatch, storageWarning, toast } = useVesti();
  const nav = useNav();
  const [avatarOpen, setAvatarOpen] = useState(false);
  const friends = useFriends();
  const p = state.profile;
  const set = (patch: Partial<typeof p>) => dispatch({ type: 'profile', profile: patch });
  const streak = streakOf(state);
  const [streakOpen, setStreakOpen] = useState(false);
  const toggle = (key: 'styles' | 'dislikedStyles', s: StyleTag) => {
    const other = key === 'styles' ? 'dislikedStyles' : 'styles';
    set({ [key]: p[key].includes(s) ? p[key].filter((x) => x !== s) : [...p[key], s], [other]: p[other].filter((x) => x !== s) });
  };

  return (
    <>
      <header className="topbar">
        <h1 className="h1" style={{ fontSize: 34 }}>Profil</h1>
        <button className="icon-btn" aria-label="Paramètres" onClick={() => nav.openSettings()}><Settings size={19} /></button>
      </header>
      {storageWarning && <div className="banner">{storageWarning}</div>}

      <section className="card" style={{ padding: 16, display: 'flex', gap: 14, alignItems: 'center' }}>
        <button className="avatar-edit" onClick={() => setAvatarOpen(true)} aria-label={p.avatar ? 'Changer la photo de profil' : 'Ajouter une photo de profil'}>
          <Avatar src={p.avatar} name={p.name} size={72} />
          <span className="avatar-badge"><Camera size={14} /></span>
        </button>
        <label className="field" style={{ margin: 0, flex: 1 }}><span>Prénom</span>
          <input className="input" value={p.name} onChange={(e) => (hasProfanity(e.target.value) ? toast('Pas de gros mots dans ton prénom.', 'error') : set({ name: e.target.value }))} placeholder="Ton prénom" maxLength={30} />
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
          <button className="list-row" onClick={() => nav.openStats()}>
            <ChartColumn size={22} />
            <span className="grow"><b>Mes statistiques</b><br /><span className="muted small">{state.wardrobe.length} vêtement{state.wardrobe.length > 1 ? 's' : ''} · {state.generatedCount} tenue{state.generatedCount > 1 ? 's' : ''} générée{state.generatedCount > 1 ? 's' : ''} · les plus portés, palette</span></span>
            <ChevronRight size={18} className="muted" />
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
        <div className="list">
          <button className="list-row" onClick={() => nav.openSettings()}><Settings size={20} /><span className="grow"><b>Paramètres</b><br /><span className="muted small">Préférences de tenue, apparence, confidentialité, compte et données</span></span><ChevronRight size={18} className="muted" /></button>
        </div>
      </section>
      {avatarOpen && <AvatarSheet onClose={() => setAvatarOpen(false)} />}
    </>
  );
}
