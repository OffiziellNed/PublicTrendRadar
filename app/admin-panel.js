"use client";
import React, { useEffect, useState, useCallback } from 'react';

// Panel khusus admin: siapa yang sedang membuka aplikasi + riwayat jam akses.
// mode="tab" untuk tab Admin di HP, mode="modal" untuk jendela di laptop.
const ONLINE_MS = 75 * 1000; // dianggap online kalau ada sinyal dalam 75 detik terakhir

const CSS = `
.ad-root { color: #e6edf3; font-family: 'Geist', system-ui, -apple-system, 'Segoe UI', sans-serif; }
.ad-root * { box-sizing: border-box; }
.ad-sec { margin-bottom: 22px; }
.ad-h { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin: 0 0 10px; }
.ad-h h3 { margin: 0; font-size: 17px; font-weight: 800; }
.ad-h span { font-size: 12px; color: #8b949e; }
.ad-card { border: 1px solid #1f2630; background: #11151c; border-radius: 16px; overflow: hidden; }
.ad-row { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-top: 1px solid #1b2028; }
.ad-row:first-child { border-top: none; }
.ad-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; background: #3b434e; }
.ad-dot.on { background: #22c55e; box-shadow: 0 0 0 4px rgba(34,197,94,0.15); }
.ad-main { flex: 1; min-width: 0; }
.ad-name { font-size: 16px; font-weight: 700; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ad-role { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; border: 1px solid #1f6feb; color: #79c0ff; }
.ad-sub { font-size: 13px; color: #8b949e; margin-top: 3px; }
.ad-right { text-align: right; font-size: 13px; color: #c9d1d9; flex-shrink: 0; }
.ad-right b { display: block; font-size: 14px; }
.ad-right.on b { color: #4ade80; }
.ad-empty { padding: 18px 16px; color: #8b949e; font-size: 14px; text-align: center; }
.ad-day { padding: 10px 16px; font-size: 12px; font-weight: 700; color: #8b949e; background: #0d1117; border-top: 1px solid #1b2028; }
.ad-day:first-child { border-top: none; }
.ad-log { display: grid; grid-template-columns: 58px 1fr auto; align-items: center; gap: 10px; padding: 11px 16px; border-top: 1px solid #161b22; font-size: 14px; }
.ad-log .t { font-family: 'Geist Mono', ui-monospace, monospace; color: #c9d1d9; }
.ad-log .u { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ad-log .u small { display: block; color: #6e7681; font-size: 12px; }
.ad-ev { font-size: 12px; font-weight: 700; padding: 3px 9px; border-radius: 999px; border: 1px solid #30363d; color: #c9d1d9; white-space: nowrap; }
.ad-ev.masuk { color: #4ade80; border-color: #166534; }
.ad-ev.keluar { color: #f87171; border-color: #7f1d1d; }
.ad-ev.buka { color: #79c0ff; border-color: #1f4b8f; }
.ad-chips { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.ad-chip { height: 34px; padding: 0 14px; border-radius: 999px; border: 1px solid #30363d; background: #161b22; color: #c9d1d9; font: 600 13px 'Geist', system-ui, sans-serif; cursor: pointer; }
.ad-chip[aria-pressed="true"] { background: #e6edf3; color: #000; border-color: #e6edf3; }
.ad-err { padding: 12px 16px; border-radius: 12px; border: 1px solid #7f1d1d; background: rgba(127,29,29,0.2); color: #fca5a5; font-size: 14px; margin-bottom: 14px; }
.ad-refresh { height: 34px; padding: 0 12px; border-radius: 10px; border: 1px solid #30363d; background: #161b22; color: #c9d1d9; font: 600 13px 'Geist', system-ui, sans-serif; cursor: pointer; }
.ad-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(0,0,0,0.7); display: flex; align-items: center; justify-content: center; padding: 24px; }
.ad-modal { width: 100%; max-width: 640px; max-height: 88vh; display: flex; flex-direction: column; background: #0d1117; border: 1px solid #30363d; border-radius: 20px; overflow: hidden; }
.ad-modal-h { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 18px 20px; border-bottom: 1px solid #1b2028; }
.ad-modal-h h2 { margin: 0; font-size: 20px; font-weight: 800; }
.ad-modal-b { padding: 18px 20px; overflow-y: auto; }
.ad-x { width: 36px; height: 36px; border-radius: 10px; border: 1px solid #30363d; background: #161b22; color: #c9d1d9; font-size: 18px; cursor: pointer; }
`;

const TZ = 'Asia/Jakarta';
const fmtJam = (d) => new Intl.DateTimeFormat('id-ID', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace('.', ':');
const fmtHari = (d) => new Intl.DateTimeFormat('id-ID', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(d);
const hariKey = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);

function relatif(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return 'baru saja';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} menit lalu`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} jam lalu`;
  return `${Math.round(h / 24)} hari lalu`;
}

const EVENT = { masuk: 'Masuk', buka: 'Buka aplikasi', keluar: 'Keluar', kicked: 'Dikeluarkan' };

function useAdminData() {
  const [state, setState] = useState({ loading: true, error: '', data: null, fetchedAt: 0 });
  const load = useCallback(async () => {
    setState(s => ({ ...s, loading: true }));
    try {
      const r = await fetch('/api/admin/activity', { cache: 'no-store' });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) throw new Error(d.error || 'Gagal mengambil data');
      setState({ loading: false, error: '', data: d, fetchedAt: Date.now() });
    } catch (e) {
      setState(s => ({ ...s, loading: false, error: e.message || 'Gagal mengambil data' }));
    }
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30000);
    return () => clearInterval(id);
  }, [load]);
  return [state, load];
}

function AdminContent({ state, reload }) {
  const [filter, setFilter] = useState('semua');
  const [, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick(t => t + 1), 15000); return () => clearInterval(id); }, []);

  const d = state.data;
  // Selisih jam server vs HP supaya status online tetap akurat walau jam HP meleset
  const skew = d?.now ? new Date(d.now).getTime() - state.fetchedAt : 0;
  const now = Date.now() + skew;

  const sessions = new Map((d?.sessions || []).map(s => [s.username.toLowerCase(), s]));
  const akun = [...(d?.accounts || [])];
  (d?.sessions || []).forEach(s => { if (!akun.some(a => a.username.toLowerCase() === s.username.toLowerCase())) akun.push({ username: s.username, role: 'user' }); });
  const rows = akun.map(a => {
    const s = sessions.get(a.username.toLowerCase());
    const last = s?.last_seen ? new Date(s.last_seen).getTime() : 0;
    return { ...a, s, last, online: !!last && now - last < ONLINE_MS };
  }).sort((x, y) => (y.online - x.online) || (y.last - x.last));
  const jumlahOnline = rows.filter(r => r.online).length;

  const log = (d?.activity || []).filter(a => filter === 'semua' || a.username.toLowerCase() === filter);
  const grup = [];
  log.forEach(a => {
    const t = new Date(a.at);
    const k = hariKey(t);
    let g = grup[grup.length - 1];
    if (!g || g.k !== k) { g = { k, label: fmtHari(t), items: [] }; grup.push(g); }
    g.items.push({ ...a, t });
  });

  return (
    <div className="ad-root">
      <style>{CSS}</style>
      {state.error && <div className="ad-err">{state.error}</div>}

      <section className="ad-sec">
        <div className="ad-h">
          <h3>Sedang online · {jumlahOnline}</h3>
          <button type="button" className="ad-refresh" onClick={reload} disabled={state.loading}>{state.loading ? 'Memuat…' : 'Perbarui'}</button>
        </div>
        <div className="ad-card">
          {!d && <div className="ad-empty">{state.loading ? 'Memuat data…' : 'Belum ada data.'}</div>}
          {rows.map(r => (
            <div key={r.username} className="ad-row">
              <span className={`ad-dot${r.online ? ' on' : ''}`} aria-hidden="true"></span>
              <div className="ad-main">
                <div className="ad-name">{r.username}{r.role === 'admin' && <span className="ad-role">Admin</span>}</div>
                <div className="ad-sub">{r.s ? `${r.s.device || 'Perangkat'} · masuk ${fmtHari(new Date(r.s.login_at))}, ${fmtJam(new Date(r.s.login_at))}` : 'Belum pernah masuk'}</div>
              </div>
              <div className={`ad-right${r.online ? ' on' : ''}`}>
                <b>{r.online ? 'Online' : r.last ? 'Offline' : '—'}</b>
                {r.last ? (r.online ? 'sedang membuka' : relatif(now - r.last)) : ''}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="ad-sec">
        <div className="ad-h"><h3>Riwayat akses</h3><span>7 hari terakhir · WIB</span></div>
        {akun.length > 1 && (
          <div className="ad-chips" role="group" aria-label="Saring akun">
            <button type="button" className="ad-chip" aria-pressed={filter === 'semua'} onClick={() => setFilter('semua')}>Semua</button>
            {akun.map(a => (
              <button key={a.username} type="button" className="ad-chip" aria-pressed={filter === a.username.toLowerCase()} onClick={() => setFilter(a.username.toLowerCase())}>{a.username}</button>
            ))}
          </div>
        )}
        <div className="ad-card">
          {d && grup.length === 0 && <div className="ad-empty">Belum ada aktivitas.</div>}
          {grup.map(g => (
            <React.Fragment key={g.k}>
              <div className="ad-day">{g.label}</div>
              {g.items.map((a, i) => (
                <div key={`${a.at}-${i}`} className="ad-log">
                  <span className="t">{fmtJam(a.t)}</span>
                  <span className="u">{a.username}<small>{a.device || ''}</small></span>
                  <span className={`ad-ev ${a.event}`}>{EVENT[a.event] || a.event}</span>
                </div>
              ))}
            </React.Fragment>
          ))}
        </div>
      </section>
    </div>
  );
}

// Untuk tab Admin di HP
export function AdminTab() {
  const [state, reload] = useAdminData();
  return <AdminContent state={state} reload={reload} />;
}

// Untuk jendela Admin di laptop
export function AdminModal({ onClose }) {
  const [state, reload] = useAdminData();
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="ad-overlay" onClick={onClose}>
      <style>{CSS}</style>
      <div className="ad-modal" role="dialog" aria-modal="true" aria-label="Admin" onClick={(e) => e.stopPropagation()}>
        <div className="ad-modal-h">
          <h2>Admin · Aktivitas pengguna</h2>
          <button type="button" className="ad-x" onClick={onClose} aria-label="Tutup">✕</button>
        </div>
        <div className="ad-modal-b"><AdminContent state={state} reload={reload} /></div>
      </div>
    </div>
  );
}
