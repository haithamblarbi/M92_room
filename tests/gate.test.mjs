import test from 'node:test';
import assert from 'node:assert/strict';
import { pbkdf2, makeToken, validToken, checkPassword, gateEnabled, TTL_MS } from '../functions/_lib/gate.js';
import { onRequest } from '../functions/_middleware.js';

const salt = '00112233445566778899aabbccddeeff';
const env = async () => ({ GATE_SALT: salt, GATE_HASH: await pbkdf2('test-pass-value-1', salt), GATE_SECRET: 'x'.repeat(40) });

test('gate password check', async () => { const e = await env(); assert.ok(await checkPassword(e, 'test-pass-value-1')); assert.ok(!(await checkPassword(e, 'wrong'))); });
test('token valid, tampered, expired', async () => {
  const t = await makeToken('s'.repeat(40)); assert.ok(await validToken('s'.repeat(40), t));
  assert.ok(!(await validToken('s'.repeat(40), t.slice(0, -1) + '0')));
  assert.ok(!(await validToken('other'.repeat(8), t)));
  assert.ok(!(await validToken('s'.repeat(40), t, Date.now() + TTL_MS + 1000)));
});
test('disabled gate passes through', async () => { assert.ok(!gateEnabled({})); const r = await onRequest({ request: new Request('https://x/'), env: {}, next: () => new Response('ok') }); assert.equal(await r.text(), 'ok'); });
test('enabled gate blocks without cookie, allows with', async () => {
  const e = await env(); const next = () => new Response('app');
  const blocked = await onRequest({ request: new Request('https://x/assets/a.js'), env: e, next });
  assert.equal(blocked.status, 401); assert.ok(!(await blocked.text()).includes('app'));
  const ok = await onRequest({ request: new Request('https://x/', { headers: { Cookie: `m92_gate=${await makeToken(e.GATE_SECRET)}` } }), env: e, next });
  assert.equal(await ok.text(), 'app');
  const fd = new FormData(); fd.set('p', 'test-pass-value-1');
  const login = await onRequest({ request: new Request('https://x/__gate', { method: 'POST', body: fd }), env: e, next });
  assert.equal(login.status, 303); assert.match(login.headers.get('Set-Cookie'), /HttpOnly; Secure; SameSite=Strict/);
});
