import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeFromText, formatCode, isValidCode, normalizeCode, randomCode } from './code';

test('random codes are valid and formatted as XXXX-XXXX', () => {
  for (let i = 0; i < 200; i++) assert.ok(isValidCode(randomCode()));
  assert.equal(formatCode('ECYUEGU4'), 'ECYU-EGU4');
});

test('typed codes are normalized', () => {
  assert.equal(normalizeCode(' ecyu-egu4 '), 'ECYUEGU4');
  assert.ok(!isValidCode('ECYUEGU0')); // 0 is not in the alphabet
  assert.ok(!isValidCode('ECYU'));
});

test('a QR code gives a code, from an invitation link or a bare code', () => {
  assert.equal(codeFromText('https://vesty-ddfp.netlify.app/#ami=ECYUEGU4'), 'ECYUEGU4');
  assert.equal(codeFromText('https://exemple.fr/?ami=ecyu-egu4'), 'ECYUEGU4');
  assert.equal(codeFromText('ECYU-EGU4'), 'ECYUEGU4');
  assert.equal(codeFromText('https://exemple.fr/'), null);
  assert.equal(codeFromText('hello'), null);
});
