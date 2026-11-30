import { checkCredentials, createToken, sessionCookie, setActiveSession, newSessionId, isLocked, noteFail, clearFails } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';

const json = (body, status, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra } });

export async function POST(req) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  if (isLocked(ip)) return json({ ok: false, error: 'Terlalu banyak percobaan salah. Coba lagi dalam 15 menit.' }, 429);

  let body = {};
  try { body = await req.json(); } catch {}
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  const remember = body.remember !== false;

  if (!process.env.APP_USER || !process.env.APP_PASSWORD || !process.env.SESSION_SECRET) {
    return json({ ok: false, error: 'Login belum diatur di server (APP_USER / APP_PASSWORD / SESSION_SECRET).' }, 500);
  }

  if (!checkCredentials(username, password)) {
    noteFail(ip);
    await new Promise(r => setTimeout(r, 700)); // perlambat tebak-tebakan
    return json({ ok: false, error: 'Username atau kode akses salah. Coba lagi.' }, 401);
  }

  clearFails(ip);
  const sid = newSessionId();
  const iat = Date.now();
  try {
    await setActiveSession(sid, iat);
  } catch (e) {
    return json({ ok: false, error: 'Gagal menyimpan sesi. Coba lagi sebentar.' }, 500);
  }
  const token = createToken(process.env.APP_USER, sid, iat);
  return json({ ok: true, user: process.env.APP_USER }, 200, { 'Set-Cookie': sessionCookie(token, remember) });
}
