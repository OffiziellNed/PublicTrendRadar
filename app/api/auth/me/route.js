import { checkSession, clearCookie } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const open = new URL(req.url).searchParams.get('open') === '1';
  let s;
  try { s = await checkSession(req, { open, touch: true }); } catch { s = { ok: false, reason: 'login' }; }
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  if (!s.ok) headers['Set-Cookie'] = clearCookie();
  return new Response(JSON.stringify(s), { status: s.ok ? 200 : 401, headers });
}
