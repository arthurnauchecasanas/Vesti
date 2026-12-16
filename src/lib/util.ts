export const uid = (p = 'id') => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
/** Local calendar day (YYYY-MM-DD): the look of the day changes at local midnight, not UTC midnight. */
export const todayKey = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** True if an ISO timestamp falls on today's local date. */
export const isToday = (iso?: string) => !!iso && todayKey(new Date(iso)) === todayKey();
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function frenchDate(d = new Date()) {
  const s = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? 'Bonne nuit' : h < 18 ? 'Bonjour' : 'Bonsoir';
}
