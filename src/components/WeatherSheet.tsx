import { Cloud, CloudRain, Snowflake, Sun, ThermometerSnowflake, LocateFixed } from 'lucide-react';
import type { WeatherCondition } from '../domain/types';
import { WEATHER_LABEL } from '../domain/catalog';
import { WEATHER_PRESETS, fetchLiveWeather } from '../services/weather/weather';
import { useVesti } from '../store/store';
import { Sheet } from './ui';
import { useState } from 'react';
import { cx } from '../lib/util';

export const WeatherIcon = ({ c, size = 16 }: { c: WeatherCondition; size?: number }) => {
  const I = c === 'soleil' ? Sun : c === 'pluie' ? CloudRain : c === 'neige' ? Snowflake : c === 'froid' ? ThermometerSnowflake : Cloud;
  return <I size={size} strokeWidth={1.8} />;
};

export function WeatherSheet({ onClose }: { onClose: () => void }) {
  const { state, dispatch, toast } = useVesti();
  const [busy, setBusy] = useState(false);
  const live = async () => {
    setBusy(true);
    const w = await fetchLiveWeather();
    setBusy(false);
    if (w) { dispatch({ type: 'weather', weather: w }); onClose(); }
    else toast('Localisation indisponible ici : choisis une météo ci-dessous.', 'error');
  };
  return (
    <Sheet title="Météo du jour" onClose={onClose}>
      <p className="muted small" style={{ marginTop: 0 }}>VESTY adapte les tenues à la température. Utilise ta position pour la météo réelle, ou choisis une météo simulée pour voir les propositions changer.</p>
      <button className="choice" onClick={live} disabled={busy} style={{ marginBottom: 12 }}>
        <span className="ic"><LocateFixed size={20} /></span>
        <span><b>{busy ? 'Localisation…' : 'Utiliser ma position'}</b><span>Météo réelle via Open-Meteo</span></span>
      </button>
      <div className="pieces">
        {WEATHER_PRESETS.map((w) => {
          const on = state.weather.source === 'demo' && w.tempC === state.weather.tempC && w.condition === state.weather.condition;
          return (
            <button key={w.tempC + w.condition} className={cx('alt')} style={on ? { background: 'var(--cream)' } : undefined}
              onClick={() => { dispatch({ type: 'weather', weather: w }); onClose(); }}>
              <span className="th"><WeatherIcon c={w.condition} size={22} /></span>
              <span><b>{w.tempC}°C · {WEATHER_LABEL[w.condition]}</b><br /><span className="muted small">{w.city} (simulation)</span></span>
              {on && <span className="match">Actuelle</span>}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
