import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ChevronLeft, MessageCircle, Send, Shirt, UserPlus, CheckCheck, Check, Plus, ImageOff, Sparkles } from 'lucide-react';
import { useFriends } from '../store/friends';
import { useChat } from '../store/chat';
import { useVesti } from '../store/store';
import { FriendAvatar, StreakPill } from '../components/FriendsSheet';
import { OutfitBoard } from '../components/OutfitBoard';
import { boardOf, chatGarmentOf, garmentOf, liveCurrent, sharedOutfitOf, todaysOutfit } from '../services/friends/share';
import { noPhotoGarment, noPhotoOutfit } from '../services/chat/attach';
import { GarmentVisual } from '../components/GarmentVisual';
import { Sheet } from '../components/ui';
import { CATEGORIES } from '../domain/catalog';
import type { Garment } from '../domain/types';
import { MAX_MESSAGE, type ChatMessage } from '../services/chat';
import { cx } from '../lib/util';
import { hasProfanity, PROFANITY_MESSAGE } from '../lib/profanity';

const time = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
function when(iso: string) {
  const d = new Date(iso), now = new Date();
  const days = Math.round((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 864e5);
  if (days === 0) return time(iso);
  if (days === 1) return 'Hier';
  if (days < 7) return d.toLocaleDateString('fr-FR', { weekday: 'long' });
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
const preview = (m: ChatMessage) => (m.mine ? 'Toi : ' : '') + (m.text || (m.outfit ? `👕 Look${m.outfit.title ? ` : ${m.outfit.title}` : ''}` : m.garment ? `👕 ${m.garment.name}` : ''));

/** Messages tab: one conversation per friend, newest first. */
export function Messages() {
  const f = useFriends();
  const chat = useChat();
  const rows = f.data.friends
    .map((fr) => ({ fr, s: chat.summaries.find((s) => s.friendId === fr.id) }))
    .sort((a, b) => (b.s?.last?.at ?? '').localeCompare(a.s?.last?.at ?? '') || a.fr.name.localeCompare(b.fr.name));

  return (
    <>
      <header className="topbar">
        <h1 className="h1" style={{ fontSize: 34 }}>Messages</h1>
        <button className="icon-btn" aria-label="Ajouter un ami" onClick={() => f.openSheet()}><UserPlus size={19} /></button>
      </header>
      {chat.mode === 'demo' && f.data.friends.length > 0 && <p className="f-demo">Aperçu : tes amis ici sont fictifs et répondent tout seuls. Avec un compte, tu discutes avec tes vrais amis.</p>}
      {rows.length === 0 ? (
        <div className="empty">
          <MessageCircle size={36} style={{ margin: '0 auto 10px' }} />
          <h2 className="h2">Pas encore de conversation</h2>
          <p>Ajoute des amis pour parler de vos tenues.</p>
          <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={() => f.openSheet()}><UserPlus size={16} /> Ajouter un ami</button>
        </div>
      ) : (
        <div className="list">
          {rows.map(({ fr, s }) => (
            <button key={fr.id} className={cx('list-row', 'chat-row', !!s?.unread && 'unread')} onClick={() => chat.open(fr.id)}>
              <FriendAvatar name={fr.name} size={48} />
              <span className="grow">
                <span className="chat-row-head"><b>{fr.name}</b>{s?.last && <span className="muted small">{when(s.last.at)}</span>}</span>
                <span className="chat-row-last small">{s?.last ? preview(s.last) : 'Dis bonjour 👋'}</span>
              </span>
              {!!s?.unread && <span className="count-dot">{s.unread}</span>}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/** One conversation, full screen above the tabs. */
export function ChatPage() {
  const f = useFriends();
  const chat = useChat();
  const { state, toast } = useVesti();
  const friend = f.data.friends.find((x) => x.id === chat.openId);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const look = todaysOutfit(state);
  const rude = hasProfanity(text);

  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [chat.messages.length, chat.typing]);

  if (!friend) return null;
  const streak = friend.share?.streak;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy || rude) return;
    setBusy(true);
    if (await chat.send(t.slice(0, MAX_MESSAGE))) setText('');
    setBusy(false);
  };
  const sendLook = async () => {
    if (!look || busy) return;
    setBusy(true);
    const o = await sharedOutfitOf(state, look);
    if (o) { if (await chat.send('', { outfit: o })) setPicking(false); } else toast('Ce look n’a plus de pièces à envoyer.', 'error');
    setBusy(false);
  };

  const sendGarment = async (g: Garment) => {
    if (busy) return;
    setBusy(true);
    if (await chat.send('', { garment: chatGarmentOf(g) })) setPicking(false);
    setBusy(false);
  };

  return (
    <div className="page chat-page" role="dialog" aria-label={`Conversation avec ${friend.name}`}>
      <header className="chat-head">
        <button className="back" onClick={chat.close} aria-label="Retour aux messages"><ChevronLeft size={22} /></button>
        <button className="chat-who" onClick={() => f.openSheet({ friendId: friend.id })}>
          <FriendAvatar name={friend.name} size={38} />
          <span><b>{friend.name}</b><br /><span className="muted small">{chat.typing ? 'écrit…' : 'Voir son profil'}</span></span>
        </button>
        {streak && <StreakPill current={liveCurrent(streak)} patch={streak.patch} />}
      </header>

      <div className="chat-body">
        {chat.messages.length === 0 && <p className="muted small" style={{ textAlign: 'center', margin: '30px 0' }}>Envoie ton premier message à {friend.name}, ou partage ton look du jour.</p>}
        {chat.messages.map((m, i) => {
          const prev = chat.messages[i - 1];
          const newDay = !prev || new Date(prev.at).toDateString() !== new Date(m.at).toDateString();
          const lastMine = m.mine && !chat.messages.slice(i + 1).some((x) => x.mine);
          return (
            <div key={m.id}>
              {newDay && <p className="chat-day">{when(m.at) === time(m.at) ? 'Aujourd’hui' : when(m.at)}</p>}
              <div className={cx('bubble', m.mine ? 'mine' : 'theirs', (m.outfit || m.garment) && 'look')}>
                {m.outfit && <div className="bubble-look"><OutfitBoard {...boardOf(noPhotoOutfit(m.outfit)!)} compact />{m.outfit.title && <b>{m.outfit.title}</b>}</div>}
                {m.garment && <GarmentBubble g={m.garment} />}
                {m.text && <span>{m.text}</span>}
                <span className="bubble-time">{time(m.at)}{m.mine && (m.readAt ? <CheckCheck size={13} aria-label="Lu" /> : <Check size={13} aria-label="Envoyé" />)}</span>
              </div>
              {lastMine && m.readAt && <p className="chat-seen">Vu</p>}
            </div>
          );
        })}
        {chat.typing && <div className="bubble theirs typing" aria-label={`${friend.name} écrit`}><i /><i /><i /></div>}
        <div ref={end} />
      </div>

      {rude && <p className="chat-rude" role="alert">{PROFANITY_MESSAGE}</p>}
      <form className="chat-compose" onSubmit={submit}>
        <button type="button" className="icon-btn" disabled={busy} onClick={() => setPicking(true)} aria-label="Envoyer un vêtement ou mon look" title="Envoyer un vêtement ou mon look"><Plus size={20} /></button>
        <input className={cx('input', rude && 'rude')} aria-invalid={rude} value={text} onChange={(e) => setText(e.target.value)} placeholder="Message…" maxLength={MAX_MESSAGE} aria-label="Message" enterKeyHint="send" />
        <button type="submit" className="icon-btn send" disabled={!text.trim() || busy || rude} aria-label="Envoyer"><Send size={18} /></button>
      </form>
      {picking && <SendPicker friend={friend.name} hasLook={!!look} busy={busy} onLook={sendLook} onGarment={sendGarment} onClose={() => setPicking(false)} />}
    </div>
  );
}

/** A piece of a friend's (or my) wardrobe in a bubble: always the illustration, never a photo. */
function GarmentBubble({ g }: { g: NonNullable<ChatMessage['garment']> }) {
  const p = noPhotoGarment(g)!;
  return (
    <div className="bubble-look bubble-piece">
      <div className="ph"><GarmentVisual g={garmentOf(p)} /></div>
      <b>{p.name}</b>
      <span className="small">{[p.color, p.brand].filter(Boolean).join(' · ')}</span>
    </div>
  );
}

/** What can be sent besides text: my look of the day, or one piece of my wardrobe. No photos. */
function SendPicker({ friend, hasLook, busy, onLook, onGarment, onClose }: {
  friend: string; hasLook: boolean; busy: boolean; onLook: () => void; onGarment: (g: Garment) => void; onClose: () => void;
}) {
  const { state } = useVesti();
  const [cat, setCat] = useState<string>('all');
  const pieces = useMemo(() => [...state.wardrobe].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || b.wearCount - a.wearCount), [state.wardrobe]);
  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c.id, pieces.filter((p) => p.category === c.id).length])), [pieces]);
  const shown = cat === 'all' ? pieces : pieces.filter((p) => p.category === cat);
  return (
    <Sheet title={`Envoyer à ${friend}`} onClose={onClose}>
      <button className="list-row send-look" disabled={!hasLook || busy} onClick={onLook}>
        <span className="send-ico"><Sparkles size={18} /></span>
        <span className="grow"><b>Mon look du jour</b><br /><span className="muted small">{hasLook ? 'La tenue complète que tu portes aujourd’hui' : 'Pas encore de look aujourd’hui'}</span></span>
      </button>
      <h3 className="send-title">Un vêtement de mon dressing</h3>
      {pieces.length === 0 ? (
        <div className="card f-empty"><Shirt size={22} /><span><b>Dressing vide</b><br />Ajoute des vêtements pour pouvoir les envoyer.</span></div>
      ) : (
        <>
          <div className="chips sw-cats">
            <button className={cx('chip', cat === 'all' && 'on')} onClick={() => setCat('all')}>Tout <span className="count">{pieces.length}</span></button>
            {CATEGORIES.filter((c) => counts[c.id]).map((c) => (
              <button key={c.id} className={cx('chip', cat === c.id && 'on')} onClick={() => setCat(c.id)}>{c.short} <span className="count">{counts[c.id]}</span></button>
            ))}
          </div>
          <div className="sw-grid">
            {shown.map((g) => {
              const p = chatGarmentOf(g);
              return (
                <button className="sw-piece send-piece" key={g.id} disabled={busy} onClick={() => onGarment(g)} aria-label={`Envoyer ${p.name}`}>
                  <div className="ph"><GarmentVisual g={garmentOf(p)} /></div>
                  <b>{p.name}</b><span className="muted">{[p.color, p.brand].filter(Boolean).join(' · ')}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
      <p className="send-note muted small"><ImageOff size={14} /> Pas de photos dans les messages : tes vêtements sont envoyés en illustration.</p>
    </Sheet>
  );
}
