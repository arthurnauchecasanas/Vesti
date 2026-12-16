/**
 * VESTY accounts: sign up / log in with email + password, and the wardrobe saved per account.
 * Nothing to configure: passwords are hashed with scrypt, sessions are random tokens,
 * everything lives in the KV store (Netlify Blobs on Netlify, files on the Node server).
 *
 * Routes
 *   POST   /api/auth/signup        { email, password }  → { token, user }
 *   POST   /api/auth/login         { email, password }  → { token, user }
 *   POST   /api/auth/logout        (Bearer)
 *   GET    /api/auth/me            (Bearer)             → { user }
 *   GET    /api/account/state      (Bearer)             → { state, updatedAt } (state null if none yet)
 *   PUT    /api/account/state      (Bearer) { state, updatedAt }
 *   GET    /api/account/photos/:h  (Bearer)             → data: URL (text)
 *   PUT    /api/account/photos/:h  (Bearer) data: URL   (h = sha-256 of the text)
 *   DELETE /api/account            (Bearer)             → deletes the account and its data
 */
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Context, Hono } from 'hono';
import { getKV } from './kv';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

interface UserRecord { id: string; email: string; salt: string; hash: string; createdAt: string; failed?: number; lockedUntil?: number }
interface SessionRecord { userId: string; email: string; expiresAt: number }
export interface PublicUser { id: string; email: string }

const SESSION_DAYS = 180;
const MAX_STATE = 4_000_000;
const MAX_PHOTO = 3_000_000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const userKey = (email: string) => `users/${sha256(email)}`;
const sessionKey = (token: string) => `sessions/${sha256(token)}`;
const stateKey = (userId: string) => `state/${userId}`;
const photoKey = (userId: string, h: string) => `photos/${userId}/${h}`;
const normEmail = (e: unknown) => (typeof e === 'string' ? e.trim().toLowerCase() : '');

async function hashPassword(pw: string, salt: Buffer) {
  return (await scrypt(pw, salt, 64)).toString('hex');
}

async function readJSON<T>(key: string): Promise<T | null> {
  const raw = await (await getKV()).get(key);
  if (!raw) return null;
  try { return JSON.parse(raw) as T; } catch { return null; }
}
const writeJSON = async (key: string, v: unknown) => (await getKV()).set(key, JSON.stringify(v));

async function newSession(u: UserRecord) {
  const token = randomBytes(32).toString('base64url');
  await writeJSON(sessionKey(token), { userId: u.id, email: u.email, expiresAt: Date.now() + SESSION_DAYS * 864e5 } satisfies SessionRecord);
  return { token, user: { id: u.id, email: u.email } satisfies PublicUser };
}

const bearer = (c: Context) => c.req.header('authorization')?.match(/^Bearer\s+(\S+)$/)?.[1] ?? null;

async function currentSession(c: Context): Promise<SessionRecord | null> {
  const token = bearer(c);
  if (!token) return null;
  const s = await readJSON<SessionRecord>(sessionKey(token));
  if (!s) return null;
  // Expired, or the account was deleted from another device: the session is dead.
  if (s.expiresAt < Date.now() || (await readJSON<UserRecord>(userKey(s.email)))?.id !== s.userId) {
    await (await getKV()).delete(sessionKey(token));
    return null;
  }
  return s;
}

async function body<T>(c: Context): Promise<Partial<T>> {
  try { return await c.req.json<T>(); } catch { return {}; }
}

/** Every photo reference ("vph:<sha256>") found in a stored state. */
function photoRefs(state: unknown): string[] {
  const out = new Set<string>();
  JSON.stringify(state ?? null).replace(/"vph:([a-f0-9]{64})"/g, (_, h: string) => { out.add(h); return ''; });
  return [...out];
}

export function registerAuth(app: Hono) {
  app.post('/api/auth/signup', async (c) => {
    const b = await body<{ email: string; password: string }>(c);
    const email = normEmail(b.email);
    const password = typeof b.password === 'string' ? b.password : '';
    if (!EMAIL_RE.test(email) || email.length > 200) return c.json({ error: 'invalid_email' }, 400);
    if (password.length < 8 || password.length > 200) return c.json({ error: 'weak_password' }, 400);
    if (await readJSON<UserRecord>(userKey(email))) return c.json({ error: 'email_taken' }, 409);
    const salt = randomBytes(16);
    const u: UserRecord = { id: `u_${randomBytes(12).toString('hex')}`, email, salt: salt.toString('hex'), hash: await hashPassword(password, salt), createdAt: new Date().toISOString() };
    await writeJSON(userKey(email), u);
    return c.json(await newSession(u));
  });

  app.post('/api/auth/login', async (c) => {
    const b = await body<{ email: string; password: string }>(c);
    const email = normEmail(b.email);
    const password = typeof b.password === 'string' ? b.password : '';
    const u = email ? await readJSON<UserRecord>(userKey(email)) : null;
    if (!u) {
      await hashPassword(password, randomBytes(16)); // same timing whether the account exists or not
      return c.json({ error: 'bad_credentials' }, 401);
    }
    if (u.lockedUntil && u.lockedUntil > Date.now()) return c.json({ error: 'locked' }, 429);
    const ok = timingSafeEqual(Buffer.from(await hashPassword(password, Buffer.from(u.salt, 'hex')), 'hex'), Buffer.from(u.hash, 'hex'));
    if (!ok) {
      const failed = (u.failed ?? 0) + 1;
      await writeJSON(userKey(email), { ...u, failed: failed >= 10 ? 0 : failed, lockedUntil: failed >= 10 ? Date.now() + 15 * 60e3 : u.lockedUntil });
      return c.json({ error: 'bad_credentials' }, 401);
    }
    if (u.failed || u.lockedUntil) await writeJSON(userKey(email), { ...u, failed: 0, lockedUntil: undefined });
    return c.json(await newSession(u));
  });

  app.post('/api/auth/logout', async (c) => {
    const token = bearer(c);
    if (token) await (await getKV()).delete(sessionKey(token));
    return c.json({ ok: true });
  });

  app.get('/api/auth/me', async (c) => {
    const s = await currentSession(c);
    return s ? c.json({ user: { id: s.userId, email: s.email } }) : c.json({ error: 'unauthorized' }, 401);
  });

  app.get('/api/account/state', async (c) => {
    const s = await currentSession(c);
    if (!s) return c.json({ error: 'unauthorized' }, 401);
    const saved = await readJSON<{ state: unknown; updatedAt: string }>(stateKey(s.userId));
    return c.json(saved ?? { state: null, updatedAt: null });
  });

  app.put('/api/account/state', async (c) => {
    const s = await currentSession(c);
    if (!s) return c.json({ error: 'unauthorized' }, 401);
    const raw = await c.req.text();
    if (raw.length > MAX_STATE) return c.json({ error: 'too_large' }, 413);
    let b: { state?: { version?: number }; updatedAt?: string };
    try { b = JSON.parse(raw); } catch { return c.json({ error: 'invalid_json' }, 400); }
    if (b.state?.version !== 1) return c.json({ error: 'invalid_state' }, 400);
    await writeJSON(stateKey(s.userId), { state: b.state, updatedAt: b.updatedAt ?? new Date().toISOString() });
    return c.json({ ok: true });
  });

  app.get('/api/account/photos/:h', async (c) => {
    const s = await currentSession(c);
    if (!s) return c.json({ error: 'unauthorized' }, 401);
    const h = c.req.param('h');
    if (!/^[a-f0-9]{64}$/.test(h)) return c.json({ error: 'invalid_hash' }, 400);
    const data = await (await getKV()).get(photoKey(s.userId, h));
    return data ? c.text(data) : c.json({ error: 'not_found' }, 404);
  });

  app.put('/api/account/photos/:h', async (c) => {
    const s = await currentSession(c);
    if (!s) return c.json({ error: 'unauthorized' }, 401);
    const h = c.req.param('h');
    const data = await c.req.text();
    if (data.length > MAX_PHOTO) return c.json({ error: 'too_large' }, 413);
    if (!/^data:image\/[a-z+]+;base64,/.test(data) || sha256(data) !== h) return c.json({ error: 'invalid_photo' }, 400);
    await (await getKV()).set(photoKey(s.userId, h), data);
    return c.json({ ok: true });
  });

  app.delete('/api/account', async (c) => {
    const s = await currentSession(c);
    if (!s) return c.json({ error: 'unauthorized' }, 401);
    const kv = await getKV();
    const saved = await readJSON<{ state: unknown }>(stateKey(s.userId));
    await Promise.all(photoRefs(saved?.state).map((h) => kv.delete(photoKey(s.userId, h))));
    await kv.delete(stateKey(s.userId));
    await kv.delete(userKey(s.email));
    await kv.delete(sessionKey(bearer(c)!));
    return c.json({ ok: true });
  });
}
