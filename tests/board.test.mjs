import test from 'node:test';
import assert from 'node:assert/strict';
import { rankBoard, mergeBoards, isBanned, validScore } from '../src/board.js';

test('ترتيب المتصدرين ودمجهم وحظرهم', () => {
  const total = mergeBoards([{ a: 2, b: 1 }, { b: 4, C: 1 }]);
  assert.deepEqual(rankBoard(total), [['b', 5], ['a', 2], ['C', 1]]);
  assert.deepEqual(rankBoard(total, [' B ']), [['a', 2], ['C', 1]]);
  assert.ok(isBanned('c', ['C']) && !isBanned('d', ['C']));
  assert.deepEqual([-3, 2.6, 'x', 9e9].map(validScore), [0, 3, 0, 1000000]);
});
