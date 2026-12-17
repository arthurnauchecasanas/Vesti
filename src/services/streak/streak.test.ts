/** Run with `npm test` (node:test through tsx). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, checkIn, dayDiff, emptyStreak, encouragement, patchState, MAX_FREEZES, nextMilestone, normalizeStreak, reconcile, unlockedPatches, unlockedThemes, type Streak } from './streak';

const at = (day: string, hour = 12) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`);
/** Checks in on each given day at noon local time. */
function run(days: string[], s: Streak = emptyStreak()) {
  for (const d of days) s = checkIn(s, d, at(d));
  return s;
}
const range = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));

test('day maths ignore DST and month ends', () => {
  assert.equal(dayDiff('2026-03-28', '2026-03-30'), 2); // European DST switch on the 29th
  assert.equal(dayDiff('2026-10-24', '2026-10-26'), 2);
  assert.equal(dayDiff('2026-12-31', '2027-01-01'), 1);
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('consecutive days grow the series, the same day counts once', () => {
  let s = run(['2026-12-01', '2026-12-02', '2026-12-03']);
  assert.equal(s.current, 3);
  const again = checkIn(s, '2026-12-03', at('2026-12-03', 20));
  assert.equal(again, s);
  s = checkIn(s, '2026-12-04', at('2026-12-04'));
  assert.equal(s.current, 4);
  assert.equal(s.best, 4);
});

test('a missed day without freeze resets to zero, the record stays', () => {
  let s = run(['2026-12-01', '2026-12-02', '2026-12-03']);
  s = reconcile(s, '2026-12-05', at('2026-12-05'));
  assert.equal(s.current, 0);
  assert.equal(s.best, 3);
  assert.deepEqual(s.notice?.event, { kind: 'lost', was: 3 });
  assert.equal(patchState(s, '2026-12-05'), 'out');
  s = checkIn(s, '2026-12-05', at('2026-12-05'));
  assert.equal(s.current, 1);
  assert.equal(s.best, 3);
});

test('one freeze is earned per 7 days, up to the maximum', () => {
  let s = run(range('2026-01-01', 7));
  assert.equal(s.freezes, 1);
  assert.equal(s.notice?.event.kind, 'milestone'); // day 7 is also a milestone
  s = run(range('2026-01-08', 7), s);
  assert.equal(s.freezes, 2);
  s = run(range('2026-01-15', 7), s);
  assert.equal(s.freezes, MAX_FREEZES);
  assert.equal(s.current, 21);
});

test('a freeze saves one missed day automatically', () => {
  let s = run(range('2026-01-01', 7)); // 1 freeze
  s = checkIn(s, '2026-01-09', at('2026-01-09')); // the 8th was missed
  assert.equal(s.current, 8);
  assert.equal(s.freezes, 0);
  assert.deepEqual(s.frozenDays, ['2026-01-08']);
  assert.deepEqual(s.notice?.event, { kind: 'saved', used: 1 }); // the "saved" message wins over a plain +1
});

test('two missed days with a single freeze: the series is lost and the freeze kept', () => {
  let s = run(range('2026-01-01', 7));
  s = reconcile(s, '2026-01-10', at('2026-01-10'));
  assert.equal(s.current, 0);
  assert.equal(s.freezes, 1);
});

test('two missed days with two freezes: both are used', () => {
  let s = run(range('2026-01-01', 14));
  s = reconcile(s, '2026-01-17', at('2026-01-17'));
  assert.equal(s.current, 14);
  assert.equal(s.freezes, 0);
  assert.equal(patchState(s, '2026-01-17'), 'waiting');
  s = checkIn(s, '2026-01-17', at('2026-01-17'));
  assert.equal(s.current, 15);
});

test('reconcile is idempotent (app opened twice the same day)', () => {
  let s = run(range('2026-01-01', 7));
  s = reconcile(s, '2026-01-09', at('2026-01-09'));
  const twice = reconcile(s, '2026-01-09', at('2026-01-09', 18));
  assert.equal(twice, s);
});

test('clock set back: nothing changes, nothing is lost', () => {
  const s = run(['2026-12-10', '2026-12-11']);
  assert.equal(reconcile(s, '2026-12-01', at('2026-12-01')), s);
  assert.equal(checkIn(s, '2026-12-01', at('2026-12-01')), s);
  // Back to the right date the next day: still consecutive.
  assert.equal(checkIn(s, '2026-12-12', at('2026-12-12')).current, 3);
});

test('time-zone jump that skips a date is not a missed day', () => {
  // Checked in at 23:00 in Paris (22:00 UTC) on the 10th, lands in Tokyo where it is already the 12th
  // after a 20-hour trip: less than 24 hours went by.
  const lastAt = new Date('2026-12-10T22:00:00Z');
  const s: Streak = { ...emptyStreak(), current: 5, best: 5, lastDay: '2026-12-10', lastAt: lastAt.toISOString() };
  const now = new Date('2026-12-11T18:00:00Z');
  assert.equal(reconcile(s, '2026-12-12', now), s);
  assert.equal(checkIn(s, '2026-12-12', now).current, 6);
  // A real missed day (more than 24 hours) still counts as missed.
  assert.equal(reconcile(s, '2026-12-12', new Date('2026-12-12T09:00:00Z')).current, 0);
});

test('milestones unlock patches and themes for good', () => {
  let s = run(range('2026-01-01', 30));
  assert.deepEqual(s.reached, [3, 7, 14, 30]);
  assert.deepEqual(unlockedPatches(s), ['chaussette', 'bouton', 'cactus', 'carte', 'fantome']);
  assert.deepEqual(unlockedThemes(s), ['Mandarine']);
  s = reconcile(s, '2026-02-05', at('2026-02-05'));
  assert.equal(s.current, 0);
  assert.deepEqual(unlockedPatches(s), ['chaussette', 'bouton', 'cactus', 'carte', 'fantome']);
  // Reaching 3 again does not repeat the milestone.
  s = run(range('2026-02-05', 3), s);
  assert.equal(s.notice?.event.kind, 'up');
  assert.deepEqual(s.reached, [3, 7, 14, 30]);
});

test('next milestone and progress', () => {
  const s = run(range('2026-01-01', 10));
  const n = nextMilestone(s)!;
  assert.equal(n.m.days, 14);
  assert.ok(Math.abs(n.progress - 3 / 7) < 1e-9);
  assert.match(encouragement(s, '2026-01-10'), /4 jours/);
});

test('old saved data (no streak, or broken values) migrates safely', () => {
  assert.deepEqual(normalizeStreak(undefined), emptyStreak());
  const s = normalizeStreak({ current: 4, best: 2, freezes: 9, lastDay: 'hier', days: ['2026-01-01', 3 as unknown as string], flame: 'licorne' } as never);
  assert.equal(s.best, 4);
  assert.equal(s.freezes, MAX_FREEZES);
  assert.equal(s.lastDay, undefined);
  assert.deepEqual(s.days, ['2026-01-01']);
  assert.equal(s.patch, 'chaussette');
  // A flame look saved before the patches becomes the matching patch.
  assert.equal(normalizeStreak({ flame: 'couronne' } as never).patch, 'pirate');
});
