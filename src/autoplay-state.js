/** حالة التشغيل التلقائي: الإعدادات المحفوظة، وجلسة التشغيل الجارية ونتائجها */
export const AUTO_KEY = 'm92_autoplay';
export const DEFAULT_AUTO = { minutes: 5, games: null, totalMin: 0, points: true };

export function readAutoSettings() {
  try {
    const v = JSON.parse(localStorage.getItem(AUTO_KEY) || '{}');
    return {
      minutes: [3, 5, 10, 15].includes(Number(v.minutes)) ? Number(v.minutes) : DEFAULT_AUTO.minutes,
      games: Array.isArray(v.games) && v.games.length ? v.games.filter(x => typeof x === 'string') : null,
      totalMin: [0, 30, 60, 120, 180].includes(Number(v.totalMin)) ? Number(v.totalMin) : 0,
      points: v.points !== false
    };
  } catch { return { ...DEFAULT_AUTO }; }
}
export const writeAutoSettings = s => { try { localStorage.setItem(AUTO_KEY, JSON.stringify(s)); } catch { /* لا شيء */ } };

let live = null;
export const autoLive = () => live;
export function startSession(settings) { live = { settings, startedAt: Date.now(), scores: {}, played: new Set(), wins: 0 }; }
export function recordGame(id) { if (live) live.played.add(id); }
export function recordWin(name) { if (live && name) { live.scores[name] = (live.scores[name] || 0) + 1; live.wins += 1; } }
/** هل تُحتسب النقاط في المتصدرين الآن؟ (دائمًا خارج التشغيل التلقائي، وبحسب اختيار مجه داخله) */
export const countsPoints = () => !live || live.settings.points !== false;
export function endSession() {
  if (!live) return null;
  const r = live; live = null;
  return { durationMs: Date.now() - r.startedAt, games: r.played.size, wins: r.wins, points: r.settings.points !== false, top: Object.entries(r.scores).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10) };
}
