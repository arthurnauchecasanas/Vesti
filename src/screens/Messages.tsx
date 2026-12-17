import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronLeft, MessageCircle, Send, Shirt, UserPlus, CheckCheck, Check } from 'lucide-react';
import { useFriends } from '../store/friends';
import { useChat } from '../store/chat';
import { useVesti } from '../store/store';
import { FriendAvatar, StreakPill } from '../components/FriendsSheet';
import { OutfitBoard } from '../components/OutfitBoard';
import { boardOf, liveCurrent, sharedOutfitOf, todaysOutfit } from '../services/friends/share';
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
const preview = (m: ChatMessage) => (m.mine ? 'Toi : ' : '') + (m.text || (m.outfit ? `👕 Look : ${m.outfit.title}` : ''));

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
    if (o) await chat.send('', o); else toast('Ce look n’a plus de pièces à envoyer.', 'error');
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
              <div className={cx('bubble', m.mine ? 'mine' : 'theirs', m.outfit && 'look')}>
                {m.outfit && <div className="bubble-look"><OutfitBoard {...boardOf(m.outfit)} compact /><b>{m.outfit.title}</b></div>}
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
        <button type="button" className="icon-btn" disabled={!look || busy} onClick={sendLook} aria-label="Envoyer mon look du jour" title={look ? 'Envoyer mon look du jour' : 'Pas encore de look du jour'}><Shirt size={19} /></button>
        <input className={cx('input', rude && 'rude')} aria-invalid={rude} value={text} onChange={(e) => setText(e.target.value)} placeholder="Message…" maxLength={MAX_MESSAGE} aria-label="Message" enterKeyHint="send" />
        <button type="submit" className="icon-btn send" disabled={!text.trim() || busy || rude} aria-label="Envoyer"><Send size={18} /></button>
      </form>
    </div>
  );
}
