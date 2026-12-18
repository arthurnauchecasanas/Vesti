/**
 * Daily streak ("série") shown as an embroidered patch, in the spirit of Duolingo. Pure functions only: no clock,
 * no storage. The caller passes the local calendar day (todayKey()) and the current time.
 *
 * - A day counts as soon as the user opens the app (or does one light action in it, see the store).
 * - Missing a day breaks the series, unless a freeze ("gel") covers it: freezes are consumed
 *   automatically, one per missed day, only when there are enough to cover every missed day.
 * - One freeze is earned for every 7 days of series, up to MAX_FREEZES in stock.
 * - Milestones (MILESTONES) unlock rewards once and for all, even if the series is lost later:
 *   each one sews a new patch into the collection.
 */

export const MAX_FREEZES = 2;
export const FREEZE_EVERY = 7;

/** Embroidered patches (drawn in components/Patch.tsx). Parts of them take the user's theme colour. */
export type PatchId = 'chaussette' | 'bouton' | 'cactus' | 'carte' | 'fantome' | 'pirate' | 'etoile' | 'eclair' | 'diamant';

export interface Milestone {
  days: number;
  /** Badge name. */
  badge: string;
  /** What the badge says about the user. */
  blurb: string;
  /** Patch sewn into the collection by this milestone. */
  patch: PatchId;
  /** Special app theme unlocked by this milestone, if any (see STREAK_THEMES). */
  theme?: string;
}

export const MILESTONES: Milestone[] = [
  { days: 3, badge: 'Premier point', blurb: '3 jours d’affilée : ton premier patch est cousu.', patch: 'bouton' },
  { days: 7, badge: 'Une semaine cousue', blurb: 'Une semaine complète.', patch: 'cactus' },
  { days: 14, badge: 'Double piqûre', blurb: 'Deux semaines sans lâcher.', patch: 'carte' },
  { days: 30, badge: 'Un mois brodé', blurb: 'Un mois entier de looks.', patch: 'fantome', theme: 'Mandarine' },
  { days: 60, badge: 'Pirate du style', blurb: 'Deux mois : c’est devenu un rituel.', patch: 'pirate' },
  { days: 100, badge: 'Centenaire', blurb: '100 jours. Respect.', patch: 'etoile', theme: 'Or' },
  { days: 200, badge: 'Légende', blurb: '200 jours de style.', patch: 'eclair' },
  { days: 365, badge: 'Une année de style', blurb: '365 jours, une année complète.', patch: 'diamant' },
];

/** Special accent themes unlocked by the series (name → colour), offered next to the favourite colours. */
export const STREAK_THEMES: Record<string, string> = { Mandarine: '#ff6a1a', Or: '#d9a21b' };
/** Theme names saved by older versions. */
export const LEGACY_THEMES: Record<string, string> = { Flamme: 'Mandarine' };

const PATCH_LABEL: Record<PatchId, string> = {
  chaussette: 'Chaussette', bouton: 'Bouton', cactus: 'Cactus', carte: 'Carte double', fantome: 'Fantôme',
  pirate: 'Pirate', etoile: 'Étoile', eclair: 'Éclair', diamant: 'Diamant',
};
export const patchLabel = (id: PatchId) => PATCH_LABEL[id];

export const PATCHES: { id: PatchId; label: string; unlockAt: number }[] = [
  { id: 'chaussette', label: 'Chaussette', unlockAt: 0 },
  ...MILESTONES.map((m) => ({ id: m.patch, label: PATCH_LABEL[m.patch], unlockAt: m.days })),
];
export type StreakEvent =
  | { kind: 'up'; count: number }
  | { kind: 'freeze-earned'; count: number }
  | { kind: 'milestone'; days: number }
  | { kind: 'saved'; used: number }
  | { kind: 'lost'; was: number };

export interface Streak {
  /** Days in the current series (0 = no series). */
  current: number;
  best: number;
  /** Last local day (YYYY-MM-DD) that counted, or covered by a freeze. */
  lastDay?: string;
  /** ISO time of the last counted action: tells a time-zone jump from a real missed day. */
  lastAt?: string;
  freezes: number;
  /** Days saved by a freeze (most recent last, capped). */
  frozenDays: string[];
  /** Days that counted (most recent last, capped): drives the week strip. */
  days: string[];
  /** Milestones reached at least once (in days). */
  reached: number[];
  /** Patch shown on the home screen (chosen among the unlocked ones). */
  patch: PatchId;
  /** Last thing worth telling the user; cleared once seen. */
  notice?: { id: string; day: string; event: StreakEvent };
}

export const emptyStreak = (): Streak => ({ current: 0, best: 0, freezes: 0, frozenDays: [], days: [], reached: [], patch: 'chaussette' });

/** Accepts anything saved by an older version (or nothing) and returns a valid streak. */
/** Flame looks saved before the patches existed, and the patch that replaces each one. */
const LEGACY_FLAMES: Record<string, PatchId> = { classique: 'chaussette', braise: 'cactus', double: 'carte', couronne: 'pirate', halo: 'etoile', eclat: 'eclair' };

export function normalizeStreak(s: (Partial<Streak> & { flame?: string }) | undefined | null): Streak {
  const e = emptyStreak();
  if (!s || typeof s !== 'object') return e;
  const n = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : d);
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && DAY.test(x)) : []);
  const current = n(s.current);
  return {
    current,
    best: Math.max(current, n(s.best)),
    lastDay: typeof s.lastDay === 'string' && DAY.test(s.lastDay) ? s.lastDay : undefined,
    lastAt: typeof s.lastAt === 'string' ? s.lastAt : undefined,
    freezes: Math.min(MAX_FREEZES, n(s.freezes)),
    frozenDays: arr(s.frozenDays),
    days: arr(s.days),
    reached: Array.isArray(s.reached) ? s.reached.filter((x) => typeof x === 'number') : [],
    patch: PATCHES.some((p) => p.id === s.patch) ? s.patch! : (s.flame && LEGACY_FLAMES[s.flame]) || 'chaussette',
    notice: s.notice && typeof s.notice.id === 'string' && typeof s.notice.day === 'string' ? s.notice : undefined,
  };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Calendar days between two local day keys (b - a). Independent of the time zone and of DST. */
export function dayDiff(a: string, b: string): number {
  const t = (k: string) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((t(b) - t(a)) / 86_400_000);
}
/** Day key `n` days after `k`. */
export function addDays(k: string, n: number): string {
  const [y, m, d] = k.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

const keep = (list: string[], add: string[], max = 60) => [...list.filter((d) => !add.includes(d)), ...add].slice(-max);
const notice = (event: StreakEvent, day: string, now: Date) => ({ id: `${now.getTime().toString(36)}-${event.kind}`, day, event });

/**
 * Applies the days missed since the last counted day: freezes cover them if there are enough,
 * otherwise the series goes back to zero. Call it when the app opens and before each check-in.
 * A day key in the past (clock set back, travel westward) changes nothing.
 */
export function reconcile(s: Streak, today: string, now: Date = new Date()): Streak {
  if (!s.lastDay || s.current === 0) return s;
  const gap = dayDiff(s.lastDay, today);
  if (gap <= 1) return s;
  // Travelling east can skip a date while less than a day really went by: not a missed day.
  if (s.lastAt) {
    const elapsed = now.getTime() - new Date(s.lastAt).getTime();
    if (elapsed >= 0 && elapsed < 86_400_000) return s;
  }
  const missed = gap - 1;
  if (s.freezes >= missed) {
    const covered = Array.from({ length: missed }, (_, i) => addDays(s.lastDay!, i + 1));
    return { ...s, freezes: s.freezes - missed, lastDay: addDays(today, -1), frozenDays: keep(s.frozenDays, covered), notice: notice({ kind: 'saved', used: missed }, today, now) };
  }
  return { ...s, current: 0, notice: notice({ kind: 'lost', was: s.current }, today, now) };
}

/** Counts today (once per local day). Returns the same object when nothing changed. */
export function checkIn(prev: Streak, today: string, now: Date = new Date()): Streak {
  const s = reconcile(prev, today, now);
  if (s.lastDay && dayDiff(s.lastDay, today) <= 0) return s; // already counted, or clock went back
  const current = s.current + 1;
  let freezes = s.freezes;
  let event: StreakEvent = { kind: 'up', count: current };
  if (current % FREEZE_EVERY === 0 && freezes < MAX_FREEZES) { freezes += 1; event = { kind: 'freeze-earned', count: current }; }
  const m = MILESTONES.find((x) => x.days === current && !s.reached.includes(x.days));
  if (m) event = { kind: 'milestone', days: m.days };
  // Today's "saved" or "lost" notice, not seen yet, stays unless a bigger moment replaces it.
  const keepOld = event.kind === 'up' && s.notice?.day === today && (s.notice.event.kind === 'saved' || s.notice.event.kind === 'lost');
  return {
    ...s,
    current,
    best: Math.max(s.best, current),
    lastDay: today,
    lastAt: now.toISOString(),
    freezes,
    days: keep(s.days, [today]),
    reached: m ? [...s.reached, m.days] : s.reached,
    notice: keepOld ? s.notice : notice(event, today, now),
  };
}

/** Patch state on the home screen: sewn today, waiting for today, or no series. */
export function patchState(s: Streak, today: string): 'lit' | 'waiting' | 'out' {
  if (s.current === 0) return 'out';
  if (s.lastDay === today) return 'lit';
  return 'waiting';
}

/** Next milestone to reach and progress towards it (0..1). */
export function nextMilestone(s: Streak): { m: Milestone; progress: number } | null {
  const m = MILESTONES.find((x) => x.days > s.current);
  if (!m) return null;
  const prev = [...MILESTONES].reverse().find((x) => x.days <= s.current)?.days ?? 0;
  return { m, progress: (s.current - prev) / (m.days - prev) };
}

/** Patches unlocked so far (milestones are never taken back). */
export function unlockedPatches(s: Streak): PatchId[] {
  return PATCHES.filter((p) => p.unlockAt === 0 || s.reached.includes(p.unlockAt)).map((p) => p.id);
}
export function unlockedThemes(s: Streak): string[] {
  return MILESTONES.filter((m) => m.theme && s.reached.includes(m.days)).map((m) => m.theme!);
}

/** Kind words, never guilt. */
export function encouragement(s: Streak, today: string): string {
  const st = patchState(s, today);
  if (st === 'lit') {
    const n = nextMilestone(s);
    return n ? `Plus que ${n.m.days - s.current} jour${n.m.days - s.current > 1 ? 's' : ''} avant « ${n.m.badge} ».` : 'Tu as tout débloqué. Légendaire.';
  }
  if (st === 'waiting') return s.current === 1 ? 'Reviens aujourd’hui pour continuer ta série.' : `Ouvre Vesty aujourd’hui pour garder tes ${s.current} jours.`;
  return s.best > 0 ? `Ton record : ${s.best} jour${s.best > 1 ? 's' : ''}. Une nouvelle série commence aujourd’hui.` : 'Ouvre Vesty chaque jour pour coudre ton premier patch.';
}
