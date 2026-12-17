import { useContext, useEffect, useRef, useState } from 'react';
import { OverlayContext } from '../lib/nav';
import { Check, ChevronRight, Snowflake, X } from 'lucide-react';
import { useVesti, streakOf } from '../store/store';
import { Patch } from './Patch';
import { encouragement, patchState, MILESTONES, patchLabel } from '../services/streak/streak';
import { todayKey } from '../lib/util';

/** Home: the patch with the number of days, today's state and, once, what just happened. */
export function StreakCard({ onOpen }: { onOpen: () => void }) {
  const { state, dispatch } = useVesti();
  const s = streakOf(state);
  const today = todayKey();
  const st = patchState(s, today);
  // Press the patch on (like an iron-on) when the count goes up, once the card is actually in view (not under an outfit page).
  const covered = useContext(OverlayContext);
  const prev = useRef(s.current);
  const [pop, setPop] = useState(0);
  useEffect(() => {
    if (covered) return;
    if (s.current > prev.current) setPop((n) => n + 1);
    prev.current = s.current;
  }, [s.current, covered]);

  const n = s.notice?.day === today ? s.notice.event : undefined;
  const msg = !n ? null
    : n.kind === 'saved' ? `Ton gel a sauvé ta série ❄️ ${n.used > 1 ? `(${n.used} gels utilisés)` : ''}`
    : n.kind === 'lost' ? `Ta série de ${n.was} jour${n.was > 1 ? 's' : ''} s’est arrêtée. Ce n’est pas grave : on repart, ton record reste.`
    : n.kind === 'milestone' ? `Nouveau patch « ${patchLabel(MILESTONES.find((m) => m.days === n.days)!.patch)} » cousu ! Découvre ta collection.`
    : n.kind === 'freeze-earned' ? 'Une semaine de plus : tu gagnes un gel de série ❄️'
    : null;

  const label = s.current === 0 ? 'Pas de série' : `${s.current} jour${s.current > 1 ? 's' : ''}`;
  return (
    <section className={`streak-card ${st}`}>
      <button className="streak-main" onClick={() => { if (n) dispatch({ type: 'streakSeen' }); onOpen(); }} aria-label={`Ma série : ${label}. Voir mes récompenses`}>
        <span className="streak-patch"><Patch key={pop} size={44} state={st} id={s.patch} pop={pop > 0} /></span>
        <span className="streak-txt">
          <b>{label}{st === 'lit' && <span className="streak-ok"><Check size={12} strokeWidth={3} /> aujourd’hui</span>}</b>
          <span className="muted small">{msg ?? encouragement(s, today)}</span>
        </span>
        {s.freezes > 0 && <span className="streak-freeze" title={`${s.freezes} gel${s.freezes > 1 ? 's' : ''} de série`}><Snowflake size={14} /> {s.freezes}</span>}
        {!msg && <ChevronRight size={18} className="muted" />}
      </button>
      {msg && <button className="streak-x" aria-label="Masquer ce message" onClick={() => dispatch({ type: 'streakSeen' })}><X size={15} /></button>}
    </section>
  );
}
