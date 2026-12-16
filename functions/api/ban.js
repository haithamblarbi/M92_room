import { addBan, removeBan, listBans } from '../_lib/ban.js';

const authed = (request, env) => {
  const h = request.headers.get('authorization') || '';
  const token = env.ADMIN_TOKEN || '';
  if (!token || token.length < 24) return false;
  const given = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (given.length !== token.length) return false;
  let diff = 0; for (let i = 0; i < token.length; i++) diff |= given.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
};
const deny = () => new Response('forbidden', { status: 403 });
const bad = m => Response.json({ error: m }, { status: 400 });

export async function onRequestGet({ request, env }) {
  if (!authed(request, env)) return deny();
  return Response.json(await listBans(env.DB), { headers: { 'cache-control': 'no-store' } });
}
// POST {"ip":"1.2.3.4","reason":"...","hours":24}  (بدون hours = دائم)
export async function onRequestPost({ request, env }) {
  if (!authed(request, env)) return deny();
  let b; try { b = await request.json(); } catch { return bad('json'); }
  try { await addBan(env.DB, b.ip, b.reason, b.hours ? Number(b.hours) * 3600000 : null); } catch { return bad('ip'); }
  return Response.json({ ok: true });
}
// DELETE {"ip":"1.2.3.4"}
export async function onRequestDelete({ request, env }) {
  if (!authed(request, env)) return deny();
  let b; try { b = await request.json(); } catch { return bad('json'); }
  await removeBan(env.DB, b.ip);
  return Response.json({ ok: true });
}
