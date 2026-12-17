import { useState } from 'react';
import { Users, Camera, Settings, ChevronRight, ChartColumn, Shirt, Palette, Heart } from 'lucide-react';
import { useFriends } from '../store/friends';
import { hasProfanity } from '../lib/profanity';
import { useVesti, streakOf } from '../store/store';
import { useNav } from '../lib/nav';
import { Avatar } from '../components/Avatar';
import { AvatarSheet } from '../components/AvatarSheet';
import { COLORS, STYLES } from '../domain/catalog';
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
  const savedCount = state.outfits.filter((o) => o.saved).length;
  const [streakOpen, setStreakOpen] = useState(false);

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
            <span className="grow"><b>Ma série et mes récompenses</b><br /><span className="muted small">{streak.current} jour{streak.current > 1 ? 's' : ''} · record {streak.best}</span></span>
            <ChevronRight size={18} className="muted" />
          </button>
          <button className="list-row" onClick={() => friends.openSheet()}>
            <Users size={22} />
            <span className="grow"><b>Mes amis</b><br /><span className="muted small">{friends.data.friends.length} ami{friends.data.friends.length > 1 ? 's' : ''}</span></span>
            {friends.data.incoming.length > 0 && <span className="count-dot">{friends.data.incoming.length}</span>}
            <ChevronRight size={18} className="muted" />
          </button>
          <button className="list-row" onClick={() => nav.openStats()}>
            <ChartColumn size={22} />
            <span className="grow"><b>Mes statistiques</b><br /><span className="muted small">{state.wardrobe.length} vêtement{state.wardrobe.length > 1 ? 's' : ''} · {state.generatedCount} tenue{state.generatedCount > 1 ? 's' : ''} générée{state.generatedCount > 1 ? 's' : ''}</span></span>
            <ChevronRight size={18} className="muted" />
          </button>
          <button className="list-row" onClick={() => nav.openSaved()}>
            <Heart size={22} />
            <span className="grow"><b>Mes looks sauvegardés</b><br /><span className="muted small">{savedCount ? `${savedCount} look${savedCount > 1 ? 's' : ''}` : 'Aucun pour l’instant'}</span></span>
            <ChevronRight size={18} className="muted" />
          </button>
        </div>
        {streakOpen && <StreakSheet onClose={() => setStreakOpen(false)} />}
      </section>

      <section className="section">
        <div className="list">
          <button className="list-row" onClick={() => nav.openSettings('style')}>
            <Shirt size={22} />
            <span className="grow"><b>Mon style</b><br /><span className="muted small one-line">{p.styles.length ? p.styles.map((id) => STYLES.find((x) => x.id === id)?.label).filter(Boolean).join(', ') : 'Choisis les styles que tu aimes'}</span></span>
            <ChevronRight size={18} className="muted" />
          </button>
          <button className="list-row" onClick={() => nav.openSettings('colors')}>
            <Palette size={22} />
            <span className="grow"><b>Mes couleurs</b><br />
              {p.favoriteColors.length
                ? <span className="swatch-row">{p.favoriteColors.slice(0, 8).map((n) => <span key={n} className="swatch" style={{ background: COLORS.find((c) => c.name === n)?.hex }} />)}</span>
                : <span className="muted small">Elles guident les tenues et teintent l’app</span>}</span>
            <ChevronRight size={18} className="muted" />
          </button>
        </div>
      </section>
      {avatarOpen && <AvatarSheet onClose={() => setAvatarOpen(false)} />}
    </>
  );
}
