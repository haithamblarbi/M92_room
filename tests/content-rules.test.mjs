import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDecodeWord, checkWordRound } from '../src/content-rules.js';
import { DECODE_WORDS, WB_ROUNDS } from '../src/content.js';

test('كلمات فك الشيفرة', () => {
  for (const w of DECODE_WORDS) assert.ok(!checkDecodeWord(w).error, w);
  for (const w of ['اب', 'ببب', '<b>', '']) assert.ok(checkDecodeWord(w).error, w);
});
test('جولات معركة الكلمات', () => {
  assert.deepEqual(checkWordRound('م د ر س ة', 'مدرسة، درس رسم').round.words, ['مدرسة', 'درس', 'رسم']);
  assert.match(checkWordRound('درس', 'درس قلم').error, /قلم/);
  assert.ok(checkWordRound('در', 'درر').error);
  assert.ok(checkWordRound('درس', '').error);
});
