/**
 * Usernames, like a Snapchat id: 3 to 20 characters, lowercase letters, digits, dot and underscore,
 * starting with a letter ("jo.nauche", "lea_martin"). Shown with an @ in front.
 */
export const USERNAME_RE = /^[a-z][a-z0-9._]{2,19}$/;

/** Lowercase, accents removed, spaces become dots, other characters dropped. */
export function normalizeUsername(raw: string): string {
  return raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
    .replace(/^@/, '').replace(/[\s-]+/g, '.').replace(/[^a-z0-9._]/g, '').slice(0, 20);
}

export const isValidUsername = (u: string) => USERNAME_RE.test(u) && !/[._]{2}/.test(u) && !/[._]$/.test(u);

export const usernameProblem = (u: string): string | null =>
  !u ? null
    : u.length < 3 ? 'Au moins 3 caractères.'
    : !/^[a-z]/.test(u) ? 'Commence par une lettre.'
    : /[._]{2}/.test(u) || /[._]$/.test(u) ? 'Pas deux points ou tirets bas à la suite, ni à la fin.'
    : !isValidUsername(u) ? 'Lettres, chiffres, point et tiret bas seulement.'
    : null;

/** A first suggestion built from the first name ("Jo" → "jo.vesty27"). */
export function suggestUsername(name: string): string {
  const base = normalizeUsername(name).replace(/[._]+$/, '') || 'vesty';
  const n = Math.floor(10 + Math.random() * 90);
  const u = `${/^[a-z]/.test(base) ? base : `v${base}`}.${n}`.slice(0, 20);
  return isValidUsername(u) ? u : `vesty.${n}`;
}

export const searchKey = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^@/, '').trim();
