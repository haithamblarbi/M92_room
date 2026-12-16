/*
  حد محاولات الدخول: بعد 5 أخطاء متتالية يُقفل الدخول مدة تتضاعف (10 دقائق ثم 20 ... حتى 24 ساعة).
  الحالة محفوظة في المتصفح نفسه، فهي تردع التخمين العادي. حظر الـIP الحقيقي يحتاج خادمًا أو جدار حماية (WAF).
*/
export const MAX_FAILS = 5, BASE_MS = 10 * 60 * 1000, CAP_MS = 24 * 60 * 60 * 1000;
export const emptyLock = () => ({ fails: 0, strikes: 0, until: 0 });

export function recordFail(state, now = Date.now()) {
  const fails = state.fails + 1;
  if (fails < MAX_FAILS) return { ...state, fails };
  const strikes = state.strikes + 1;
  return { fails: 0, strikes, until: now + Math.min(CAP_MS, BASE_MS * 2 ** (strikes - 1)) };
}
export const remainingMs = (state, now = Date.now()) => Math.max(0, (state.until || 0) - now);
export const recordSuccess = () => emptyLock();

const KEY = 'm92_lockout';
export function loadLock() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && Number.isFinite(v.fails) && Number.isFinite(v.strikes) && Number.isFinite(v.until)) return v; } catch { /* لا شيء */ }
  return emptyLock();
}
export function saveLock(state) { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* لا شيء */ } }
export function formatWait(ms) {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h} ساعة و${m} دقيقة` : m ? `${m} دقيقة و${sec} ثانية` : `${sec} ثانية`;
}
