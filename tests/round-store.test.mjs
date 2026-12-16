import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode } from '../src/round-store.js';

test('حالة الجولة تُحفظ بما فيها Map و Set وتُهمل الدوال', () => {
  const state = { phase: 'ask', votes: new Map([['أ', 1]]), tried: new Set(['ب']), nested: { s: new Set([1]) }, deal: () => 1 };
  const back = decode(encode(state));
  assert.deepEqual(back, { phase: 'ask', votes: new Map([['أ', 1]]), tried: new Set(['ب']), nested: { s: new Set([1]) } });
});
