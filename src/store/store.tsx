import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import type { AppState, Garment, Outfit, OutfitItems, Profile, Weather } from '../domain/types';
import { defaultProfile, demoWardrobe, demoWeather } from '../data/demo';
import { LocalRepository, accountKey } from '../services/storage/repository';
import { AccountError, api, type Session } from '../services/account/api';
import { loadMeta, push, saveMeta, unpack } from '../services/account/sync';
import { emptyTaste, learn, outfitIds, describeTaste } from '../services/stylist/taste';
import { generateLocal, canGenerate, type StyleContext } from '../services/stylist/engine';
import { parseOccasion } from '../services/stylist/occasion';
import { resolveAI, AIError, type StylistAI } from '../services/ai';
import { uid, todayKey, isToday } from '../lib/util';
import { patchLabel, checkIn, emptyStreak, normalizeStreak, reconcile, MILESTONES, type PatchId, type Streak } from '../services/streak/streak';

/** Longest name I can give to a look. */
export const MAX_OUTFIT_NAME = 40;

const initial = (): AppState => ({
  version: 1,
  onboarded: false,
  profile: defaultProfile,
  wardrobe: [],
  outfits: [],
  generatedCount: 0,
  taste: emptyTaste(),
  weather: demoWeather,
  engine: 'auto',
  streak: emptyStreak(),
});

/** Older saved data has no streak (or a partial one): fill it in without touching the rest. */
const migrate = (s: AppState): AppState => ({ ...s, streak: normalizeStreak(s.streak) });

type Action =
  | { type: 'finishOnboarding'; profile: Profile; withDemo: boolean }
  | { type: 'profile'; profile: Partial<Profile> }
  | { type: 'addGarment'; garment: Garment }
  | { type: 'updateGarment'; garment: Garment }
  | { type: 'deleteGarment'; id: string }
  | { type: 'loadDemo' }
  | { type: 'setDirty'; ids: string[]; dirty: boolean }
  | { type: 'addOutfits'; outfits: Outfit[]; today?: boolean }
  | { type: 'updateItems'; id: string; items: OutfitItems; explanation?: string }
  | { type: 'feedback'; id: string; value: 'like' | 'dislike' | undefined }
  | { type: 'toggleSave'; id: string }
  | { type: 'renameOutfit'; id: string; name: string }
  | { type: 'wear'; id: string }
  | { type: 'weather'; weather: Weather }
  | { type: 'engine'; engine: AppState['engine'] }
  | { type: 'streakSync' }
  | { type: 'checkIn' }
  | { type: 'streakSeen' }
  | { type: 'patch'; patch: PatchId }
  | { type: 'reset' }
  | { type: 'replace'; state: AppState };

function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'finishOnboarding':
      return { ...s, onboarded: true, profile: a.profile, wardrobe: a.withDemo ? mergeDemo(s.wardrobe) : s.wardrobe };
    case 'profile':
      return { ...s, profile: { ...s.profile, ...a.profile } };
    case 'addGarment':
      return { ...s, wardrobe: [a.garment, ...s.wardrobe] };
    case 'updateGarment':
      return { ...s, wardrobe: s.wardrobe.map((g) => (g.id === a.garment.id ? a.garment : g)) };
    case 'deleteGarment': {
      // An outfit must never reference a garment that no longer exists.
      const outfits = s.outfits.filter((o) => !outfitIds(o).includes(a.id));
      return { ...s, wardrobe: s.wardrobe.filter((g) => g.id !== a.id), outfits, todayOutfitId: outfits.some((o) => o.id === s.todayOutfitId) ? s.todayOutfitId : undefined };
    }
    case 'setDirty':
      return { ...s, wardrobe: s.wardrobe.map((g) => (a.ids.includes(g.id) ? { ...g, dirty: a.dirty || undefined } : g)) };
    case 'loadDemo':
      return { ...s, wardrobe: mergeDemo(s.wardrobe) };
    case 'addOutfits':
      return {
        ...s,
        outfits: [...a.outfits, ...s.outfits].slice(0, 120),
        generatedCount: s.generatedCount + a.outfits.length,
        ...(a.today && a.outfits[0] ? { todayOutfitId: a.outfits[0].id, todayDate: todayKey() } : {}),
      };
    case 'updateItems':
      return { ...s, outfits: s.outfits.map((o) => (o.id === a.id ? { ...o, items: a.items, explanation: a.explanation ?? o.explanation } : o)) };
    case 'feedback': {
      const o = s.outfits.find((x) => x.id === a.id);
      if (!o) return s;
      let taste = s.taste;
      if (o.feedback) taste = learn(taste, o, s.wardrobe, o.feedback === 'like' ? -1 : 1); // undo previous
      if (a.value) taste = learn(taste, o, s.wardrobe, a.value === 'like' ? 1 : -1);
      return { ...s, taste, outfits: s.outfits.map((x) => (x.id === a.id ? { ...x, feedback: a.value } : x)) };
    }
    case 'renameOutfit': {
      const name = a.name.trim().slice(0, MAX_OUTFIT_NAME);
      return { ...s, outfits: s.outfits.map((x) => (x.id === a.id ? { ...x, name: name || undefined } : x)) };
    }
    case 'toggleSave': {
      const o = s.outfits.find((x) => x.id === a.id);
      if (!o) return s;
      const taste = learn(s.taste, o, s.wardrobe, o.saved ? -0.6 : 0.6);
      return { ...s, taste, outfits: s.outfits.map((x) => (x.id === a.id ? { ...x, saved: !x.saved } : x)) };
    }
    case 'wear': {
      const o = s.outfits.find((x) => x.id === a.id);
      if (!o || isToday(o.wornAt)) return s;
      const ids = outfitIds(o);
      const now = new Date().toISOString();
      return {
        ...s,
        taste: learn(s.taste, o, s.wardrobe, 0.4),
        wardrobe: s.wardrobe.map((g) => (ids.includes(g.id) ? { ...g, wearCount: g.wearCount + 1, lastWornAt: now } : g)),
        outfits: s.outfits.map((x) => (x.id === a.id ? { ...x, wornAt: now } : x)),
      };
    }
    case 'weather':
      return { ...s, weather: a.weather };
    case 'engine':
      return { ...s, engine: a.engine };
    case 'streakSync':
      return withStreak(s, reconcile(streakOf(s), todayKey()));
    case 'checkIn':
      return withStreak(s, checkIn(streakOf(s), todayKey()));
    case 'streakSeen':
      return streakOf(s).notice ? { ...s, streak: { ...streakOf(s), notice: undefined } } : s;
    case 'patch':
      return { ...s, streak: { ...streakOf(s), patch: a.patch } };
    case 'reset':
      return initial();
    case 'replace':
      return migrate(a.state);
  }
}

export const streakOf = (s: AppState): Streak => s.streak ?? emptyStreak();
const withStreak = (s: AppState, next: Streak) => (next === s.streak ? s : { ...s, streak: next });

/** Light actions that make today count for the series (opening the look of the day dispatches 'checkIn'). */
const COUNTS = new Set<Action['type']>(['addGarment', 'updateGarment', 'updateItems', 'feedback', 'toggleSave', 'wear', 'setDirty']);
function root(s: AppState, a: Action): AppState {
  const next = reducer(s, a);
  if (next === s || !COUNTS.has(a.type) || !next.onboarded) return next;
  return withStreak(next, checkIn(streakOf(next), todayKey()));
}

function mergeDemo(w: Garment[]) {
  const have = new Set(w.map((g) => g.id));
  return [...w, ...demoWardrobe().filter((g) => !have.has(g.id))];
}

export interface Toast { id: number; text: string; tone?: 'info' | 'error' }

interface Ctx {
  state: AppState;
  dispatch: (a: Action) => void;
  ai: StylistAI | null;
  aiReady: boolean;
  toast: (text: string, tone?: Toast['tone']) => void;
  toasts: Toast[];
  generate: (opts?: { count?: number; today?: boolean; keep?: Partial<OutfitItems>; forceLocal?: boolean; occasion?: string }) => Promise<Outfit[]>;
  generating: boolean;
  styleContext: () => StyleContext;
  storageWarning: string | null;
  disableAI: () => void;
  /** Account sync: 'off' for guests. */
  sync: 'off' | 'saving' | 'saved' | 'pending';
  /** Sends pending changes now (before logging out). Resolves false if they could not be sent. */
  flush: () => Promise<boolean>;
}

const VestiContext = createContext<Ctx | null>(null);

export function VestiProvider({ children, account, onExpired }: { children: ReactNode; account?: Session | null; onExpired?: () => void }) {
  const userId = account?.user.id;
  const token = account?.token;
  const [repo] = useState(() => new LocalRepository(userId ? accountKey(userId) : undefined));
  const [state, dispatch] = useReducer(root, undefined, () => { const saved = repo.load(); return saved ? migrate(saved) : initial(); });
  const [ai, setAi] = useState<StylistAI | null>(null);
  const [aiReady, setAiReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [generating, setGenerating] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  // ---- Account sync (signed in only). The device cache is the source of truth; the server gets a copy.
  const [sync, setSync] = useState<Ctx['sync']>(userId ? (loadMeta(userId).synced ? 'saved' : 'pending') : 'off');
  const quietState = useRef<AppState | null>(state); // states that must not be sent back (initial load, pulled from server)
  const pushTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pushing = useRef<Promise<boolean> | null>(null);
  const onExpiredRef = useRef(onExpired);
  onExpiredRef.current = onExpired;

  const runPush = useCallback(async (): Promise<boolean> => {
    if (!userId || !token) return true;
    if (pushing.current) await pushing.current;
    const meta = loadMeta(userId);
    if (meta.synced) { setSync('saved'); return true; }
    setSync('saving');
    const job = (async () => {
      try {
        const sent = stateRef.current;
        const uploaded = await push(token, sent, meta.updatedAt ?? new Date().toISOString(), meta.uploaded);
        const now = loadMeta(userId);
        // Only mark synced if nothing changed while uploading.
        saveMeta(userId, { ...now, uploaded, synced: stateRef.current === sent ? true : now.synced });
        setSync(stateRef.current === sent ? 'saved' : 'pending');
        return true;
      } catch (e) {
        setSync('pending');
        if (e instanceof AccountError && e.status === 401) onExpiredRef.current?.();
        return false;
      }
    })();
    pushing.current = job;
    try { return await job; } finally { pushing.current = null; }
  }, [userId, token]);

  const schedulePush = useCallback((delay = 1500) => {
    clearTimeout(pushTimer.current);
    pushTimer.current = setTimeout(() => { runPush().then((ok) => { if (!ok) schedulePush(30_000); }); }, delay);
  }, [runPush]);

  useEffect(() => {
    const r = repo.save(state);
    setStorageWarning(r.ok ? null : r.reason === 'quota'
      ? 'Stockage plein : les dernières photos ne sont pas enregistrées sur cet appareil.'
      : 'Stockage indisponible ici : tes données ne seront pas conservées après fermeture.');
    if (!userId) return;
    if (state === quietState.current) return;
    saveMeta(userId, { ...loadMeta(userId), updatedAt: new Date().toISOString(), synced: false });
    setSync('pending');
    schedulePush();
  }, [state, repo, userId, schedulePush]);

  // On open: send what is pending, or take the server copy if another device saved something newer.
  useEffect(() => {
    if (!userId || !token) return;
    let alive = true;
    const meta = loadMeta(userId);
    if (!meta.synced) schedulePush(300);
    else api.getState(token).then(async (remote) => {
      const now = loadMeta(userId);
      if (!alive || !remote.state || !remote.updatedAt || !now.synced || (now.updatedAt && remote.updatedAt <= now.updatedAt)) return;
      const next = await unpack(token, remote.state, stateRef.current);
      if (!alive || !loadMeta(userId).synced) return;
      quietState.current = next;
      saveMeta(userId, { ...loadMeta(userId), updatedAt: remote.updatedAt, synced: true });
      dispatch({ type: 'replace', state: next });
    }).catch((e) => { if (e instanceof AccountError && e.status === 401) onExpiredRef.current?.(); });
    const online = () => { if (!loadMeta(userId).synced) schedulePush(300); };
    window.addEventListener('online', online);
    return () => { alive = false; window.removeEventListener('online', online); clearTimeout(pushTimer.current); };
  }, [userId, token, schedulePush]);

  // Series: apply missed days when the app opens or comes back to the foreground (the day may have changed).
  useEffect(() => {
    dispatch({ type: 'streakSync' });
    const on = () => { if (document.visibilityState === 'visible') dispatch({ type: 'streakSync' }); };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  const flush = useCallback(async () => { clearTimeout(pushTimer.current); return runPush(); }, [runPush]);

  useEffect(() => {
    let alive = true;
    resolveAI().then((p) => { if (alive) { setAi(p); setAiReady(true); } });
    return () => { alive = false; };
  }, []);

  const toast = useCallback((text: string, tone: Toast['tone'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);

  // A day that just counted gets a short toast, wherever the user is (the home patch animates on its own).
  const lastNotice = useRef(streakOf(state).notice?.id);
  useEffect(() => {
    const n = streakOf(state).notice;
    if (!n || n.id === lastNotice.current || n.day !== todayKey()) return;
    lastNotice.current = n.id;
    const e = n.event;
    if (e.kind === 'up') toast(e.count === 1 ? '🧵 Série lancée ! Reviens demain pour la continuer.' : `🧵 ${e.count} jours d’affilée !`);
    else if (e.kind === 'freeze-earned') toast(`🧵 ${e.count} jours ! Tu gagnes un gel de série ❄️`);
    else if (e.kind === 'milestone') toast(`🏅 ${e.days} jours : nouveau patch « ${patchLabel(MILESTONES.find((m) => m.days === e.days)!.patch)} » !`);
  }, [state, toast]);

  const styleContext = useCallback((): StyleContext => {
    const s = stateRef.current;
    return { wardrobe: s.wardrobe.filter((g) => !g.dirty), profile: s.profile, taste: s.taste, weather: s.weather, recent: s.outfits.slice(0, 8) };
  }, []);

  const generate = useCallback<Ctx['generate']>(async (opts = {}) => {
    const s = stateRef.current;
    // Pieces in the laundry are never sent to Claude nor to the local engine.
    const clean = s.wardrobe.filter((g) => !g.dirty);
    if (!canGenerate(clean)) {
      if (canGenerate(s.wardrobe)) toast('Trop de pièces au sale : il manque un haut, un bas ou des chaussures propres.', 'error');
      return [];
    }
    const keptIds = opts.keep ? [opts.keep.top, opts.keep.bottom, opts.keep.shoes, opts.keep.outerwear, ...(opts.keep.accessories ?? [])].filter(Boolean) : [];
    if (keptIds.some((id) => !clean.some((g) => g.id === id))) { toast('Cette pièce est au sale.', 'error'); return []; }
    const count = opts.count ?? 1;
    const occasion = parseOccasion(opts.occasion);
    setGenerating(true);
    const make = (p: { items: OutfitItems; title: string; explanation: string }, source: Outfit['source']): Outfit => ({
      id: uid('o'), items: p.items, title: p.title, explanation: p.explanation, source,
      createdAt: new Date().toISOString(), weather: { tempC: s.weather.tempC, condition: s.weather.condition },
      ...(occasion ? { occasion: occasion.text } : {}),
    });
    let outfits: Outfit[] = [];
    try {
      if (ai && s.engine === 'auto' && !opts.forceLocal) {
        try {
          const props = await ai.generateOutfits({
            wardrobe: clean, profile: s.profile, weather: s.weather,
            tasteSummary: describeTaste(s.taste, s.wardrobe),
            recentOutfits: s.outfits.slice(0, 5).map((o) => o.items), count, keep: opts.keep,
            ...(occasion ? { occasion: occasion.text } : {}),
          });
          outfits = props.slice(0, count).map((p) => make(p, 'claude'));
        } catch (e) {
          if (e instanceof AIError && e.code === 'not_granted') setAi(null);
          const msg = e instanceof AIError && e.code === 'not_granted'
            ? 'Accès à Claude refusé : le moteur local prend le relais.'
            : 'Claude n’a pas pu répondre : proposition du moteur local.';
          toast(msg, 'error');
        }
      }
      if (outfits.length < count) {
        const local = generateLocal({ ...styleContext(), occasion }, count - outfits.length, opts.keep);
        if (!ai || s.engine === 'local' || opts.forceLocal) await new Promise((r) => setTimeout(r, 650)); // let the loading state breathe
        outfits = [...outfits, ...local.map((c) => make(c, 'local'))];
      }
      if (outfits.length) dispatch({ type: 'addOutfits', outfits, today: opts.today });
      return outfits;
    } finally {
      setGenerating(false);
    }
  }, [ai, toast, styleContext]);

  const disableAI = useCallback(() => setAi(null), []);
  const value = useMemo<Ctx>(() => ({ state, dispatch, ai, aiReady, toast, toasts, generate, generating, styleContext, storageWarning, disableAI, sync, flush }),
    [state, ai, aiReady, toast, toasts, generate, generating, styleContext, storageWarning, disableAI, sync, flush]);
  return <VestiContext.Provider value={value}>{children}</VestiContext.Provider>;
}

export function useVesti() {
  const c = useContext(VestiContext);
  if (!c) throw new Error('useVesti outside provider');
  return c;
}

export const useGarment = (id?: string) => {
  const { state } = useVesti();
  return id ? state.wardrobe.find((g) => g.id === id) : undefined;
};
