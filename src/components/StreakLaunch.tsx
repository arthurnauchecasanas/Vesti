import { useEffect, useState, type CSSProperties } from 'react';
import { useVesti, streakOf } from '../store/store';
import { Patch } from './Patch';
import { MILESTONES, patchLabel, type PatchId, type StreakEvent } from '../services/streak/streak';
import { todayKey } from '../lib/util';

/**
 * Opening the app counts the day for the series: this plays the moment on its own, without a tap.
 * The patch is sewn in the middle of the screen (a thread runs around it), the number goes up,
 * then everything fades away by itself after a few seconds (or on a tap).
 * Each streak notice is played once per device (the last one shown is remembered).
 */
const SEEN_KEY = 'vesty.streakLaunch.seen';
const DURATION = 3400;

const seen = () => { try { return localStorage.getItem(SEEN_KEY); } catch { return null; } };
const markSeen = (id: string) => { try { localStorage.setItem(SEEN_KEY, id); } catch { /* private mode */ } };

interface Shown { id: string; event: StreakEvent; current: number; best: number; patch: PatchId }

function texts(e: StreakEvent, current: number, best: number): { title: string; sub: string; from: number } {
  const days = (n: number) => `${n}\u00a0jour${n > 1 ? 's' : ''}`;
  switch (e.kind) {
    case 'up':
      return e.count === 1
        ? { title: 'Série lancée\u00a0!', sub: 'Reviens demain pour la continuer.', from: 0 }
        : { title: 'Ta série continue\u00a0!', sub: 'Reviens demain pour coudre le jour suivant.', from: e.count - 1 };
    case 'freeze-earned':
      return { title: 'Un gel de série gagné ❄️', sub: 'Il sauvera ta série si tu oublies un jour.', from: e.count - 1 };
    case 'milestone': {
      const m = MILESTONES.find((x) => x.days === e.days);
      return { title: m ? m.badge : `${e.days} jours !`, sub: m ? `Nouveau patch «\u00a0${patchLabel(m.patch)}\u00a0» cousu\u00a0!` : 'Nouveau patch cousu\u00a0!', from: e.days - 1 };
    }
    case 'saved':
      return { title: 'Série sauvée ❄️', sub: e.used > 1 ? `${e.used} gels ont couvert les jours manqués.` : 'Ton gel a couvert le jour manqué.', from: Math.max(0, current - 1) };
    case 'lost':
      return { title: 'Nouvelle série lancée', sub: `Ta série de ${days(e.was)} s’est arrêtée, ton record de ${days(Math.max(best, e.was))} reste.`, from: 0 };
  }
}

export function StreakLaunch({ onActive }: { onActive?: (on: boolean) => void }) {
  const { state } = useVesti();
  const s = streakOf(state);
  const n = s.notice;
  const [shown, setShown] = useState<Shown | null>(null);
  const [leaving, setLeaving] = useState(false);

  // A notice from today that this device has not played yet: play it.
  useEffect(() => {
    if (!state.onboarded || !n || n.day !== todayKey() || n.id === seen() || s.current === 0) return;
    markSeen(n.id);
    const patch = n.event.kind === 'milestone' ? (MILESTONES.find((m) => m.days === (n.event as { days: number }).days)?.patch ?? s.patch) : s.patch;
    setLeaving(false);
    setShown({ id: n.id, event: n.event, current: s.current, best: s.best, patch });
  }, [n?.id, state.onboarded]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { onActive?.(!!shown); }, [shown, onActive]);

  // Leaves on its own.
  useEffect(() => {
    if (!shown) return;
    const t1 = setTimeout(() => setLeaving(true), DURATION);
    return () => clearTimeout(t1);
  }, [shown]);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => { setShown(null); setLeaving(false); }, 380);
    return () => clearTimeout(t);
  }, [leaving]);

  // The number rolls from yesterday's count to today's.
  const t = shown ? texts(shown.event, shown.current, shown.best) : null;
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!shown || !t) return;
    setCount(t.from);
    const id = setTimeout(() => setCount(shown.current), 900);
    return () => clearTimeout(id);
  }, [shown?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!shown || !t) return null;
  const rolled = count === shown.current;
  return (
    <div className={`streak-launch${leaving ? ' leaving' : ''}`} role="status" aria-live="polite" onClick={() => setLeaving(true)}>
      <div className="sl-card">
        <div className="sl-stage">
          <svg className="sl-thread" viewBox="0 0 200 200" aria-hidden>
            <mask id={`slm-${shown.id}`}><circle className="sl-reveal" cx="100" cy="100" r="86" pathLength={100} /></mask>
            <circle className="sl-seam" cx="100" cy="100" r="86" mask={`url(#slm-${shown.id})`} />
          </svg>
          <span className="sl-sparks" aria-hidden>{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ '--a': `${i * 45}deg` } as CSSProperties} />)}</span>
          <span className="sl-patch"><Patch id={shown.patch} size={118} state="lit" pop /></span>
        </div>
        <div className="sl-count" aria-label={`${shown.current} jour${shown.current > 1 ? 's' : ''} de série`}>
          <span className="sl-roll" key={count} data-up={rolled || undefined}>{count}</span>
          <small>jour{count > 1 ? 's' : ''}</small>
        </div>
        <p className="sl-title">{t.title}</p>
        <p className="sl-sub">{t.sub}</p>
        <span className="sl-bar" aria-hidden><i style={{ animationDuration: `${DURATION}ms` }} /></span>
      </div>
    </div>
  );
}
