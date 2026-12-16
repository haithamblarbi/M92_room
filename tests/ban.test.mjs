import test from 'node:test';
import assert from 'node:assert/strict';
import { isBanned, addBan, removeBan, recordFail, MAX_FAILS, AUTO_BAN_MS } from '../functions/_lib/ban.js';

// قاعدة D1 وهمية بسيطة تدعم الاستعلامات المستخدمة فقط
function fakeDb() {
  const bans = new Map(), fails = new Map();
  return { prepare(sql) { let a = []; const q = {
    bind(...x) { a = x; return q; },
    async first() { if (sql.includes('FROM bans')) { const r = bans.get(a[0]); return r ? { expires_at: r.expires_at } : null; } if (sql.includes('FROM fails')) return fails.get(a[0]) || null; },
    async run() {
      if (sql.startsWith('INSERT OR REPLACE INTO bans')) bans.set(a[0], { reason: a[1], created_at: a[2], expires_at: a[3] });
      else if (sql.startsWith('DELETE FROM bans')) bans.delete(a[0]);
      else if (sql.startsWith('INSERT OR REPLACE INTO fails')) fails.set(a[0], { count: a[1], first_at: a[2] });
      else if (sql.startsWith('DELETE FROM fails')) fails.delete(a[0]);
    } }; return q; } };
}

test('manual ban, expiry and removal', async () => {
  const db = fakeDb(), t = 1000;
  await addBan(db, '1.2.3.4', 'x', 5000, t);
  assert.equal(await isBanned(db, '1.2.3.4', t + 10), true);
  assert.equal(await isBanned(db, '1.2.3.4', t + 6000), false);
  await addBan(db, '5.6.7.8', 'perm', null, t);
  assert.equal(await isBanned(db, '5.6.7.8', t + 1e12), true);
  await removeBan(db, '5.6.7.8');
  assert.equal(await isBanned(db, '5.6.7.8', t), false);
  await assert.rejects(() => addBan(db, "1.1.1.1'; DROP", 'x'));
});

test('auto ban after MAX_FAILS wrong passwords', async () => {
  const db = fakeDb(); let r;
  for (let i = 0; i < MAX_FAILS - 1; i++) { r = await recordFail(db, '9.9.9.9', 1000 + i); assert.equal(r.banned, false); }
  r = await recordFail(db, '9.9.9.9', 2000);
  assert.equal(r.banned, true);
  assert.equal(await isBanned(db, '9.9.9.9', 3000), true);
  assert.equal(await isBanned(db, '9.9.9.9', 2000 + AUTO_BAN_MS + 1), false);
});
