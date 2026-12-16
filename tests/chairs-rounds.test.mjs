import test from 'node:test';
import assert from 'node:assert/strict';
import { survivors, playerCap, MAX_ROUNDS, HARD_CAP } from '../src/stages/chairs-rounds.js';

test('chairs: every game ends with one winner within MAX_ROUNDS', () => {
  const draws = [() => 0, () => 0.999999, Math.random];
  for (const players of [3, 4, 8, 30, 101, 1000, HARD_CAP]) for (const random of draws) for (let run = 0; run < 50; run++) {
    let count = players, round = 0;
    while (count > 1) { round += 1; const next = survivors(count, round, random); assert.ok(next >= 1 && next < count); count = next; }
    assert.ok(round <= MAX_ROUNDS, `${players} players took ${round} rounds`);
  }
});

test('chairs: registration is open unless a cap is chosen', () => {
  assert.equal(playerCap(undefined), HARD_CAP);
  assert.equal(playerCap('0'), HARD_CAP);
  assert.equal(playerCap('30'), 30);
});
