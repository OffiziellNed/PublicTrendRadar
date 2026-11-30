// ============================================================
// Login Monitoring Isu Publik
// - Username & kode akses dari Environment Variables (APP_USER, APP_PASSWORD)
// - Tiket login = cookie httpOnly bertanda tangan HMAC (SESSION_SECRET)
// - Hanya 1 perangkat aktif: sesi terakhir dicatat di Vercel Blob
//   (BLOB_READ_WRITE_TOKEN). Login baru otomatis mengeluarkan perangkat lama.
// Dipakai oleh route handler (runtime Node.js).
// ============================================================
import crypto from 'node:crypto';
import { put } from '@vercel/blob';

export const COOKIE_NAME = 'mip_session';
const ONE_YEAR = 365 * 24 * 60 * 60;
const ACTIVE_PATH = 'auth/active-session.json';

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

export function checkCredentials(username, password) {
  const u = process.env.APP_USER || '';
  const p = process.env.APP_PASSWORD || '';
  if (!u || !p) return false;
  // Bandingkan keduanya selalu (tanpa berhenti di tengah) supaya waktu respons tidak membocorkan info
  const okU = safeEqual(String(username || '').trim(), u);
  const okP = safeEqual(String(password || ''), p);
  return okU && okP;
}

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
    if (!data?.sid || !data?.iat) return null;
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

// ---------- Catatan sesi aktif (Vercel Blob) ----------
function blobToken() { return process.env.BLOB_READ_WRITE_TOKEN || ''; }
export function singleDeviceEnabled() { return !!blobToken(); }

function activeUrl() {
  // Token berbentuk vercel_blob_rw_<storeId>_<rahasia>
  const storeId = blobToken().split('_')[3];
  return storeId ? `https://${storeId.toLowerCase()}.public.blob.vercel-storage.com/${ACTIVE_PATH}` : null;
}

let memo = { at: 0, value: null };

export async function setActiveSession(sid, at) {
  const record = { h: sha256(sid), at };
  memo = { at: Date.now(), value: record };
  if (!singleDeviceEnabled()) return;
  await put(ACTIVE_PATH, JSON.stringify(record), {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
  });
}

async function getActiveSession() {
  if (!singleDeviceEnabled()) return null;
  if (Date.now() - memo.at < 10000 && memo.value) return memo.value;
  const url = activeUrl();
  if (!url) return null;
  try {
    const res = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const value = await res.json();
    memo = { at: Date.now(), value };
    return value;
  } catch { return memo.value; }
}

// Cek tiket login dari request. Hasil: { ok, user, reason: 'login' | 'kicked' }
export async function checkSession(req) {
  const data = readToken(getCookie(req));
  if (!data) return { ok: false, reason: 'login' };
  const active = await getActiveSession();
  if (active && active.h !== sha256(data.sid) && Number(data.iat) <= Number(active.at)) {
    return { ok: false, reason: 'kicked', user: data.u };
  }
  return { ok: true, user: data.u };
}

export function newSessionId() { return crypto.randomUUID(); }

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
