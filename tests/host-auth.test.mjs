import test from 'node:test';
import assert from 'node:assert/strict';
import { isHost } from '../src/text.js';

test('trusted roles authorize regardless of display name', () => {
  assert.equal(isHost({ name: 'Majah92', isOwner: true }), true);
  assert.equal(isHost({ name: 'RandomName', isMod: true }), true);
});

test('display names and development flags never authorize', () => {
  assert.equal(isHost({ name: 'Majah92' }), false);
  assert.equal(isHost({ name: 'Majah92', development: true }), false);
  assert.equal(isHost('Majah92'), false);
});
