import { LOGIN } from './login-config.js';
import { grantAccess } from './auth.js';

const STATE_KEY = 'm92_discord_state';
export const discordConfigured = (cfg = LOGIN.discord) => Boolean(cfg.clientId && /^\d{15,25}$/.test(cfg.clientId));

/** يحدد الصلاحية من معرّف الحساب: 'admin' أو 'site' أو null */
export function levelFor(userId, cfg = LOGIN.discord) {
  const id = String(userId || '');
  if (cfg.adminIds.map(String).includes(id)) return 'admin';
  if (cfg.allowAnyAccount || cfg.playerIds.map(String).includes(id)) return 'site';
  return null;
}

export function startDiscord() {
  const state = crypto.randomUUID();
  try { sessionStorage.setItem(STATE_KEY, state); } catch { /* يستمر دون حفظ */ }
  const url = new URL('https://discord.com/oauth2/authorize');
  url.search = new URLSearchParams({ client_id: LOGIN.discord.clientId, response_type: 'token', scope: 'identify', redirect_uri: location.origin + location.pathname, state, prompt: 'none' });
  location.assign(url.toString());
}

/** يقرأ نتيجة العودة من ديسكورد في الرابط (#access_token=...) */
export function readDiscordReturn(hash = location.hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  if (p.get('error')) return { error: p.get('error') };
  const token = p.get('access_token');
  if (!token) return null;
  let saved = null;
  try { saved = sessionStorage.getItem(STATE_KEY); sessionStorage.removeItem(STATE_KEY); } catch { /* لا شيء */ }
  if (!saved || saved !== p.get('state')) return { error: 'state' };
  return { token };
}

export async function loginWithDiscordReturn(info) {
  history.replaceState(null, '', location.pathname + location.search);
  if (info.error) return { ok: false, reason: info.error === 'access_denied' ? 'cancelled' : 'failed' };
  try {
    const res = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: `Bearer ${info.token}` } });
    if (!res.ok) return { ok: false, reason: 'failed' };
    const user = await res.json();
    const level = levelFor(user.id);
    if (!level) return { ok: false, reason: 'denied', name: user.global_name || user.username };
    grantAccess(level);
    return { ok: true, level, name: user.global_name || user.username };
  } catch { return { ok: false, reason: 'failed' }; }
}
