import { clientIp, recordFail } from '../_lib/ban.js';

// تُستدعى من شاشة الدخول عند كل رقم سري خاطئ؛ الـ IP يؤخذ من الخادم لا من العميل
export async function onRequestPost({ request, env }) {
  if (!env.DB) return new Response(null, { status: 204 });
  const r = await recordFail(env.DB, clientIp(request));
  return Response.json({ banned: r.banned }, { headers: { 'cache-control': 'no-store' } });
}
