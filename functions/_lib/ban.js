// منطق الحظر: يعتمد على واجهة قاعدة D1 فقط، فيمكن اختباره بقاعدة وهمية.
export const MAX_FAILS = 10;
export const FAIL_WINDOW_MS = 60 * 60 * 1000;     // نافذة عدّ الأخطاء: ساعة
export const AUTO_BAN_MS = 24 * 60 * 60 * 1000;   // الحظر التلقائي: 24 ساعة

export const clientIp = request => request.headers.get('CF-Connecting-IP') || '';
const validIp = ip => typeof ip === 'string' && ip.length > 0 && ip.length <= 64 && /^[0-9a-fA-F:.]+$/.test(ip);

export async function isBanned(db, ip, now = Date.now()) {
  if (!validIp(ip)) return false;
  const row = await db.prepare('SELECT expires_at FROM bans WHERE ip = ?').bind(ip).first();
  if (!row) return false;
  if (row.expires_at && row.expires_at <= now) { await db.prepare('DELETE FROM bans WHERE ip = ?').bind(ip).run(); return false; }
  return true;
}

export async function addBan(db, ip, reason = '', durationMs = null, now = Date.now()) {
  if (!validIp(ip)) throw new Error('bad ip');
  await db.prepare('INSERT OR REPLACE INTO bans (ip, reason, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(ip, String(reason).slice(0, 200), now, durationMs ? now + durationMs : null).run();
}

export const removeBan = (db, ip) => db.prepare('DELETE FROM bans WHERE ip = ?').bind(ip).run();
export const listBans = async db => (await db.prepare('SELECT ip, reason, created_at, expires_at FROM bans ORDER BY created_at DESC LIMIT 500').all()).results || [];

/** يسجّل محاولة دخول خاطئة ويحظر الـ IP تلقائيًا عند تجاوز الحد */
export async function recordFail(db, ip, now = Date.now()) {
  if (!validIp(ip)) return { banned: false, count: 0 };
  const row = await db.prepare('SELECT count, first_at FROM fails WHERE ip = ?').bind(ip).first();
  const fresh = !row || now - row.first_at > FAIL_WINDOW_MS;
  const count = fresh ? 1 : row.count + 1;
  await db.prepare('INSERT OR REPLACE INTO fails (ip, count, first_at) VALUES (?, ?, ?)').bind(ip, count, fresh ? now : row.first_at).run();
  if (count >= MAX_FAILS) { await addBan(db, ip, `auto: ${count} failed logins`, AUTO_BAN_MS, now); await db.prepare('DELETE FROM fails WHERE ip = ?').bind(ip).run(); return { banned: true, count }; }
  return { banned: false, count };
}
