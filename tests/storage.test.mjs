import test from 'node:test';
import assert from 'node:assert/strict';
import { readValidatedStorage } from '../src/storage.js';

test('stored maps reject invalid colors, design enums, and non-image cover data', () => {
  const values = new Map([
    ['themes', JSON.stringify({ good: '#12aB34', bad: 'red', malformed: 7 })],
    ['designs', JSON.stringify({ good: 'cyber', bad: 'random-theme' })],
    ['covers', JSON.stringify({ good: 'data:image/webp;base64,AAAA', bad: 'data:image/svg+xml;base64,AAAA', malformed: 5 })]
  ]);
  globalThis.localStorage = { getItem: key => values.get(key) ?? null };
  assert.deepEqual(readValidatedStorage('themes', {}, 'theme-map'), { good: '#12aB34' });
  assert.deepEqual(readValidatedStorage('designs', {}, 'design-map'), { good: 'cyber' });
  assert.deepEqual(readValidatedStorage('covers', {}, 'cover-map'), { good: 'data:image/webp;base64,AAAA' });
  assert.deepEqual(readValidatedStorage('missing', {}, 'theme-map'), {});
});
