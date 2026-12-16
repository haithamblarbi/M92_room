const DESIGNS = new Set(['signature', 'broadcast', 'minimal', 'cyber', 'glass']);
const HEX = /^#[0-9a-fA-F]{6}$/;
const COVER = /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/;

/** Parse and validate persisted JSON at one trust boundary. Invalid values fall back safely. */
export function readValidatedStorage(key, fallback, kind = 'object') {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const value = JSON.parse(raw);
    if (kind === 'array') return Array.isArray(value) ? value : fallback;
    if (kind === 'string-array') return Array.isArray(value) && value.every(item => typeof item === 'string') ? value : fallback;
    if (!value || typeof value !== 'object' || Array.isArray(value)) return fallback;
    if (kind === 'leaderboard') return Object.fromEntries(Object.entries(value).filter(([name, score]) => name.length <= 80 && Number.isFinite(score) && score >= 0));
    if (kind === 'theme-map') return Object.fromEntries(Object.entries(value).filter(([k, v]) => typeof k === 'string' && HEX.test(v)));
    if (kind === 'design-map') return Object.fromEntries(Object.entries(value).filter(([k, v]) => typeof k === 'string' && DESIGNS.has(v)));
    if (kind === 'cover-map') return Object.fromEntries(Object.entries(value).filter(([k, v]) => typeof k === 'string' && typeof v === 'string' && COVER.test(v)));
    return value;
  } catch { return fallback; }
}

export const isValidDesign = value => DESIGNS.has(value);
