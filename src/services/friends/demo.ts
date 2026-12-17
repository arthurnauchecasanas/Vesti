/**
 * Demo friends: fictional people kept on this device only. Used in the Claude preview and whenever
 * the online friends service is not reachable (guest mode), so the screens can be tried for real:
 * accept or decline the requests, remove a friend, add a code (the demo friend accepts a few seconds later).
 */
import { colorInfo } from '../../domain/catalog';
import type { Slot, Subtype } from '../../domain/types';
import { addDays } from '../streak/streak';
import type { PatchId } from '../streak/streak';
import { todayKey } from '../../lib/util';
import { isValidCode, normalizeCode, randomCode } from './code';
import type { Friend, FriendRequest, FriendShare, FriendsBackend, FriendsData, SendResult, SharedOutfit, SharedStreak } from './types';

const KEY = 'vesti:friends-demo:v1';

interface DemoState { me: string; data: FriendsData; pool: number }

const piece = (slot: Slot, name: string, subtype: Subtype, color: string) => ({ slot, name, subtype, color, colorHex: colorInfo(color)?.hex ?? '#888888' });

function streak(current: number, best: number, patch: PatchId, missedToday = false): SharedStreak {
  const today = todayKey();
  const last = missedToday ? addDays(today, -1) : today;
  const days = Array.from({ length: Math.min(current, 7) }, (_, i) => addDays(last, -i)).filter((d) => d > addDays(today, -7));
  return { current, best, patch, days, lastDay: current ? last : addDays(today, -9) };
}

function outfit(title: string, pieces: SharedOutfit['pieces'], daysAgo = 0): SharedOutfit {
  return { date: addDays(todayKey(), -daysAgo), title, pieces };
}

const iso = (daysAgo: number, h = 10) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(h, 12, 0, 0); return d.toISOString(); };

function seed(): DemoState {
  const share = (s: SharedStreak | null, o: SharedOutfit | null, priv = false): FriendShare => ({ streak: s, outfit: priv ? null : o, outfitPrivate: priv });
  const friends: Friend[] = [
    { id: 'demo-lea', name: 'Léa', code: 'KEAH7QPX', since: iso(40), share: share(streak(23, 41, 'carte'), outfit('Old money du lundi', [
      piece('outerwear', 'Manteau long', 'coat', 'Camel'), piece('top', 'Pull torsadé', 'knit', 'Écru'),
      piece('bottom', 'Pantalon à pinces', 'trousers', 'Gris'), piece('shoes', 'Mocassins', 'loafers', 'Noir'), piece('accessory', 'Écharpe', 'scarf', 'Chocolat'),
    ])) },
    { id: 'demo-hugo', name: 'Hugo', code: 'HUGZ4K2W', since: iso(12), share: share(streak(5, 12, 'bouton'), outfit('Street easy', [
      piece('top', 'Sweat à capuche', 'hoodie', 'Vert forêt'), piece('bottom', 'Jean ample', 'jeans', 'Denim'),
      piece('shoes', 'Baskets', 'sneakers', 'Blanc'), piece('accessory', 'Casquette', 'cap', 'Noir'),
    ])) },
    { id: 'demo-ines', name: 'Inès', code: 'NES8R3TW', since: iso(90), share: share(streak(58, 58, 'fantome'), null, true) },
    { id: 'demo-tom', name: 'Tom', code: 'TMRB6Y9H', since: iso(5), share: share(streak(0, 9, 'cactus', true), outfit('Chill du dimanche', [
      piece('top', 'T-shirt', 'tshirt', 'Blanc'), piece('bottom', 'Chino', 'trousers', 'Beige'), piece('shoes', 'Running', 'sneakers', 'Gris clair'),
    ], 3)) },
  ];
  const incoming: FriendRequest[] = [
    { id: 'demo-req-sacha', userId: 'demo-sacha', name: 'Sacha', code: 'SCHA5N2V', at: iso(0, 8) },
    { id: 'demo-req-nina', userId: 'demo-nina', name: 'Nina', code: 'NNA7W4QE', at: iso(1, 19) },
  ];
  return { me: randomCode(), data: { friends, incoming, outgoing: [] }, pool: 0 };
}

/** Shares given to people who accept later (incoming requests, codes typed in the demo). */
const LATER: { name: string; share: FriendShare }[] = [
  { name: 'Camille', share: { streak: streak(14, 30, 'carte'), outfitPrivate: false, outfit: outfit('Chic minimal', [
    piece('outerwear', 'Blazer', 'blazer', 'Marine'), piece('top', 'Chemise', 'shirt', 'Blanc'), piece('bottom', 'Jean droit', 'jeans', 'Marine'), piece('shoes', 'Derbies', 'derbies', 'Marron'),
  ]) } },
  { name: 'Malo', share: { streak: streak(2, 6, 'chaussette'), outfitPrivate: true, outfit: null } },
  { name: 'Jade', share: { streak: streak(101, 101, 'etoile'), outfitPrivate: false, outfit: outfit('Vintage soft', [
    piece('top', 'Polo en maille', 'polo', 'Bordeaux'), piece('bottom', 'Pantalon', 'trousers', 'Écru'), piece('shoes', 'Mocassins', 'loafers', 'Marron'),
  ]) } },
];
const SHARE_OF: Record<string, FriendShare> = {
  Sacha: { streak: streak(9, 9, 'cactus'), outfitPrivate: false, outfit: outfit('Techwear du jour', [
    piece('outerwear', 'Doudoune', 'puffer', 'Noir'), piece('top', 'T-shirt', 'tshirt', 'Noir'), piece('bottom', 'Cargo', 'trousers', 'Kaki'), piece('shoes', 'Running', 'sneakers', 'Gris clair'),
  ]) },
  Nina: { streak: streak(31, 31, 'fantome'), outfitPrivate: true, outfit: null },
};

export class DemoFriends implements FriendsBackend {
  kind = 'demo' as const;
  private s: DemoState;
  private listeners = new Set<() => void>();

  constructor() {
    let saved: DemoState | null = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* storage unavailable */ }
    this.s = saved?.me ? saved : seed();
    // Fictional friends always look active today (dates are rebuilt from the day of the visit).
    if (saved) {
      const fresh = seed().data.friends;
      this.s.data.friends = this.s.data.friends.map((f) => fresh.find((x) => x.id === f.id) ?? { ...f, share: SHARE_OF[f.name] ?? LATER.find((l) => l.name === f.name)?.share ?? f.share });
    }
    this.save();
  }

  private save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* storage unavailable */ } }
  private changed() { this.save(); this.listeners.forEach((l) => l()); }

  async myCode() { return this.s.me; }
  async list() { return structuredClone(this.s.data); }

  async send(raw: string): Promise<SendResult> {
    const code = normalizeCode(raw);
    if (!isValidCode(code)) return 'not_found';
    if (code === this.s.me) return 'self';
    const d = this.s.data;
    if (d.friends.some((f) => f.code === code)) return 'already_friends';
    if (d.outgoing.some((r) => r.code === code)) return 'already_sent';
    const inc = d.incoming.find((r) => r.code === code);
    if (inc) { await this.respond(inc.id, true); return 'accepted'; }
    const who = LATER[this.s.pool % LATER.length];
    this.s.pool++;
    const req: FriendRequest = { id: `demo-out-${code}`, userId: `demo-${code}`, name: who.name, code, at: new Date().toISOString() };
    d.outgoing.unshift(req);
    this.changed();
    // In the demo, the other person accepts a few seconds later.
    setTimeout(() => {
      if (!this.s.data.outgoing.some((r) => r.id === req.id)) return;
      this.s.data.outgoing = this.s.data.outgoing.filter((r) => r.id !== req.id);
      this.s.data.friends.unshift({ id: req.userId, name: req.name, code, since: new Date().toISOString(), share: who.share });
      this.changed();
      this.notice?.(`${req.name} a accepté ta demande d’ami`);
    }, 4000);
    return 'sent';
  }

  /** Lets the app show a toast when a demo friend accepts. */
  notice?: (text: string) => void;

  async respond(id: string, accept: boolean) {
    const d = this.s.data;
    const r = d.incoming.find((x) => x.id === id);
    if (!r) return;
    d.incoming = d.incoming.filter((x) => x.id !== id);
    if (accept) d.friends.unshift({ id: r.userId, name: r.name, code: r.code, since: new Date().toISOString(), share: SHARE_OF[r.name] ?? null });
    this.changed();
  }

  async cancel(id: string) { this.s.data.outgoing = this.s.data.outgoing.filter((r) => r.id !== id); this.changed(); }
  async remove(friendId: string) { this.s.data.friends = this.s.data.friends.filter((f) => f.id !== friendId); this.changed(); }
  async publish() { /* nobody real to show it to */ }

  subscribe(l: () => void) { this.listeners.add(l); return () => { this.listeners.delete(l); }; }

  /** Puts the fictional friends and requests back. */
  reset() { const me = this.s.me; this.s = { ...seed(), me }; this.changed(); }
}
