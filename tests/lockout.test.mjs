import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyLock, recordFail, remainingMs, MAX_FAILS, BASE_MS } from '../src/lockout.js';
import { startSession, recordWin, recordGame, endSession, countsPoints } from '../src/autoplay-state.js';

test('lockout escalates after repeated failures and caps at 24h', () => {
  let s = emptyLock(); const t = 1_000_000;
  for (let i = 0; i < MAX_FAILS - 1; i++) { s = recordFail(s, t); assert.equal(remainingMs(s, t), 0); }
  s = recordFail(s, t); assert.equal(remainingMs(s, t), BASE_MS);
  for (let i = 0; i < MAX_FAILS; i++) s = recordFail(s, t);
  assert.equal(remainingMs(s, t), BASE_MS * 2);
  for (let k = 0; k < 20; k++) for (let i = 0; i < MAX_FAILS; i++) s = recordFail(s, t);
  assert.equal(remainingMs(s, t), 24 * 3600 * 1000);
  assert.equal(remainingMs(s, t + 25 * 3600 * 1000), 0);
});

test('autoplay session collects wins and respects the points choice', () => {
  assert.equal(countsPoints(), true);
  startSession({ points: false });
  recordGame('feud'); recordWin('Sara'); recordWin('Sara'); recordWin('Ali');
  assert.equal(countsPoints(), false);
  const r = endSession();
  assert.deepEqual(r.top[0], ['Sara', 2]); assert.equal(r.games, 1); assert.equal(r.points, false);
  assert.equal(countsPoints(), true); assert.equal(endSession(), null);
});
