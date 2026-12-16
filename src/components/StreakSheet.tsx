import { Check, Lock, Snowflake } from 'lucide-react';
import { useVesti, streakOf } from '../store/store';
import { Sheet, Progress } from './ui';
import { Flame } from './Flame';
import { addDays, encouragement, flameState, FLAME_STYLES, FREEZE_EVERY, MAX_FREEZES, MILESTONES, nextMilestone, STREAK_THEMES, unlockedFlames } from '../services/streak/streak';
import { themeChoice } from '../services/streak/theme';
import { cx, todayKey } from '../lib/util';

const WEEKDAY = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

/** "Ma série" and "Mes récompenses": the flame, the last 7 days, freezes, badges, flame styles and themes. */
export function StreakSheet({ onClose }: { onClose: () => void }) {
  const { state, dispatch, toast } = useVesti();
  const s = streakOf(state);
  const today = todayKey();
  const st = flameState(s, today);
  const next = nextMilestone(s);
  const flames = unlockedFlames(s);
  const theme = themeChoice(state).name;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const dayOf = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };

  return (
    <Sheet title="Ma série" onClose={onClose}>
      <div className="streak-hero">
        <Flame size={74} state={st} style={s.flame} title={st === 'out' ? 'Flamme éteinte' : 'Flamme de ta série'} />
        <div>
          <p className="streak-big">{s.current}<span> jour{s.current > 1 ? 's' : ''}</span></p>
          <p className="muted small" style={{ margin: 0 }}>{encouragement(s, today)}</p>
        </div>
      </div>

      <div className="streak-week" aria-label="Les 7 derniers jours">
        {week.map((k) => {
          const on = s.days.includes(k), frozen = s.frozenDays.includes(k);
          return (
            <div key={k} className={cx('wd', on && 'on', frozen && 'frozen', k === today && 'today')}>
              <span className="d">{WEEKDAY[dayOf(k)]}</span>
              <span className="c" aria-label={on ? 'validé' : frozen ? 'sauvé par un gel' : k === today ? 'aujourd’hui' : 'manqué'}>
                {on ? <Check size={14} /> : frozen ? <Snowflake size={13} /> : null}</span>
            </div>
          );
        })}
      </div>

      <div className="streak-stats">
        <div className="kpi"><div className="v">{s.best}</div><div className="l">Record (jours)</div></div>
        <div className="kpi"><div className="v freeze">{s.freezes}<span>/{MAX_FREEZES}</span></div><div className="l">Gels de série</div></div>
      </div>
      <p className="muted small streak-help"><Snowflake size={13} /> Un gel gagné tous les {FREEZE_EVERY} jours de série ({MAX_FREEZES} au maximum). Si tu oublies un jour, il est utilisé tout seul pour sauver ta série.</p>
      <p className="muted small streak-help">Un jour compte dès que tu ouvres ton look du jour, aimes, sauvegardes ou portes une tenue, ou ajoutes une pièce.</p>

      {next && <div className="streak-next">
        <div className="section-head" style={{ margin: '0 0 8px' }}><h3 className="h3">Prochain palier : {next.m.days} jours</h3><span className="muted small">{next.m.days - s.current} j</span></div>
        <Progress value={next.progress} />
      </div>}

      <h3 className="h3 streak-h">Mes récompenses</h3>
      <div className="badges">
        {MILESTONES.map((m) => {
          const got = s.reached.includes(m.days);
          return (
            <div key={m.days} className={cx('badge', got && 'got')} title={m.blurb}>
              <span className="medal">{got ? <Flame size={20} style={m.flame ?? 'classique'} /> : <Lock size={16} />}</span>
              <b>{m.badge}</b>
              <span className="small muted">{got ? m.blurb : `${m.days} jours${m.flame ? ' · nouvelle flamme' : ''}${m.theme ? ` · thème ${m.theme}` : ''}`}</span>
            </div>
          );
        })}
      </div>

      <h3 className="h3 streak-h">Style de flamme</h3>
      <p className="muted small" style={{ margin: '-4px 0 10px' }}>Elle prend toujours la couleur de ton thème.</p>
      <div className="flame-styles" role="radiogroup" aria-label="Style de flamme">
        {FLAME_STYLES.map((f) => {
          const open = flames.includes(f.id);
          return (
            <button key={f.id} role="radio" aria-checked={s.flame === f.id} disabled={!open} className={cx('fstyle', s.flame === f.id && 'on')}
              onClick={() => dispatch({ type: 'flame', flame: f.id })}>
              <Flame size={26} style={f.id} state={open ? 'lit' : 'out'} />
              <span>{f.label}</span>
              {!open && <span className="lock"><Lock size={10} /> {f.unlockAt} j</span>}
            </button>
          );
        })}
      </div>

      <h3 className="h3 streak-h">Thèmes spéciaux</h3>
      <div className="chips wrap">
        {Object.entries(STREAK_THEMES).map(([name, hex]) => {
          const m = MILESTONES.find((x) => x.theme === name)!;
          const open = s.reached.includes(m.days);
          return (
            <button key={name} type="button" className={cx('chip', theme === name && 'on')} disabled={!open} aria-pressed={theme === name}
              onClick={() => { dispatch({ type: 'profile', profile: { themeColor: name } }); toast(`Thème ${name} appliqué`); }}>
              {open ? <span className="swatch" style={{ background: hex }} /> : <Lock size={12} />}{name}{!open && <span className="muted"> · {m.days} j</span>}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
