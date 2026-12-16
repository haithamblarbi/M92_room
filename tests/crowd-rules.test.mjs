import test from 'node:test';
import assert from 'node:assert/strict';
import { readChoice, judgeTruth, judgeMinority, settleRound, fastest, isPush, standings } from '../src/stages/crowd-rules.js';

test('قراءة الاختيار', () => {
  const words = [['صح'], ['خطأ']];
  assert.deepEqual(['1', '٢', '!1', 'صح', 'خطأ', '3', '12', 'مرحبا'].map(t => readChoice(t, words)), [1, 2, 1, 1, 2, null, null, null]);
});
test('الحكم وحسم الجولة', () => {
  assert.equal(judgeTruth([3, 5], { a: true }), 1);
  assert.equal(judgeTruth([0, 5], { a: true }), null);
  assert.equal(judgeMinority([2, 7]), 1);
  for (const counts of [[4, 4], [0, 9], [9, 0]]) assert.equal(judgeMinority(counts), null);
  const votes = new Map([['a', 1], ['b', 2]]);
  assert.deepEqual(settleRound(null, votes, 1), { alive: ['a'], out: ['b'], voided: false });
  assert.deepEqual(settleRound(['a', 'b', 'c'], votes, 2), { alive: ['b'], out: ['a', 'c'], voided: false });
  assert.deepEqual(settleRound(['a', 'c'], votes, null), { alive: ['a', 'c'], out: [], voided: true });
  assert.equal(fastest(['a', 'b'], new Map([['a', 900], ['b', 300]])), 'b');
  assert.equal(fastest([], new Map()), null);
});
test('السباق', () => {
  for (const t of ['1', '١', '!go', 'جري']) assert.ok(isPush(t), t);
  for (const t of ['2', '11', 'gogo']) assert.ok(!isPush(t), t);
  const order = standings(new Map([['a', { name: 'a', steps: 2, at: 5 }], ['b', { name: 'b', steps: 2, at: 3 }], ['c', { name: 'c', steps: 4, at: 9 }]]));
  assert.deepEqual(order.map(r => r.name), ['c', 'b', 'a']);
});
