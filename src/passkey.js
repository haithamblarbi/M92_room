/*
  مفتاح المرور (Passkey) لهذا الجهاز: بعد الدخول مرة بالرقم السري تربط بصمتك/قفل جهازك،
  وفي المرات القادمة تدخل بلمسة. يُحفظ المفتاح العام في هذا المتصفح فقط ويُتحقق من التوقيع محليًا.
  هو للراحة وليس حماية من جهة الخادم.
*/
import { grantAccess } from './auth.js';

const STORE = 'm92_passkeys';
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const passkeySupported = () => Boolean(globalThis.PublicKeyCredential && navigator.credentials && crypto?.subtle);
export const readPasskeys = () => { try { const v = JSON.parse(localStorage.getItem(STORE) || '[]'); return Array.isArray(v) ? v.filter(k => k && k.id && k.key && (k.level === 'admin' || k.level === 'site')) : []; } catch { return []; } };
const savePasskeys = list => { try { localStorage.setItem(STORE, JSON.stringify(list)); return true; } catch { return false; } };

/** توقيع ECDSA بصيغة DER إلى r||s الخام الذي يقبله WebCrypto */
export function derToRaw(der, size = 32) {
  const d = new Uint8Array(der); let i = 2;
  if (d[0] !== 0x30) throw new Error('bad-der');
  if (d[1] & 0x80) i = 2 + (d[1] & 0x7f);
  const read = () => { if (d[i++] !== 0x02) throw new Error('bad-der'); let len = d[i++]; let part = d.slice(i, i + len); i += len; while (part.length > size && part[0] === 0) part = part.slice(1); const out = new Uint8Array(size); out.set(part, size - part.length); return out; };
  const r = read(), s = read(); const raw = new Uint8Array(size * 2); raw.set(r, 0); raw.set(s, size); return raw;
}

export async function registerPasskey(level) {
  if (!passkeySupported()) return { ok: false, reason: 'unsupported' };
  try {
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'M92 Player', id: location.hostname },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: level === 'admin' ? 'مجه' : 'لاعب', displayName: level === 'admin' ? 'مجه (مشرف)' : 'لاعب M92' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
      authenticatorSelection: { userVerification: 'required', residentKey: 'preferred' },
      timeout: 60000
    } });
    const pub = cred.response.getPublicKey?.();
    if (!pub) return { ok: false, reason: 'unsupported' };
    const list = readPasskeys().filter(k => k.level !== level);
    list.push({ id: b64u(cred.rawId), key: b64u(pub), level, at: Date.now() });
    return savePasskeys(list) ? { ok: true } : { ok: false, reason: 'storage' };
  } catch (e) { return { ok: false, reason: e?.name === 'NotAllowedError' ? 'cancelled' : 'failed' }; }
}

export async function loginWithPasskey() {
  const keys = readPasskeys();
  if (!passkeySupported() || !keys.length) return { ok: false, reason: 'none' };
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const a = await navigator.credentials.get({ publicKey: { challenge, rpId: location.hostname, userVerification: 'required', timeout: 60000, allowCredentials: keys.map(k => ({ type: 'public-key', id: unb64u(k.id) })) } });
    const hit = keys.find(k => k.id === b64u(a.rawId));
    if (!hit) return { ok: false, reason: 'failed' };
    const { authenticatorData: ad, clientDataJSON: cdj, signature } = a.response;
    const client = JSON.parse(new TextDecoder().decode(cdj));
    if (client.type !== 'webauthn.get' || client.challenge !== b64u(challenge) || client.origin !== location.origin) return { ok: false, reason: 'failed' };
    const rpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(location.hostname)));
    const adb = new Uint8Array(ad);
    if (adb.length < 37 || !rpHash.every((v, i) => v === adb[i]) || !(adb[32] & 0x01) || !(adb[32] & 0x04)) return { ok: false, reason: 'failed' };
    const cdHash = new Uint8Array(await crypto.subtle.digest('SHA-256', cdj));
    const signed = new Uint8Array(adb.length + 32); signed.set(adb, 0); signed.set(cdHash, adb.length);
    const key = await crypto.subtle.importKey('spki', unb64u(hit.key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, derToRaw(signature), signed);
    if (!ok) return { ok: false, reason: 'failed' };
    grantAccess(hit.level);
    return { ok: true, level: hit.level };
  } catch (e) { return { ok: false, reason: e?.name === 'NotAllowedError' ? 'cancelled' : 'failed' }; }
}
