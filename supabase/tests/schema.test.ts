/** Runs the real migrations on an in-memory Postgres (PGlite) with minimal stand-ins for Supabase's auth and storage schemas. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const dir = new URL('../migrations/', import.meta.url);

async function setup() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(n text) returns text[] language sql as $$ select (string_to_array(n, '/'))[1:cardinality(string_to_array(n, '/')) - 1] $$;
    grant usage on schema public, auth, storage to anon, authenticated, service_role;
    grant select, insert, update, delete on storage.objects to anon, authenticated;
    -- Worst case: a project that still grants everything on new public objects by default.
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    insert into auth.users values ('${A}'), ('${B}');
  `);
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(f, dir), 'utf8'));
  const as = async <T>(role: string, uid: string, sql: string, params: unknown[] = []): Promise<T[]> => db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}; set local request.uid = '${uid}';`);
    return (await tx.query<T>(sql, params)).rows;
  });
  return { db, as };
}

const at = '2026-12-16T10:00:00.123Z';
const state = {
  version: 1, onboarded: true, generatedCount: 4, engine: 'auto', todayOutfitId: 'o1', todayDate: '2026-12-16',
  profile: { name: 'Zoé', styles: ['chic'], dislikedStyles: [], favoriteColors: ['Camel', 'Noir'], fit: 'oversize', formality: 2, accessories: 'minimal', colorBoldness: 'neutre', layering: true, themeColor: null },
  wardrobe: [
    { id: 'z', name: 'Pull', category: 'top', subtype: 'knit', color: 'Camel', colorHex: '#c19a6b', material: 'Laine', styles: ['chic', 'casual'], warmth: 3, formality: 3, photo: 'vph:' + 'a'.repeat(64), photoV: 2, photoClean: true, wearCount: 2, lastWornAt: at, favorite: true, createdAt: at },
    { id: 'b', name: 'Jean', category: 'bottom', subtype: 'jeans', color: 'Bleu', colorHex: '#123456', styles: [], warmth: 2, formality: 2, wearCount: 0, dirty: true, createdAt: at },
  ],
  outfits: [{ id: 'o1', items: { top: 'z', bottom: 'b', shoes: 's', accessories: ['m', 'k'] }, title: 'T', explanation: 'E', source: 'local', createdAt: at, saved: false, feedback: 'like', wornAt: at, weather: { tempC: 7.5, condition: 'pluie' } }],
  taste: { item: { z: 1.4 }, pair: {}, style: { chic: -0.6 }, color: {} },
  weather: { tempC: 14, condition: 'soleil', city: 'Paris', source: 'demo' },
  streak: { current: 3, best: 5, lastDay: '2026-12-16', lastAt: at, freezes: 1, frozenDays: [], days: ['2026-12-15', '2026-12-16'], reached: [3], flame: 'classique', notice: { id: 'n', day: '2026-12-16', event: { kind: 'up', count: 3 } } },
};
const SAVE = 'select public.save_account($1::jsonb, $2::timestamptz)';
const LOAD = 'select public.load_account() as r';
type Loaded = { r: { state: unknown; updatedAt: string | null } };

test('the state comes back identical, and a later save replaces it', async () => {
  const { as } = await setup();
  assert.deepEqual((await as<Loaded>('authenticated', A, LOAD))[0].r, { state: null, updatedAt: null });
  await as('authenticated', A, SAVE, [JSON.stringify(state), at]);
  assert.deepEqual((await as<Loaded>('authenticated', A, LOAD))[0].r, { state, updatedAt: at });
  const { themeColor: _, ...noTheme } = state.profile;
  const next = { ...state, profile: noTheme, wardrobe: state.wardrobe.slice(1), outfits: [] };
  await as('authenticated', A, SAVE, [JSON.stringify(next), at]);
  assert.deepEqual((await as<Loaded>('authenticated', A, LOAD))[0].r.state, next);
  assert.equal((await as('authenticated', A, 'select * from public.wears')).length, 1, 'wear history survives the outfit');
  await as('authenticated', A, SAVE, [JSON.stringify({ ...next, onboarded: false, wardrobe: [] }), at]);
  assert.equal((await as('authenticated', A, 'select * from public.wears')).length, 0, 'a reset clears the history');
});

test('a user never sees or writes the rows of another user, and visitors get nothing', async () => {
  const { db, as } = await setup();
  await as('authenticated', A, SAVE, [JSON.stringify(state), at]);
  await db.query('insert into public.ai_usage (user_id, day, kind) values ($1, current_date, $2)', [A, 'outfits']);
  for (const t of ['profiles', 'garments', 'outfits', 'wears', 'streaks', 'ai_usage']) {
    assert.ok((await as('authenticated', A, `select * from public.${t}`)).length > 0, t);
    assert.equal((await as('authenticated', B, `select * from public.${t}`)).length, 0, t);
    await assert.rejects(as('anon', '', `select * from public.${t}`), /permission denied/);
  }
  assert.equal((await as<Loaded>('authenticated', B, LOAD))[0].r.state, null);
  assert.equal((await as('authenticated', B, "update public.garments set name = 'x' returning id")).length, 0);
  assert.equal((await as('authenticated', B, 'delete from public.outfits returning id')).length, 0);
  await assert.rejects(as('authenticated', B, 'insert into public.profiles (user_id) values ($1)', [A]), /row-level security/);
  await assert.rejects(as('anon', '', LOAD), /permission denied/);
  await assert.rejects(as('anon', '', SAVE, ['{}', at]), /permission denied/);
  const rls = await db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
  assert.equal(rls.rows.length, 0);
});

test('photos stay in the folder of their owner', async () => {
  const { as } = await setup();
  const put = "insert into storage.objects values ('photos', $1)";
  await as('authenticated', A, put, [`${A}/abc`]);
  await assert.rejects(as('authenticated', B, put, [`${A}/def`]), /row-level security/);
  await assert.rejects(as('authenticated', B, put, ['loose']), /row-level security/);
  await assert.rejects(as('anon', '', put, [`${A}/def`]), /row-level security/);
  assert.equal((await as('authenticated', B, 'select * from storage.objects')).length, 0);
  assert.equal((await as('authenticated', B, 'delete from storage.objects returning name')).length, 0);
  assert.equal((await as('authenticated', A, 'select * from storage.objects')).length, 1);
});

test('the AI quota is enforced and cannot be touched by users', async () => {
  const { as } = await setup();
  const use = async (u: string, perMin: number, perDay: number, global: number) =>
    (await as<{ ok: boolean }>('service_role', '', 'select public.consume_ai_quota($1, $2, $3, $4, $5) as ok', [u, 'outfits', perMin, perDay, global]))[0].ok;
  assert.deepEqual([await use(A, 9, 2, 99), await use(A, 9, 2, 99), await use(A, 9, 2, 99)], [true, true, false]);
  assert.equal(await use(B, 9, 2, 2), false, 'global cap');
  assert.equal(await use(B, 1, 9, 99), true);
  await assert.rejects(as('authenticated', A, 'update public.ai_usage set calls = 0'), /permission denied/);
  await assert.rejects(as('authenticated', A, 'delete from public.ai_usage'), /permission denied/);
  await assert.rejects(as('authenticated', A, "select public.consume_ai_quota($1, 'outfits', 9, 9, 9)", [A]), /permission denied/);
});

test('deleting the user deletes everything', async () => {
  const { db, as } = await setup();
  await as('authenticated', A, SAVE, [JSON.stringify(state), at]);
  await db.query('delete from auth.users where id = $1', [A]);
  for (const t of ['profiles', 'garments', 'outfits', 'wears', 'streaks']) assert.equal((await db.query(`select * from public.${t}`)).rows.length, 0, t);
});
