/* حفظ الجولة الجارية حتى تعود بعد تحديث الصفحة أو الانتقال منها */
const MAX_AGE = 12 * 60 * 60 * 1000;
const keyOf = id => `m92_round_${id}`;

export const encode = value => JSON.stringify(value, (_, v) => {
  if (v instanceof Map) return { __map: [...v] };
  if (v instanceof Set) return { __set: [...v] };
  return v;
});
export const decode = text => JSON.parse(text, (_, v) => {
  if (v && typeof v === 'object') {
    if (Array.isArray(v.__map)) return new Map(v.__map);
    if (Array.isArray(v.__set)) return new Set(v.__set);
  }
  return v;
});

export function loadRound(id, now = Date.now()) {
  try {
    const raw = localStorage.getItem(keyOf(id)); if (!raw) return null;
    const saved = decode(raw);
    return saved?.v === 1 && now - saved.at < MAX_AGE && saved.state ? saved.state : null;
  } catch { return null; }
}
export function saveRound(id, state) {
  try {
    if (state) localStorage.setItem(keyOf(id), encode({ v: 1, at: Date.now(), state }));
    else localStorage.removeItem(keyOf(id));
  } catch {}
}
export function clearRounds() {
  try { Object.keys(localStorage).filter(k => k.startsWith('m92_round_')).forEach(k => localStorage.removeItem(k)); } catch {}
}
