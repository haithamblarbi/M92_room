import test from 'node:test';
import assert from 'node:assert/strict';
import { createWin, isWinningResult } from '../src/leaderboard.js';

test('leaderboard only accepts an explicit structured win', () => {
  assert.equal(isWinningResult(createWin('تم فك القنبلة', 'Player A')), true);
  assert.equal(isWinningResult('🏆 Player A فاز'), false);
  assert.equal(isWinningResult({ message: 'تم فك القنبلة', won: false }), false);
  assert.equal(isWinningResult({ message: 'فائز', won: false, winner: 'Player B' }), false);
  assert.equal(isWinningResult(null), false);
});
