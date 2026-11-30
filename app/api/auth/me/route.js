import { checkSession, clearCookie } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  let s;
  try { s = await checkSession(req); } catch { s = { ok: false, reason: 'login' }; }
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  if (!s.ok && s.reason === 'kicked') headers['Set-Cookie'] = clearCookie();
  return new Response(JSON.stringify(s), { status: s.ok ? 200 : 401, headers });
}
