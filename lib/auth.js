// ============================================================
// Login Monitoring Isu Publik
// - Daftar akun dari Environment Variable APP_USERS (JSON, sensitif):
//   [{"u":"nama","p":"kode","role":"admin"|"user"}, ...]
//   (cadangan: APP_USER + APP_PASSWORD = satu akun admin)
// - Tiket login = cookie httpOnly bertanda tangan HMAC (SESSION_SECRET)
// - Satu akun hanya aktif di satu perangkat + catatan aktivitas di Supabase
//   (SUPABASE_URL, SUPABASE_ANON_KEY, MIP_DB_SECRET). Yang disimpan hanya
//   label perangkat (mis. "Android · Chrome"), bukan alamat IP.
// Dipakai oleh route handler (runtime Node.js).
// ============================================================
import crypto from 'node:crypto';

export const COOKIE_NAME = 'mip_session';
const ONE_YEAR = 365 * 24 * 60 * 60;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error('SESSION_SECRET belum diatur');
  return s;
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');
const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

function hmac(data) {
  return crypto.createHmac('sha256', secret()).update(data).digest('base64url');
}

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// ---------- Daftar akun ----------
export function getUsers() {
  const raw = process.env.APP_USERS;
  if (raw) {
    try {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        return list
          .filter(x => x && x.u && x.p)
          .map(x => ({ u: String(x.u), p: String(x.p), role: x.role === 'admin' ? 'admin' : 'user' }));
      }
    } catch {}
  }
  if (process.env.APP_USER && process.env.APP_PASSWORD) {
    return [{ u: process.env.APP_USER, p: process.env.APP_PASSWORD, role: 'admin' }];
  }
  return [];
}

export function loginConfigured() {
  return getUsers().length > 0 && !!process.env.SESSION_SECRET;
}

// Hasil: { u, role } kalau cocok, null kalau tidak
export function checkCredentials(username, password) {
  const name = String(username || '').trim().toLowerCase();
  const pass = String(password || '');
  let found = null;
  // Periksa semua akun (tanpa berhenti di tengah) supaya waktu respons tidak membocorkan info
  for (const acc of getUsers()) {
    const okU = safeEqual(name, acc.u.toLowerCase());
    const okP = safeEqual(pass, acc.p);
    if (okU && okP && !found) found = { u: acc.u, role: acc.role };
  }
  return found;
}

export function roleOf(user) {
  const acc = getUsers().find(a => a.u.toLowerCase() === String(user || '').toLowerCase());
  return acc ? acc.role : null;
}

// ---------- Tiket ----------
export function createToken(user, sid, iat) {
  const payload = b64url(JSON.stringify({ u: user, sid, iat }));
  return `${payload}.${hmac(payload)}`;
}

export function readToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  let expected;
  try { expected = hmac(payload); } catch { return null; }
  if (!sig || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data?.u || !data?.sid || !data?.iat) return null;
    return data;
  } catch { return null; }
}

export function getCookie(req, name = COOKIE_NAME) {
  const raw = req.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export function sessionCookie(token, remember) {
  const parts = [`${COOKIE_NAME}=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax'];
  if (remember) parts.push(`Max-Age=${ONE_YEAR}`);
  return parts.join('; ');
}

export function clearCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function newSessionId() { return crypto.randomUUID(); }

// ---------- Label perangkat (tanpa IP) ----------
export function deviceLabel(req) {
  const ua = req.headers.get('user-agent') || '';
  let os = 'Perangkat lain';
  if (/android/i.test(ua)) os = 'Android';
  else if (/iphone/i.test(ua)) os = 'iPhone';
  else if (/ipad/i.test(ua)) os = 'iPad';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/mac os x|macintosh/i.test(ua)) os = 'Mac';
  else if (/linux/i.test(ua)) os = 'Linux';
  let br = '';
  if (/edg\//i.test(ua)) br = 'Edge';
  else if (/samsungbrowser/i.test(ua)) br = 'Samsung Internet';
  else if (/opr\/|opera/i.test(ua)) br = 'Opera';
  else if (/firefox|fxios/i.test(ua)) br = 'Firefox';
  else if (/chrome|crios/i.test(ua)) br = 'Chrome';
  else if (/safari/i.test(ua)) br = 'Safari';
  return br ? `${os} · ${br}` : os;
}

// ---------- Database sesi (Supabase) ----------
function dbConf() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_ANON_KEY || '';
  const sec = process.env.MIP_DB_SECRET || '';
  return url && key && sec ? { url, key, sec } : null;
}
export function dbEnabled() { return !!dbConf(); }

async function rpc(fn, args) {
  const c = dbConf();
  if (!c) throw new Error('Database sesi belum diatur');
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(`${c.url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: c.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_secret: c.sec, ...args }),
      cache: 'no-store',
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`rpc ${fn} ${res.status}`);
    const txt = await res.text();
    return txt ? JSON.parse(txt) : null;
  } finally {
    clearTimeout(t);
  }
}

export async function recordLogin(user, sid, device) {
  if (!dbEnabled()) return;
  await rpc('mip_login', { p_user: user, p_sid_hash: sha256(sid), p_device: device });
}

export async function recordLogout(user, sid) {
  if (!dbEnabled()) return;
  try { await rpc('mip_logout', { p_user: user, p_sid_hash: sha256(sid) }); } catch {}
}

export async function adminActivity() {
  return rpc('mip_admin', {});
}

// Memo singkat per server supaya permintaan data berita tidak selalu ke database
const memo = new Map();

// Cek tiket login. Hasil: { ok, user, role, reason: 'login' | 'kicked' }
// opts.open = true → dicatat sebagai "buka aplikasi"; opts.touch = true → perbarui "terakhir aktif"
export async function checkSession(req, opts = {}) {
  const data = readToken(getCookie(req));
  if (!data) return { ok: false, reason: 'login' };
  const role = roleOf(data.u);
  if (!role) return { ok: false, reason: 'login' }; // akun sudah dihapus dari daftar
  if (!dbEnabled()) return { ok: true, user: data.u, role };

  const key = `${data.u}|${data.sid}`;
  const m = memo.get(key);
  if (!opts.open && !opts.touch && m && Date.now() - m.at < 15000) {
    return m.status === 'ok' ? { ok: true, user: data.u, role } : { ok: false, reason: m.status === 'kicked' ? 'kicked' : 'login', user: data.u };
  }

  let status;
  try {
    status = await rpc('mip_check', {
      p_user: data.u,
      p_sid_hash: sha256(data.sid),
      p_device: deviceLabel(req),
      p_open: !!opts.open,
    });
  } catch {
    // Database sedang tidak bisa dihubungi: jangan kunci pengguna yang tiketnya sah
    return { ok: true, user: data.u, role };
  }
  memo.set(key, { at: Date.now(), status });
  if (memo.size > 500) memo.clear();
  if (status === 'ok') return { ok: true, user: data.u, role };
  if (status === 'kicked') return { ok: false, reason: 'kicked', user: data.u };
  return { ok: false, reason: 'login' };
}

// ---------- Rem percobaan salah (per server, best effort) ----------
const fails = new Map();
export function isLocked(ip) {
  const f = fails.get(ip);
  return !!(f && f.until > Date.now());
}
export function noteFail(ip) {
  const f = fails.get(ip) || { n: 0, until: 0 };
  f.n += 1;
  if (f.n >= 5) { f.until = Date.now() + 15 * 60 * 1000; f.n = 0; }
  fails.set(ip, f);
}
export function clearFails(ip) { fails.delete(ip); }
