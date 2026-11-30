import { checkSession, adminActivity, dbEnabled, getUsers } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';

const json = (body, status) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

// Khusus admin: siapa yang sedang online + riwayat akses 7 hari terakhir
export async function GET(req) {
  let s;
  try { s = await checkSession(req); } catch { s = { ok: false, reason: 'login' }; }
  if (!s.ok) return json(s, 401);
  if (s.role !== 'admin') return json({ ok: false, error: 'Khusus admin' }, 403);
  if (!dbEnabled()) return json({ ok: false, error: 'Database aktivitas belum diatur' }, 500);
  try {
    const data = await adminActivity();
    // Nama akun saja (tanpa kode akses) supaya akun yang belum pernah masuk tetap tampil
    const accounts = getUsers().map(a => ({ username: a.u, role: a.role }));
    return json({ ok: true, ...data, accounts }, 200);
  } catch {
    return json({ ok: false, error: 'Gagal mengambil data aktivitas' }, 502);
  }
}
