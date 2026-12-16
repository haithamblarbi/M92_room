/*
  قفل الموقع ولوحة التحكم.
  تُخزَّن بصمة PBKDF2 فقط، فلا يمكن قراءة الرقم السري من الكود.
  تنبيه: الموقع واجهة أمامية بلا خادم، فهذا القفل يمنع المستخدم العادي،
  لكنه ليس بديلًا عن حماية من جهة الخادم أو الاستضافة.
*/
import { AUTH } from './auth-config.js';
import { normalizePassword } from './auth-normalize.js';

const key = kind => `m92_unlock_${kind}`;
const memory = new Set();
const toHex = buffer => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');
const fromHex = hex => new Uint8Array(hex.match(/../g).map(b => parseInt(b, 16)));

export const canVerify = () => Boolean(globalThis.crypto?.subtle);

export function isUnlocked(kind) {
  if (memory.has(kind)) return true;
  try { return sessionStorage.getItem(key(kind)) === AUTH[kind].hash; } catch { return false; }
}

export function lock(kind) {
  memory.delete(kind);
  try { sessionStorage.removeItem(key(kind)); } catch {}
}

/** يفتح الموقع بالرقم العادي، أو الموقع واللوحة معًا برقم لوحة التحكم. يعيد 'admin' أو 'site' أو false */
export async function unlockSite(password) {
  if (await unlock('admin', password)) { remember('site'); return 'admin'; }
  if (await unlock('site', password)) return 'site';
  return false;
}
function remember(kind) {
  try { sessionStorage.setItem(key(kind), AUTH[kind].hash); } catch { memory.add(kind); }
}

/** يمنح الصلاحية بعد تحقق خارجي (ديسكورد أو مفتاح مرور): admin تشمل الموقع واللوحة */
export function grantAccess(level) { remember('site'); if (level === 'admin') remember('admin'); }

export async function unlock(kind, password) {
  const { salt, hash } = AUTH[kind];
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalizePassword(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(salt), iterations: AUTH.iterations }, material, 256);
  if (toHex(bits) !== hash) return false;
  // يبقى مفتوحًا في هذا التبويب فقط
  try { sessionStorage.setItem(key(kind), hash); } catch { memory.add(kind); }
  return true;
}
