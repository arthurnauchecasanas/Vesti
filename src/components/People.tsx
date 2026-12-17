/** Usernames, people search, shared wardrobes and their privacy setting. */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AtSign, Check, Clock, Globe, Lock, Search, UserPlus, Users, Heart } from 'lucide-react';
import { useFriends } from '../store/friends';
import { useVesti } from '../store/store';
import { Segmented } from './ui';
import { GarmentVisual } from './GarmentVisual';
import { FriendAvatar } from './FriendsSheet';
import { CATEGORIES } from '../domain/catalog';
import { garmentOf } from '../services/friends/share';
import { isValidUsername, normalizeUsername, suggestUsername, usernameProblem, type PersonResult, type PublicProfile, type SharedGarment, type WardrobeVisibility } from '../services/friends';
import { cx } from '../lib/util';
import { hasProfanity } from '../lib/profanity';

/** Choose or change my username. */
export function UsernameEditor({ compact }: { compact?: boolean }) {
  const f = useFriends();
  const { state } = useVesti();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const u = normalizeUsername(value);
  const problem = usernameProblem(u) ?? (hasProfanity(u) ? 'Pas de gros mots dans ton identifiant.' : null);
  const start = () => { setValue(f.username ?? suggestUsername(state.profile.name)); setMsg(null); setEditing(true); };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidUsername(u) || problem || busy) return;
    if (u === f.username) { setEditing(false); return; }
    setBusy(true);
    const r = await f.setUsername(u);
    setBusy(false);
    if (r === 'ok') setEditing(false);
    else setMsg(r === 'taken' ? `@${u} est déjà pris, essaie une variante.` : 'Identifiant invalide.');
  };
  if (!editing) {
    return (
      <div className={cx('list-row', 'un-row', compact && 'compact')}>
        <AtSign size={18} />
        <span className="grow"><b>{f.username ? `@${f.username}` : 'Choisis ton identifiant'}</b><br />
          <span className="muted small">{f.username ? 'Tes amis te trouvent en le cherchant' : 'Comme sur Snapchat : on te trouve en le cherchant'}</span></span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={start}>{f.username ? 'Modifier' : 'Choisir'}</button>
      </div>
    );
  }
  return (
    <form className="un-form" onSubmit={save}>
      <label className="field" style={{ margin: 0 }}><span>Ton identifiant</span>
        <div className="un-input"><span>@</span><input className="input" value={value} onChange={(e) => { setValue(e.target.value); setMsg(null); }} autoFocus
          autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={24} placeholder="prenom.nom" aria-label="Identifiant" /></div>
      </label>
      <p className={cx('small', (problem || msg) ? 'un-bad' : 'muted')} style={{ margin: '6px 2px 10px' }}>
        {msg ?? problem ?? (u ? `Tu seras @${u}. Par exemple ton prénom et ton nom : prenom.nom` : '3 à 20 caractères : lettres, chiffres, point, tiret bas.')}</p>
      <div className="row2">
        <button type="button" className="btn btn-secondary" onClick={() => setEditing(false)}>Annuler</button>
        <button type="submit" className="btn btn-primary" disabled={!isValidUsername(u) || !!problem || busy}>{busy ? 'Vérification…' : 'Enregistrer'}</button>
      </div>
    </form>
  );
}

const RELATION_LABEL: Record<PersonResult['relation'], string> = { none: '', friend: 'Ami', sent: 'Demande envoyée', received: 'Veut être ton ami', self: 'C’est toi' };

/** Search people by username or name, add them, open their profile. */
export function PeopleSearch({ onOpen }: { onOpen: (userId: string) => void }) {
  const f = useFriends();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<PersonResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  useEffect(() => {
    const query = q.trim();
    if (query.replace(/^@/, '').length < 2) { setResults(null); return; }
    const n = ++seq.current;
    setBusy(true);
    const t = setTimeout(async () => {
      const r = await f.search(query);
      if (n === seq.current) { setResults(r); setBusy(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [q, f.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = async (p: PersonResult) => {
    if (p.relation === 'received') {
      const req = f.data.incoming.find((r) => r.userId === p.userId);
      if (req) { await f.respond(req.id, true); return; }
    }
    await f.send(p.code);
  };

  return (
    <div className="people">
      <label className="search people-search">
        <Search size={18} className="muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher @identifiant ou un nom" aria-label="Rechercher une personne"
          autoCapitalize="none" autoComplete="off" spellCheck={false} enterKeyHint="search" />
      </label>
      {results && (
        <div className="list people-results" aria-live="polite">
          {results.length === 0 && !busy && <div className="list-row"><span className="muted small">Personne ne s’appelle comme ça. Vérifie l’orthographe de l’identifiant.</span></div>}
          {results.map((p) => (
            <div className="list-row" key={p.userId}>
              <button className="people-who" onClick={() => p.relation !== 'self' && onOpen(p.userId)} disabled={p.relation === 'self'}>
                <FriendAvatar name={p.name} size={42} />
                <span className="grow"><b>{p.name}</b><br /><span className="muted small">@{p.username}{RELATION_LABEL[p.relation] ? ` · ${RELATION_LABEL[p.relation]}` : ''}</span></span>
              </button>
              {p.relation === 'none' || p.relation === 'received'
                ? <button className="btn btn-primary btn-sm" onClick={() => add(p)}><UserPlus size={15} /> {p.relation === 'received' ? 'Accepter' : 'Ajouter'}</button>
                : p.relation === 'friend' ? <span className="people-tag"><Check size={14} /> Ami</span>
                : p.relation === 'sent' ? <span className="people-tag"><Clock size={14} /> Envoyée</span> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** A wardrobe someone shows: filter by category, tap nothing (read-only). */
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

/** Someone found in the search who is not (yet) my friend. */
export function PersonPage({ userId }: { userId: string }) {
  const f = useFriends();
  const [p, setP] = useState<PublicProfile | null | undefined>(undefined);
  useEffect(() => { let alive = true; f.profile(userId).then((r) => alive && setP(r)); return () => { alive = false; }; }, [userId, f.data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (p === undefined) return <p className="muted small">Chargement…</p>;
  if (p === null) return <p className="muted small">Ce profil n’est plus disponible.</p>;
  const first = p.name.split(' ')[0];
  const req = f.data.incoming.find((r) => r.userId === p.userId);
  return (
    <>
      <div className="f-head">
        <FriendAvatar name={p.name} size={56} />
        <div className="grow"><b className="f-name">{p.name}</b><p className="muted small" style={{ margin: 0 }}>@{p.username}</p></div>
      </div>
      {p.relation === 'none' && <button className="btn btn-primary btn-block" onClick={() => f.send(p.code)}><UserPlus size={17} /> Ajouter {first}</button>}
      {p.relation === 'received' && req && <button className="btn btn-primary btn-block" onClick={() => f.respond(req.id, true)}><Check size={17} /> Accepter sa demande</button>}
      {p.relation === 'sent' && <p className="people-tag" style={{ justifyContent: 'center' }}><Clock size={14} /> Demande envoyée, en attente</p>}
      <section className="section">
        <div className="section-head"><h2 className="h2">Son dressing</h2>{p.wardrobeVisibility === 'public' && <span className="muted small"><Globe size={12} style={{ verticalAlign: -1 }} /> Public</span>}</div>
        {p.wardrobe ? <SharedWardrobe pieces={p.wardrobe} owner={first} /> : <LockedWardrobe name={first} visibility={p.wardrobeVisibility} />}
      </section>
    </>
  );
}

const VIS_TEXT: Record<WardrobeVisibility, string> = {
  private: 'Ton dressing reste sur ton téléphone. Personne d’autre ne le voit.',
  friends: 'Tes amis peuvent parcourir ton dressing (photos réduites, noms, couleurs). Jamais ton nombre de ports ni ce qui est au sale.',
  public: 'Toute personne qui trouve ton @identifiant peut parcourir ton dressing, même sans être ton amie.',
};

/** Who can see my wardrobe. */
export function WardrobeVisibilityField() {
  const { state, dispatch } = useVesti();
  const v = state.profile.wardrobeVisibility ?? 'private';
  return (
    <>
      <div className="field"><span>Mon dressing</span>
        <Segmented label="Qui voit mon dressing" value={v} onChange={(x) => dispatch({ type: 'profile', profile: { wardrobeVisibility: x } })}
          options={[{ id: 'private', label: 'Privé' }, { id: 'friends', label: 'Amis' }, { id: 'public', label: 'Tout le monde' }]} />
      </div>
      <p className="muted small" style={{ margin: '-4px 0 12px' }}>{VIS_TEXT[v]}</p>
    </>
  );
}
