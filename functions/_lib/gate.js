// بوابة من جهة الخادم (اختيارية): لا يُرسل أي ملف للموقع قبل تسجيل الدخول.
// تُفعَّل بوجود GATE_HASH و GATE_SALT و GATE_SECRET في متغيرات Pages. الرقم السري نفسه لا يُحفظ في أي مكان.
export const COOKIE = 'm92_gate';
export const TTL_MS = 12 * 60 * 60 * 1000;
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));

export async function pbkdf2(password, saltHex, iterations = 210000) {
  const key = await crypto.subtle.importKey('raw', enc.encode(String(password).normalize('NFKC').trim()), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations }, key, 256));
}
const hmac = async (secret, data) => {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(data)));
};
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

export const gateEnabled = env => Boolean(env.GATE_HASH && env.GATE_SALT && env.GATE_SECRET);

export async function makeToken(secret, now = Date.now()) { const exp = now + TTL_MS; return `${exp}.${await hmac(secret, String(exp))}`; }
export async function validToken(secret, token, now = Date.now()) {
  const [exp, sig] = String(token || '').split('.');
  if (!/^\d{10,15}$/.test(exp || '') || !sig || Number(exp) < now) return false;
  return same(sig, await hmac(secret, exp));
}
export const readCookie = (request, name = COOKIE) => (request.headers.get('Cookie') || '').split(/;\s*/).map(p => p.split('=')).find(p => p[0] === name)?.[1] || '';
export const checkPassword = async (env, password) => same(await pbkdf2(password, env.GATE_SALT, Number(env.GATE_ITER) || 210000), env.GATE_HASH);

export const loginPage = (err = '') => `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>M92 Player</title><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#070b0a;color:#eafff8;font-family:system-ui,sans-serif"><form method="post" action="/__gate" style="display:grid;gap:12px;width:min(320px,88vw);text-align:center"><h1 style="margin:0;font-size:22px">M92 Player</h1><input name="p" type="password" autocomplete="current-password" autofocus placeholder="الرقم السري" style="padding:12px;border-radius:10px;border:1px solid #2a3a35;background:#0d1614;color:inherit;font-size:16px;text-align:center"><button style="padding:12px;border:0;border-radius:10px;background:#28e0b0;color:#042;font-weight:800;font-size:16px">دخول</button><div style="color:#ff8a8a;min-height:1.2em">${err}</div></form></body></html>`;
