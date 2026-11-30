import { clearCookie, readToken, getCookie, recordLogout } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  const data = readToken(getCookie(req));
  if (data) await recordLogout(data.u, data.sid);
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Set-Cookie': clearCookie() },
  });
}
