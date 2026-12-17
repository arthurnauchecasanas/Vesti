/**
 * Friend codes: 8 characters without look-alikes (no 0/O, 1/I/L), shown as "K7QM-2PXD".
 * The QR code holds an invitation link (https://<site>/#ami=K7QM2PXD), so a phone camera
 * that is not VESTY still opens the app on the right screen.
 */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 8;
const CODE_RE = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);
export const INVITE_HASH = 'ami';

/** Uppercase and drop spaces and dashes. */
export const normalizeCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);

export const isValidCode = (code: string) => CODE_RE.test(code);

export const formatCode = (code: string) => (code.length === CODE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4)}` : code);

export function randomCode(): string {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

/** Invitation link carried by the QR code. Falls back to the public site when the app runs inside a preview. */
export function inviteLink(code: string): string {
  const origin = /^https?:$/.test(location.protocol) && !/claude\.ai|claudeusercontent|localhost/.test(location.host) ? location.origin : 'https://vesty-ddfp.netlify.app';
  return `${origin}/#${INVITE_HASH}=${code}`;
}

/** Reads a friend code from what a QR code or the clipboard contains: an invitation link or a bare code. */
export function codeFromText(text: string): string | null {
  const t = text.trim();
  const m = t.match(new RegExp(`[#?&]${INVITE_HASH}=([A-Za-z0-9-]+)`));
  const code = normalizeCode(m ? m[1] : t);
  return isValidCode(code) ? code : null;
}

/** Code found in the page address (#ami=CODE), if the app was opened from an invitation. */
export function codeFromLocation(): string | null {
  return location.hash.startsWith(`#${INVITE_HASH}=`) ? codeFromText(location.hash) : null;
}
