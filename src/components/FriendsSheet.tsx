import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, Lock, QrCode as QrIcon, RotateCcw, ScanLine, Share2, UserMinus, UserPlus, X, Clock, Shirt, MessageCircle, Pencil, Ban } from 'lucide-react';
import { Sheet, Segmented, Switch } from './ui';
import { QrCode } from './QrCode';
import { QrScanner } from './QrScanner';
import { OutfitBoard } from './OutfitBoard';
import { Patch } from './Patch';
import { useFriends, MAX_NICKNAME } from '../store/friends';
import { useVesti } from '../store/store';
import { useChat } from '../store/chat';
import { formatCode, inviteLink, normalizeCode, isValidCode, type Friend } from '../services/friends';
import { boardOf, isFresh, liveCurrent, sharedStreak } from '../services/friends/share';
import { addDays, type PatchId } from '../services/streak/streak';
import { cx, todayKey } from '../lib/util';
import { LockedWardrobe, SharedWardrobe, WardrobeVisibilityField } from './People';

const AVATAR = ['#c8553d', '#2a6f97', '#6a994e', '#9d4edd', '#e09f3e', '#33658a', '#b56576', '#3a7d44'];
export const avatarColor = (s: string) => AVATAR[[...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % AVATAR.length];

export function FriendAvatar({ name, size = 44 }: { name: string; size?: number }) {
  return <span className="f-avatar" style={{ width: size, height: size, fontSize: size * 0.42, background: avatarColor(name || '?') }}>{(name || '?').charAt(0).toUpperCase()}</span>;
}

/** Series badge: patch + days (patch greyed when the series is over). */
export function StreakPill({ current, patch }: { current: number; patch: PatchId }) {
  return <span className={cx('f-streak', !current && 'off')}><Patch size={18} id={patch} state={current ? 'lit' : 'out'} />{current} j</span>;
}

const since = (iso: string) => {
  const d = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 864e5));
  return d === 0 ? 'Amis depuis aujourd’hui' : d === 1 ? 'Amis depuis hier' : `Amis depuis ${d} jours`;
};

/** The Friends screen: my code and QR, add a friend, requests, my friends; and one friend's page. */
export function FriendsSheet() {
  const f = useFriends();
  const [friendId, setFriendId] = useState<string | null>(f.sheet.friendId);
  const friend = f.data.friends.find((x) => x.id === friendId) ?? null;
  const back = () => setFriendId(null);
  useEffect(() => { document.querySelector('.sheet-body')?.scrollTo({ top: 0 }); }, [friendId]);
  const title = friend ? friend.name : null;
  return (
    <Sheet title={title ? <button className="f-back" onClick={back}><ChevronLeft size={20} />{title}</button> : 'Mes amis'} onClose={f.closeSheet}>
      {friend ? <FriendPage friend={friend} onGone={back} /> : <FriendsHome onOpen={setFriendId} />}
    </Sheet>
  );
}

function FriendsHome({ onOpen }: { onOpen: (id: string) => void }) {
  const f = useFriends();
  const { state, dispatch, toast } = useVesti();
  const p = state.profile;
  const [input, setInput] = useState(f.sheet.code ? formatCode(f.sheet.code) : '');
  const [scan, setScan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showQr, setShowQr] = useState(true);
  const link = f.code ? inviteLink(f.code) : '';
  const typed = normalizeCode(input);

  const add = useCallback(async (code: string) => {
    setBusy(true);
    const r = await f.send(code);
    setBusy(false);
    if (r === 'sent' || r === 'accepted' || r === 'already_friends' || r === 'already_sent') setInput('');
  }, [f]);
  const submit = (e: FormEvent) => { e.preventDefault(); if (isValidCode(typed)) add(typed); };
  const onScan = useCallback((code: string) => { setScan(false); add(code); }, [add]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); toast('Lien d’invitation copié'); } catch { toast(`Ton code : ${formatCode(f.code ?? '')}`); }
  };
  const share = async () => {
    const text = `Ajoute-moi sur VESTY ! Mon code d’ami : ${formatCode(f.code ?? '')}`;
    if (navigator.share) { try { await navigator.share({ title: 'VESTY', text, url: link }); } catch { /* cancelled */ } } else copy();
  };

  return (
    <>
      {f.mode === 'demo' && (
        <div className="f-demo">
          <b>Mode démo</b> · ces amis sont fictifs et restent sur cet appareil. Avec un compte VESTY, tu retrouves tes vrais amis.
          {f.resetDemo && <button className="link-btn" onClick={f.resetDemo}><RotateCcw size={12} /> Remettre les amis fictifs</button>}
        </div>
      )}

      <section className="card f-me">
        <div className="f-me-head">
          <span className="grow"><b>Mon code d’ami</b><br /><span className="muted small">Fais-le scanner ou envoie-le à tes amis</span></span>
          <button className="icon-btn" onClick={() => setShowQr(!showQr)} aria-label={showQr ? 'Masquer le QR code' : 'Afficher le QR code'}><QrIcon size={18} /></button>
        </div>
        {showQr && f.code && <div className="f-qr"><QrCode text={link} size={176} label={`QR code d’ami VESTY : ${formatCode(f.code)}`} /></div>}
        <p className="f-code" aria-label="Mon code d’ami">{f.code ? formatCode(f.code) : '…'}</p>
        <div className="row2">
          <button className="btn btn-secondary" onClick={copy} disabled={!f.code}><Copy size={16} /> Copier le lien</button>
          <button className="btn btn-secondary" onClick={share} disabled={!f.code}><Share2 size={16} /> Partager</button>
        </div>
      </section>

      <section className="section">
        <div className="section-head"><h2 className="h2">Ajouter un ami</h2></div>
        {f.sheet.code && input && <p className="muted small" style={{ margin: '-6px 0 10px' }}>Invitation reçue : vérifie le code et ajoute ton ami.</p>}
        <button className="btn btn-primary btn-block" style={{ marginTop: 12 }} onClick={() => setScan(true)}><ScanLine size={18} /> Scanner son QR code</button>
        <form className="f-add" onSubmit={submit}>
          <input className="input" value={input} onChange={(e) => setInput(e.target.value.toUpperCase())} placeholder="Ou son code : ABCD-2345"
            autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={11} aria-label="Code d’ami" />
          <button className="btn btn-secondary" type="submit" disabled={busy || !isValidCode(typed)}><UserPlus size={16} /> Ajouter</button>
        </form>
        {input && typed.length >= 8 && !isValidCode(typed) && <p className="small" style={{ color: 'var(--danger)', margin: '8px 0 0' }}>Un code d’ami fait 8 caractères (lettres et chiffres, sans 0, 1, I, L ni O).</p>}
      </section>

      {f.data.incoming.length > 0 && (
        <section className="section">
          <div className="section-head"><h2 className="h2">Demandes reçues</h2><span className="count-dot">{f.data.incoming.length}</span></div>
          <div className="list">
            {f.data.incoming.map((r) => (
              <div className="list-row" key={r.id}>
                <FriendAvatar name={r.name} size={40} />
                <span className="grow"><b>{r.name || 'Sans prénom'}</b><br /><span className="muted small">{formatCode(r.code)} veut être ton ami</span></span>
                <button className="icon-btn f-ok" onClick={() => f.respond(r.id, true)} aria-label={`Accepter ${r.name}`}><Check size={18} /></button>
                <button className="icon-btn" onClick={() => f.respond(r.id, false)} aria-label={`Refuser ${r.name}`}><X size={18} /></button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head"><h2 className="h2">Mes amis</h2><span className="muted small">{f.data.friends.length}</span></div>
        {f.loading ? <p className="muted small">Chargement…</p> : f.data.friends.length === 0 ? (
          <p className="muted small">Pas encore d’amis. Scanne le QR code d’un ami ou envoie-lui ton code.</p>
        ) : (
          <div className="list">
            {f.data.friends.map((fr) => <FriendRow key={fr.id} friend={fr} onOpen={() => onOpen(fr.id)} />)}
          </div>
        )}
        {f.error && <div className="banner" role="alert" style={{ marginTop: 10 }}>{f.error}</div>}
      </section>

      {f.data.outgoing.length > 0 && (
        <section className="section">
          <div className="section-head"><h2 className="h2">Demandes envoyées</h2></div>
          <div className="list">
            {f.data.outgoing.map((r) => (
              <div className="list-row" key={r.id}>
                <FriendAvatar name={r.name} size={40} />
                <span className="grow"><b>{r.name || formatCode(r.code)}</b><br /><span className="muted small"><Clock size={11} style={{ verticalAlign: -1 }} /> En attente de réponse</span></span>
                <button className="btn btn-secondary btn-sm" onClick={() => f.cancel(r.id)}>Annuler</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head"><h2 className="h2">Ce que voient mes amis</h2></div>
        <div className="field"><span>Ma tenue du jour</span>
          <Segmented label="Qui voit ma tenue du jour" value={p.outfitVisibility ?? 'private'} onChange={(v) => dispatch({ type: 'profile', profile: { outfitVisibility: v } })}
            options={[{ id: 'private', label: 'Privée' }, { id: 'friends', label: 'Visible par mes amis' }]} />
        </div>
        <p className="muted small" style={{ margin: '-4px 0 12px' }}>{(p.outfitVisibility ?? 'private') === 'private'
          ? 'Ta tenue reste sur ton téléphone. Tes amis voient seulement un cadenas.'
          : 'Tes amis voient la tenue que tu portes aujourd’hui (ou ton look du jour).'}</p>
        <WardrobeVisibilityField />
        <div className="list"><div className="list-row">
          <span className="grow"><b>Partager ma série</b><br /><span className="muted small">Tes amis voient tes jours de série et ton patch, pour comparer</span></span>
          <Switch label="Partager ma série" on={p.shareStreak !== false} onChange={(v) => dispatch({ type: 'profile', profile: { shareStreak: v } })} />
        </div></div>
      </section>

      {scan && <QrScanner onCode={onScan} onClose={() => setScan(false)} />}
    </>
  );
}

function FriendRow({ friend, onOpen }: { friend: Friend; onOpen: () => void }) {
  const s = friend.share;
  const o = s?.outfit && isFresh(s.outfit) ? s.outfit : null;
  return (
    <button className="list-row f-row" onClick={onOpen}>
      <FriendAvatar name={friend.name} />
      <span className="grow">
        <b>{friend.name || formatCode(friend.code)}</b><br />
        <span className="muted small f-meta">
          {s?.streak ? <StreakPill current={liveCurrent(s.streak)} patch={s.streak.patch} /> : <span>Série masquée</span>}
          <span>{o ? 'Tenue du jour publiée' : s?.outfitPrivate ? <><Lock size={11} /> Tenue privée</> : 'Pas de tenue aujourd’hui'}</span>
        </span>
      </span>
      {o ? <span className="f-thumb"><OutfitBoard {...boardOf(o)} compact /></span> : null}
      <ChevronRight size={18} className="muted" />
    </button>
  );
}

/** One friend: their outfit of the day, our two series side by side, remove. */
function FriendPage({ friend, onGone }: { friend: Friend; onGone: () => void }) {
  const f = useFriends();
  const chat = useChat();
  const { state } = useVesti();
  const [confirm, setConfirm] = useState<false | 'remove' | 'block'>(false);
  const [naming, setNaming] = useState<string | null>(null);
  useEffect(() => { setConfirm(false); setNaming(null); }, [friend.id]);
  // A name of my own for this friend, seen only by me; empty brings back their first name.
  const saveName = (e?: FormEvent) => {
    e?.preventDefault();
    if (naming === null) return;
    if (naming.trim() !== friend.name && !f.rename(friend.id, naming)) return;
    setNaming(null);
  };
  const s = friend.share;
  const o = s?.outfit && isFresh(s.outfit) ? s.outfit : null;
  const mine = sharedStreak(state);
  const theirs = s?.streak ?? null;
  const me = { name: state.profile.name.trim() || 'Moi', current: mine.current, best: mine.best, patch: mine.patch, days: mine.days };
  const them = theirs && { name: friend.name, current: liveCurrent(theirs), best: theirs.best, patch: theirs.patch, days: theirs.days };
  const diff = them ? me.current - them.current : 0;

  return (
    <>
      <div className="f-head">
        <FriendAvatar name={friend.name} size={56} />
        <div className="grow">
          {naming !== null ? (
            <form className="name-form f-rename" onSubmit={saveName}>
              <input className="input" autoFocus value={naming} maxLength={MAX_NICKNAME} placeholder={friend.realName || friend.name || 'Son prénom'} aria-label="Renommer"
                onChange={(e) => setNaming(e.target.value)} onBlur={() => saveName()} onKeyDown={(e) => e.key === 'Escape' && setNaming(null)} enterKeyHint="done" />
            </form>
          ) : (
            <button className="name-btn" onClick={() => setNaming(friend.name)} aria-label={`Renommer ${friend.name}`}><b className="f-name">{friend.name}</b><Pencil size={14} /></button>
          )}
          <p className="muted small" style={{ margin: 0 }}>{friend.realName ? `Prénom : ${friend.realName}` : formatCode(friend.code)} · {since(friend.since)}</p>
        </div>
        <button className="icon-btn f-ok" aria-label={`Écrire à ${friend.name}`} onClick={() => { f.closeSheet(); chat.open(friend.id); }}><MessageCircle size={19} /></button>
      </div>

      <section className="section">
        <div className="section-head"><h2 className="h2">Sa tenue du jour</h2>{o && o.date !== todayKey() && <span className="muted small">hier</span>}</div>
        {o ? (
          <div className="card f-outfit">
            <OutfitBoard {...boardOf(o)} labels />
            {o.title && <p className="f-outfit-t">{o.title}</p>}
          </div>
        ) : (
          <div className="card f-empty">{s?.outfitPrivate ? <><Lock size={22} /><span><b>Tenue privée</b><br />{friend.name} a choisi de garder sa tenue privée.</span></>
            : <><Shirt size={22} /><span><b>Pas encore de tenue aujourd’hui</b><br />Elle apparaîtra ici dès que {friend.name} aura choisi son look.</span></>}</div>
        )}
      </section>

      <section className="section">
        <div className="section-head"><h2 className="h2">Son dressing</h2>{s?.wardrobe && <span className="muted small">{s.wardrobe.length} pièce{s.wardrobe.length > 1 ? 's' : ''}</span>}</div>
        {s?.wardrobe ? <SharedWardrobe pieces={s.wardrobe} owner={friend.name} /> : <LockedWardrobe name={friend.name} visibility={s?.wardrobeVisibility} />}
      </section>

      <section className="section">
        <div className="section-head"><h2 className="h2">Nos séries</h2></div>
        {them ? (
          <div className="card f-vs">
            <p className="f-verdict">{diff > 0 ? `Tu mènes de ${diff} jour${diff > 1 ? 's' : ''} 💪` : diff < 0 ? `${them.name} te devance de ${-diff} jour${diff < -1 ? 's' : ''}` : me.current ? 'Égalité parfaite !' : 'Aucun de vous deux n’a de série en cours'}</p>
            {[me, them].map((x, i) => {
              const max = Math.max(me.current, them.current, 1);
              return (
                <div className={cx('f-vs-row', i === 0 && 'me')} key={i}>
                  <Patch size={40} id={x.patch} state={x.current ? 'lit' : 'out'} />
                  <div className="grow">
                    <div className="f-vs-top"><b>{x.name}</b><span><b>{x.current}</b> j · record {x.best}</span></div>
                    <div className="f-bar"><i style={{ width: `${Math.max(4, (x.current / max) * 100)}%` }} /></div>
                    <Week days={x.days} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : <div className="card f-empty"><Lock size={22} /><span><b>Série masquée</b><br />{friend.name} ne partage pas sa série.</span></div>}
      </section>

      <section className="section">
        {confirm === 'remove' ? (
          <div className="card" style={{ padding: 16 }}>
            <p style={{ margin: '0 0 12px', fontWeight: 600 }}>Retirer {friend.name} de tes amis ? Vous ne verrez plus vos tenues ni vos séries.</p>
            <div className="row2">
              <button className="btn btn-secondary" onClick={() => setConfirm(false)}>Annuler</button>
              <button className="btn btn-danger" onClick={async () => { await f.remove(friend.id); onGone(); }}><UserMinus size={16} /> Retirer</button>
            </div>
          </div>
        ) : confirm === 'block' ? (
          <div className="card" style={{ padding: 16 }}>
            <p style={{ margin: '0 0 12px', fontWeight: 600 }}>Bloquer {friend.name} ? Il ou elle quitte tes amis, vous ne pourrez plus vous écrire ni vous ajouter. Tu pourras débloquer dans Paramètres, Confidentialité.</p>
            <div className="row2">
              <button className="btn btn-secondary" onClick={() => setConfirm(false)}>Annuler</button>
              <button className="btn btn-danger" onClick={async () => { await f.block(friend.id); onGone(); }}><Ban size={16} /> Bloquer</button>
            </div>
          </div>
        ) : (
          <div className="list">
            <button className="list-row f-remove" onClick={() => setConfirm('remove')}><UserMinus size={18} /><span className="grow">Retirer de mes amis</span></button>
            <button className="list-row f-remove" onClick={() => setConfirm('block')}><Ban size={18} /><span className="grow">Bloquer</span></button>
          </div>
        )}
      </section>
    </>
  );
}

const WD = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
function Week({ days }: { days: string[] }) {
  const today = todayKey();
  return (
    <div className="f-week" aria-label="Les 7 derniers jours">
      {Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((k) => {
        const [y, m, d] = k.split('-').map(Number);
        return <span key={k} className={cx(days.includes(k) && 'on', k === today && 'today')} title={k}>{WD[new Date(y, m - 1, d).getDay()]}</span>;
      })}
    </div>
  );
}
