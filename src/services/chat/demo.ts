/**
 * Demo messages with the fictional friends (see friends/demo.ts): kept on this device only.
 * The friend answers a couple of seconds later, so the conversation can be tried for real.
 */
import { chatSafe } from './attach';
import type { ChatAttachment, ChatBackend, ChatMessage, ChatSummary } from './types';

const KEY = 'vesti:chat-demo:v1';

const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString();

function seed(): ChatMessage[] {
  let n = 0;
  const m = (friendId: string, mine: boolean, text: string, minAgo: number, read = true): ChatMessage =>
    ({ id: `seed-${n++}`, friendId, mine, text, at: ago(minAgo), readAt: mine || read ? ago(minAgo - 1) : null });
  return [
    m('demo-lea', false, 'Coucou ! Tu mets quoi ce soir pour le resto ?', 190),
    m('demo-lea', true, 'Je pensais au manteau camel avec le pull écru', 185),
    m('demo-lea', false, 'Parfait, j’adore cette combinaison 😍', 182),
    m('demo-lea', false, 'Tu me prêtes ton écharpe chocolat un de ces jours ?', 35, false),
    m('demo-hugo', false, 'T’as vu ma série ? Je te rattrape bientôt 😏', 60 * 26),
    m('demo-hugo', true, 'Tu rêves, je suis à 400 jours 💎', 60 * 25),
    m('demo-hugo', false, 'Ok respect. Des idées pour porter mon sweat vert ?', 60 * 5, false),
    m('demo-ines', true, 'Ton look de samedi était trop beau', 60 * 50),
    m('demo-ines', false, 'Merci ! Le blazer vient d’une friperie 🙌', 60 * 49),
  ];
}

const REPLIES: { test: RegExp; answers: string[] }[] = [
  { test: /look|tenue|outfit/i, answers: ['Trop stylé ce look 🔥', 'J’adore les couleurs ensemble !', 'Validé, tu vas faire sensation 👌'] },
  { test: /\?$/, answers: ['Bonne question… je dirais oui !', 'Je regarde mon dressing et je te dis 😉', 'Carrément, on en parle demain ?'] },
  { test: /merci/i, answers: ['Avec plaisir 😊', 'De rien !'] },
  { test: /salut|coucou|hello|bonjour|hey/i, answers: ['Coucou 👋', 'Hey ! Ça va ?'] },
  { test: /.*/, answers: ['Haha grave', 'Ah oui ?', 'Trop bien 😄', 'Je suis d’accord', 'On se fait une session shopping bientôt ?'] },
];
const OUTFIT_REPLIES = ['Trop stylé ce look 🔥', 'J’adore ! Les couleurs vont super bien ensemble', 'Validé 👌 Tu me le prêtes ?'];
const GARMENT_REPLIES = ['Oh j’adore ce {x} !', 'Tu me le prêtes ? 😍', 'On le porte ensemble ce week-end ?', 'Trop beau, tu l’as eu où ?'];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export class DemoChat implements ChatBackend {
  kind = 'demo' as const;
  typing = new Set<string>();
  private all: ChatMessage[];
  private listeners = new Set<() => void>();

  constructor() {
    let saved: ChatMessage[] | null = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* storage unavailable */ }
    this.all = Array.isArray(saved) ? saved : seed();
  }

  private save() { try { localStorage.setItem(KEY, JSON.stringify(this.all)); } catch { /* storage unavailable */ } }
  private changed() { this.save(); this.listeners.forEach((l) => l()); }

  async summaries(): Promise<ChatSummary[]> {
    const by = new Map<string, ChatSummary>();
    for (const m of this.all) {
      const s = by.get(m.friendId) ?? { friendId: m.friendId, last: null, unread: 0 };
      if (!s.last || m.at >= s.last.at) s.last = m;
      if (!m.mine && !m.readAt) s.unread++;
      by.set(m.friendId, s);
    }
    return [...by.values()];
  }

  async messages(friendId: string) { return this.all.filter((m) => m.friendId === friendId).sort((a, b) => a.at.localeCompare(b.at)); }

  async send(friendId: string, text: string, attach?: ChatAttachment) {
    const { outfit, garment } = chatSafe(attach);
    const msg: ChatMessage = { id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, friendId, mine: true, text, outfit: outfit ?? null, garment: garment ?? null, at: new Date().toISOString(), readAt: null };
    this.all.push(msg);
    this.changed();
    // The friend reads, types, then answers.
    setTimeout(() => { msg.readAt = new Date().toISOString(); this.typing.add(friendId); this.changed(); }, 900);
    setTimeout(() => {
      this.typing.delete(friendId);
      const answer = outfit ? pick(OUTFIT_REPLIES) : garment ? pick(GARMENT_REPLIES).replace('{x}', garment.name.toLowerCase()) : pick((REPLIES.find((r) => r.test.test(text.trim())) ?? REPLIES[REPLIES.length - 1]).answers);
      this.all.push({ id: `r-${Date.now()}`, friendId, mine: false, text: answer, at: new Date().toISOString(), readAt: null });
      this.changed();
    }, 2400 + Math.random() * 1200);
    return msg;
  }

  async markRead(friendId: string) {
    let any = false;
    const now = new Date().toISOString();
    for (const m of this.all) if (m.friendId === friendId && !m.mine && !m.readAt) { m.readAt = now; any = true; }
    if (any) this.changed();
  }

  async edit(messageId: string, text: string) {
    const m = this.all.find((x) => x.id === messageId && x.mine && !x.deletedAt);
    if (!m) return;
    m.text = text; m.editedAt = new Date().toISOString();
    this.changed();
  }

  async remove(messageId: string) {
    const m = this.all.find((x) => x.id === messageId && x.mine && !x.deletedAt);
    if (!m) return;
    m.text = ''; m.outfit = null; m.garment = null; m.deletedAt = new Date().toISOString();
    this.changed();
  }

  subscribe(l: () => void) { this.listeners.add(l); return () => { this.listeners.delete(l); }; }

  reset() { this.all = seed(); this.typing.clear(); this.changed(); }
}
