/**
 * Weather providers. Open-Meteo needs no API key; it is used when the app runs
 * on its own domain with location permission. Inside sandboxed previews
 * (no geolocation, no network) the demo weather is kept and labelled as such.
 */
import type { Weather, WeatherCondition } from '../../domain/types';

function codeToCondition(code: number, temp: number): WeatherCondition {
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'neige';
  if ((code >= 51 && code <= 82) || code >= 95) return 'pluie'; // 95-99 : orages
  if (code <= 1) return temp < 5 ? 'froid' : 'soleil';
  return temp < 5 ? 'froid' : 'nuageux';
}

export async function fetchLiveWeather(): Promise<Weather | null> {
  if (!('geolocation' in navigator)) return null;
  try {
    const pos = await new Promise<GeolocationPosition>((res, rej) =>
      navigator.geolocation.getCurrentPosition(res, rej, { timeout: 6000, maximumAge: 3600000 }));
    const { latitude, longitude } = pos.coords;
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code`);
    if (!r.ok) return null;
    const j = await r.json();
    const t = Math.round(j.current.temperature_2m);
    return { tempC: t, condition: codeToCondition(j.current.weather_code, t), city: 'Ma position', source: 'live' };
  } catch {
    return null;
  }
}

export const WEATHER_PRESETS: Weather[] = [
  { tempC: 24, condition: 'soleil', city: 'Paris', source: 'demo' },
  { tempC: 15, condition: 'nuageux', city: 'Paris', source: 'demo' },
  { tempC: 8, condition: 'nuageux', city: 'Paris', source: 'demo' },
  { tempC: 10, condition: 'pluie', city: 'Paris', source: 'demo' },
  { tempC: 1, condition: 'froid', city: 'Paris', source: 'demo' },
];
