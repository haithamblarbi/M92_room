import test from 'node:test';
import assert from 'node:assert/strict';
import { levelFor, discordConfigured } from '../src/discord.js';
import { derToRaw } from '../src/passkey.js';

test('discord level is decided from the allow-lists', () => {
  const cfg = { clientId: '123456789012345678', adminIds: ['1'], playerIds: ['2'], allowAnyAccount: false };
  assert.equal(levelFor('1', cfg), 'admin');
  assert.equal(levelFor('2', cfg), 'site');
  assert.equal(levelFor('3', cfg), null);
  assert.equal(levelFor('3', { ...cfg, allowAnyAccount: true }), 'site');
  assert.equal(levelFor('', { ...cfg, adminIds: [''] }) === 'admin', true);
});

test('discord stays off until a valid client id is set', () => {
  assert.equal(discordConfigured({ clientId: '' }), false);
  assert.equal(discordConfigured({ clientId: 'abc' }), false);
  assert.equal(discordConfigured({ clientId: '123456789012345678' }), true);
});

test('DER signatures convert to 64 byte raw form', () => {
  const r = new Uint8Array(32).fill(7), s = new Uint8Array(32).fill(9);
  const der = new Uint8Array([0x30, 70, 0x02, 32, ...r, 0x02, 32, ...s]);
  const raw = derToRaw(der);
  assert.equal(raw.length, 64);
  assert.deepEqual([...raw.slice(0, 32)], [...r]);
  const rHi = new Uint8Array(32).fill(0x90), derHi = new Uint8Array([0x30, 71, 0x02, 33, 0, ...rHi, 0x02, 32, ...s]);
  assert.deepEqual([...derToRaw(derHi).slice(0, 32)], [...rHi]);
  const short = new Uint8Array([0x30, 8, 0x02, 2, 1, 2, 0x02, 2, 3, 4]);
  const out = derToRaw(short); assert.equal(out[31], 2); assert.equal(out[63], 4);
});
