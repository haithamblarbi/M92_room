import { clientIp, isBanned, recordFail } from './_lib/ban.js';
import { COOKIE, TTL_MS, gateEnabled, validToken, makeToken, readCookie, checkPassword, loginPage } from './_lib/gate.js';

const html = (body, status = 200, extra = {}) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...extra } });
const PAGE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>403</title><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#070b0a;color:#9fb;font-family:system-ui">403</body>';

// يُنفَّذ قبل أي صفحة أو ملف: المحظور لا يصل لشيء، وغير المسجَّل (إن فُعّلت البوابة) لا يرى الموقع
export async function onRequest({ request, env, next }) {
  const ip = clientIp(request);
  if (env.DB) {
    try { if (await isBanned(env.DB, ip)) return html(PAGE, 403); } catch { /* قاعدة غير جاهزة: لا نحجب الموقع */ }
  }
  if (!gateEnabled(env)) return next();
  const url = new URL(request.url);
  if (url.pathname === '/__gate' && request.method === 'POST') {
    const pw = String((await request.formData().catch(() => new Map())).get?.('p') || '').slice(0, 200);
    if (pw && await checkPassword(env, pw)) {
      const token = await makeToken(env.GATE_SECRET);
      return new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': `${COOKIE}=${token}; Path=/; Max-Age=${TTL_MS / 1000}; HttpOnly; Secure; SameSite=Strict`, 'cache-control': 'no-store' } });
    }
    if (env.DB) { try { await recordFail(env.DB, ip); } catch { /* تجاهل */ } }
    return html(loginPage('الرقم غير صحيح'), 401);
  }
  if (await validToken(env.GATE_SECRET, readCookie(request))) return next();
  return html(loginPage(), 401);
}
