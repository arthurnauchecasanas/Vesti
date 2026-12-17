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
import type { Friend, FriendRequest, FriendShare, FriendsBackend, FriendsData, PersonResult, PublicProfile, SendResult, SharedGarment, SharedOutfit, SharedStreak, UsernameResult, WardrobeVisibility } from './types';
import type { Category } from '../../domain/types';
import { isValidUsername, normalizeUsername, searchKey } from './username';

const KEY = 'vesti:friends-demo:v1';

interface DemoState { me: string; data: FriendsData; pool: number; username?: string | null }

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


type W = [name: string, category: Category, subtype: SharedGarment['subtype'], color: string, brand?: string];
const wardrobe = (who: string, list: W[]): SharedGarment[] => list.map(([name, category, subtype, color, brand], i) => (
  { id: `${who}-${i}`, name, category, subtype, color, colorHex: colorInfo(color)?.hex ?? '#888888', ...(brand ? { brand } : {}) }));

/** Fictional wardrobes, so a friend's (or a public) wardrobe can be browsed in the demo. */
const WARDROBES: Record<string, SharedGarment[]> = {
  lea: wardrobe('lea', [
    ['Manteau long', 'outerwear', 'coat', 'Camel', 'Sézane'], ['Blazer', 'outerwear', 'blazer', 'Noir'], ['Pull torsadé', 'top', 'knit', 'Écru'],
    ['Chemise en soie', 'top', 'shirt', 'Blanc'], ['Pull col roulé', 'top', 'knit', 'Chocolat'], ['T-shirt rayé', 'top', 'tshirt', 'Marine'],
    ['Pantalon à pinces', 'bottom', 'trousers', 'Gris'], ['Jean droit', 'bottom', 'jeans', 'Denim'], ['Jupe plissée', 'bottom', 'skirt', 'Camel'],
    ['Mocassins', 'shoes', 'loafers', 'Noir'], ['Bottines', 'shoes', 'boots', 'Marron'], ['Baskets', 'shoes', 'sneakers', 'Blanc'],
    ['Écharpe', 'accessory', 'scarf', 'Chocolat'], ['Sac en cuir', 'accessory', 'bag', 'Marron'], ['Montre dorée', 'accessory', 'watch', 'Beige'],
  ]),
  hugo: wardrobe('hugo', [
    ['Sweat à capuche', 'top', 'hoodie', 'Vert forêt'], ['T-shirt oversize', 'top', 'tshirt', 'Noir'], ['T-shirt graphique', 'top', 'tshirt', 'Blanc'],
    ['Polo', 'top', 'polo', 'Bordeaux'], ['Jean ample', 'bottom', 'jeans', 'Denim'], ['Cargo', 'bottom', 'trousers', 'Kaki'],
    ['Short', 'bottom', 'shorts', 'Noir'], ['Baskets', 'shoes', 'sneakers', 'Blanc'], ['Running', 'shoes', 'sneakers', 'Gris clair'],
    ['Veste en jean', 'outerwear', 'jacket', 'Denim'], ['Doudoune', 'outerwear', 'puffer', 'Noir'], ['Casquette', 'accessory', 'cap', 'Noir'], ['Bonnet', 'accessory', 'beanie', 'Gris'],
  ]),
  tom: wardrobe('tom', [
    ['T-shirt', 'top', 'tshirt', 'Blanc'], ['Chemise en lin', 'top', 'shirt', 'Bleu ciel'], ['Pull', 'top', 'knit', 'Marine'],
    ['Chino', 'bottom', 'trousers', 'Beige'], ['Jean', 'bottom', 'jeans', 'Marine'], ['Running', 'shoes', 'sneakers', 'Gris clair'],
    ['Derbies', 'shoes', 'derbies', 'Marron'], ['Veste', 'outerwear', 'jacket', 'Kaki'], ['Ceinture', 'accessory', 'belt', 'Marron'],
  ]),
  chloe: wardrobe('chloe', [
    ['Veste en cuir vintage', 'outerwear', 'jacket', 'Marron'], ['Manteau à carreaux', 'outerwear', 'coat', 'Gris'], ['Pull jacquard', 'top', 'knit', 'Bordeaux'],
    ['Chemise à fleurs', 'top', 'shirt', 'Moutarde'], ['Polo rétro', 'top', 'polo', 'Vert forêt'], ['Jean taille haute', 'bottom', 'jeans', 'Denim'],
    ['Jupe midi', 'bottom', 'skirt', 'Chocolat'], ['Pantalon velours', 'bottom', 'trousers', 'Camel'], ['Bottes', 'shoes', 'boots', 'Noir'],
    ['Mocassins', 'shoes', 'loafers', 'Bordeaux'], ['Foulard', 'accessory', 'scarf', 'Moutarde'], ['Lunettes', 'accessory', 'sunglasses', 'Chocolat'],
  ]),
  max: wardrobe('max', [
    ['Blazer', 'outerwear', 'blazer', 'Marine'], ['Chemise', 'top', 'shirt', 'Blanc'], ['Pantalon', 'bottom', 'trousers', 'Gris'], ['Derbies', 'shoes', 'derbies', 'Noir'],
  ]),
};

/** Everyone the demo search can find: friends, requests, and strangers. */
const PEOPLE: { userId: string; name: string; username: string; code: string; visibility: WardrobeVisibility; wardrobe: string | null }[] = [
  { userId: 'demo-lea', name: 'Léa Martin', username: 'lea.martin', code: 'KEAH7QPX', visibility: 'public', wardrobe: 'lea' },
  { userId: 'demo-hugo', name: 'Hugo Dubois', username: 'hugo.dbs', code: 'HUGZ4K2W', visibility: 'friends', wardrobe: 'hugo' },
  { userId: 'demo-ines', name: 'Inès Kaci', username: 'ines.k', code: 'NES8R3TW', visibility: 'private', wardrobe: null },
  { userId: 'demo-tom', name: 'Tom Bernard', username: 'tom.bernard', code: 'TMRB6Y9H', visibility: 'friends', wardrobe: 'tom' },
  { userId: 'demo-sacha', name: 'Sacha Petit', username: 'sacha.ptt', code: 'SCHA5N2V', visibility: 'friends', wardrobe: 'hugo' },
  { userId: 'demo-nina', name: 'Nina Roux', username: 'nina.roux', code: 'NNA7W4QE', visibility: 'private', wardrobe: null },
  { userId: 'demo-chloe', name: 'Chloé Laurent', username: 'chloe.vintage', code: 'CHLV8Q3K', visibility: 'public', wardrobe: 'chloe' },
  { userId: 'demo-max', name: 'Max Dupont', username: 'max.dupont', code: 'MXDP5T7R', visibility: 'friends', wardrobe: 'max' },
  { userId: 'demo-camille', name: 'Camille Moreau', username: 'camille.mro', code: 'CMLM4R8T', visibility: 'public', wardrobe: 'lea' },
  { userId: 'demo-jade', name: 'Jade Lefèvre', username: 'jade.lfv', code: 'JDLF6W2N', visibility: 'friends', wardrobe: 'chloe' },
];
const person = (userId: string) => PEOPLE.find((p) => p.userId === userId);
const personByCode = (code: string) => PEOPLE.find((p) => p.code === code);
/** Adds the person's username and the wardrobe they show their friends. */
function withPerson(f: Friend): Friend {
  const p = person(f.id);
  if (!p) return f;
  const wardrobe = p.visibility !== 'private' && p.wardrobe ? WARDROBES[p.wardrobe] : null;
  return { ...f, username: p.username, share: f.share ? { ...f.share, wardrobe, wardrobeVisibility: p.visibility } : f.share };
}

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
  async list() {
    const d = structuredClone(this.s.data);
    const un = (r: FriendRequest) => ({ ...r, username: r.username ?? person(r.userId)?.username ?? null });
    return { friends: d.friends.map(withPerson), incoming: d.incoming.map(un), outgoing: d.outgoing.map(un) };
  }

  async myUsername() { return this.s.username ?? null; }
  async setUsername(raw: string): Promise<UsernameResult> {
    const u = normalizeUsername(raw);
    if (!isValidUsername(u)) return 'invalid';
    if (PEOPLE.some((p) => p.username === u)) return 'taken';
    this.s.username = u;
    this.save();
    return 'ok';
  }

  private relation(userId: string): PersonResult['relation'] {
    const d = this.s.data;
    return d.friends.some((f) => f.id === userId) ? 'friend' : d.outgoing.some((r) => r.userId === userId) ? 'sent' : d.incoming.some((r) => r.userId === userId) ? 'received' : 'none';
  }

  async search(query: string): Promise<PersonResult[]> {
    const q = searchKey(query);
    if (q.length < 2) return [];
    await new Promise((r) => setTimeout(r, 250));
    const hits = PEOPLE.filter((p) => p.username.startsWith(q) || searchKey(p.name).split(' ').some((w) => w.startsWith(q)) || searchKey(p.name).startsWith(q));
    const me = this.s.username && this.s.username.startsWith(q)
      ? [{ userId: 'me', name: 'Toi', username: this.s.username, code: this.s.me, relation: 'self' as const, wardrobeVisibility: 'private' as const }] : [];
    return [...me, ...hits.slice(0, 15).map((p) => ({ userId: p.userId, name: p.name, username: p.username, code: p.code, relation: this.relation(p.userId), wardrobeVisibility: p.visibility }))];
  }

  async profile(userId: string): Promise<PublicProfile | null> {
    const p = person(userId);
    if (!p) return null;
    const relation = this.relation(userId);
    const visible = p.visibility === 'public' || (p.visibility === 'friends' && relation === 'friend');
    return { userId, name: p.name, username: p.username, code: p.code, relation, wardrobeVisibility: p.visibility, wardrobe: visible && p.wardrobe ? WARDROBES[p.wardrobe] : null };
  }

  async send(raw: string): Promise<SendResult> {
    const code = normalizeCode(raw);
    if (!isValidCode(code)) return 'not_found';
    if (code === this.s.me) return 'self';
    const d = this.s.data;
    if (d.friends.some((f) => f.code === code)) return 'already_friends';
    if (d.outgoing.some((r) => r.code === code)) return 'already_sent';
    const inc = d.incoming.find((r) => r.code === code);
    if (inc) { await this.respond(inc.id, true); return 'accepted'; }
    const known = personByCode(code);
    const who = known ? { name: known.name.split(' ')[0], share: LATER.find((l) => known.name.startsWith(l.name))?.share ?? { streak: streak(3, 8, 'chaussette'), outfit: null, outfitPrivate: true } } : LATER[this.s.pool % LATER.length];
    if (!known) this.s.pool++;
    const req: FriendRequest = { id: `demo-out-${code}`, userId: known?.userId ?? `demo-${code}`, name: who.name, username: known?.username ?? null, code, at: new Date().toISOString() };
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
