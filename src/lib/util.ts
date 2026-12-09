export const uid = (p = 'id') => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
export const todayKey = () => new Date().toISOString().slice(0, 10);
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function frenchDate(d = new Date()) {
  const s = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? 'Bonne nuit' : h < 18 ? 'Bonjour' : 'Bonsoir';
}
