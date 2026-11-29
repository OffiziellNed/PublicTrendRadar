"use client";
import React, { useState, useEffect, useMemo } from 'react';

// ============================================================
// Tampilan HP Public Trend Radar: tab Dashboard, Topik, Cari.
// Hanya tampil di layar < 768px (diatur CSS di page.js).
// Data & logika klasifikasi tetap dari page.js (dikirim lewat props).
// ============================================================

const KATEGORI = [
  { key: 'hot', icon: '🔥', label: 'Hot', title: 'Hot News' },
  { key: 'potensi', icon: '⚡', label: 'Potensi', title: 'Potensi Hot' },
  { key: 'positif', icon: '❤️', label: 'Positif', title: 'Positif' },
  { key: 'kutipan', icon: '💬', label: 'Kutipan', title: 'Kutipan' },
];

const BADGE = {
  hot: { text: '🔥 Hot', color: '#ffb08a', border: '#9a3412' },
  potensi: { text: '⚡ Potensi', color: '#fde047', border: '#854d0e' },
  positif: { text: '❤️ Positif', color: '#fb7185', border: '#9f1239' },
  kutipan: { text: '💬 Kutipan', color: '#c4b5fd', border: '#5b21b6' },
};

function store(kind) {
  try { return kind === 'local' ? window.localStorage : window.sessionStorage; } catch { return null; }
}
function load(kind, key, fallback) {
  try { const v = store(kind)?.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function save(kind, key, value) {
  try { store(kind)?.setItem(key, JSON.stringify(value)); } catch {}
}

function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// Pisahkan judul jadi [sebelum, kata yang cocok, sesudah] untuk disorot
function splitMatch(title, q) {
  if (!q) return null;
  const m = new RegExp(`(^|[^a-z0-9])(${escapeRegex(q)})`, 'i').exec(title);
  if (!m) return null;
  const start = m.index + m[1].length;
  return [title.slice(0, start), title.slice(start, start + m[2].length), title.slice(start + m[2].length)];
}

function pilihKategori(list, key) {
  if (key === 'hot') return list.filter(c => c.kategori === 'hot');
  if (key === 'potensi') return list.filter(c => c.kategori === 'potensi');
  if (key === 'positif') return list.filter(c => c.sentiment === 'positif');
  if (key === 'kutipan') {
    return list.filter(c => c.isKutipan && c.quoteHeadline).map(c => ({
      ...c, title: c.quoteHeadline.title, mainUrl: c.quoteHeadline.url, time: c.quoteHeadline.time,
      source: c.quoteHeadline.source, domain: c.quoteHeadline.domain,
    }));
  }
  return list;
}

const CSS = `
.m-root { min-height: 100dvh; background: #0a0a0f; color: #e6edf3; padding-bottom: calc(84px + env(safe-area-inset-bottom, 0px)); }
.m-root * { box-sizing: border-box; }
.m-head { padding: 18px 16px 12px; display: flex; flex-direction: column; gap: 12px; }
.m-brand { display: flex; align-items: center; gap: 10px; }
.m-brand img { width: 40px; height: 40px; flex-shrink: 0; }
.m-title { font-size: 20px; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
.m-live { font-family: 'Geist Mono', ui-monospace, monospace; font-size: 11px; color: #8b949e; display: flex; align-items: center; gap: 6px; margin-top: 2px; }
.m-dot { width: 7px; height: 7px; border-radius: 50%; background: #22c55e; display: inline-block; }
.m-dot.err { background: #f87171; } .m-dot.wait { background: #eab308; }
.m-icon-btn { width: 44px; height: 44px; border-radius: 12px; border: 1px solid #252b35; background: #12161d; color: #e6edf3; display: flex; align-items: center; justify-content: center; padding: 0; cursor: pointer; flex-shrink: 0; }
.m-spin { animation: m-spin 0.9s linear infinite; }
@keyframes m-spin { to { transform: rotate(360deg); } }
.m-seg { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; padding: 4px; background: #12161d; border: 1px solid #252b35; border-radius: 12px; }
.m-seg button { height: 36px; border-radius: 9px; border: none; background: transparent; color: #8b949e; font: 700 13px Geist, system-ui, sans-serif; cursor: pointer; }
.m-seg button[aria-pressed="true"] { background: #e6edf3; color: #000; }
.m-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.m-stat { border-radius: 12px; border: 1px solid #252b35; background: #12161d; color: #e6edf3; padding: 8px 4px; display: flex; flex-direction: column; align-items: center; gap: 2px; cursor: pointer; font-family: Geist, system-ui, sans-serif; min-height: 58px; }
.m-stat .n { font-size: 20px; font-weight: 800; line-height: 1.1; }
.m-stat .l { font-size: 10.5px; color: #8b949e; white-space: nowrap; }
.m-stat[aria-pressed="true"] { border-color: var(--b); background: var(--bg); }
.m-stat[aria-pressed="true"] .l { color: var(--c); }
.m-body { padding: 4px 16px 16px; display: flex; flex-direction: column; gap: 10px; }
.m-label { font-size: 12px; font-weight: 700; color: #8b949e; }
.m-banner { padding: 12px 14px; border-radius: 12px; border: 1px solid #7f1d1d; background: rgba(127,29,29,0.22); color: #fca5a5; font-size: 13px; }
.m-empty { padding: 26px 16px; text-align: center; color: #8b949e; font-size: 13px; line-height: 1.5; border: 1px dashed #252b35; border-radius: 16px; background: #12161d; }
.m-card { border-radius: 16px; border: 1px solid #252b35; background: #12161d; overflow: hidden; }
.m-card.hot { border-color: #7c2d12; }
.m-card-in { padding: 12px 14px 10px; display: flex; flex-direction: column; gap: 6px; }
.m-meta { font-family: 'Geist Mono', ui-monospace, monospace; font-size: 11px; color: #8b949e; }
.m-meta b { color: #c9d1d9; font-family: Geist, system-ui, sans-serif; font-weight: 600; }
.m-judul { font-size: 15px; font-weight: 650; line-height: 1.42; }
.m-judul mark { background: rgba(88,166,255,0.22); color: #fff; border-radius: 4px; padding: 0 3px; }
.m-badges { display: flex; gap: 6px; flex-wrap: wrap; }
.m-badge { font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 20px; border: 1px solid #252b35; color: #8b949e; white-space: nowrap; }
.m-acts { display: grid; grid-template-columns: repeat(var(--cols, 3), minmax(0, 1fr)); border-top: 1px solid #1b2028; }
.m-acts > * { height: 44px; display: flex; align-items: center; justify-content: center; gap: 6px; font: 600 12.5px Geist, system-ui, sans-serif; color: #c9d1d9; text-decoration: none; background: transparent; border: none; cursor: pointer; }
.m-acts > * + * { border-left: 1px solid #1b2028; }
.m-acts .ed { color: #f0883e; font-weight: 700; }
.m-acts .off { color: #4b535d; cursor: default; }
.m-a { width: 18px; height: 18px; border-radius: 5px; background: #f0883e; color: #000; font-size: 12px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; }
.m-sub { border-top: 1px solid #1b2028; background: #0d1117; }
.m-sub-row { display: flex; align-items: center; gap: 6px; padding: 6px 8px 6px 14px; border-bottom: 1px solid #161b22; }
.m-sub-row:last-child { border-bottom: none; }
.m-sub-link { flex: 1; min-width: 0; text-decoration: none; color: inherit; padding: 4px 0; }
.m-sub-t { font-size: 13px; color: #c9d1d9; line-height: 1.4; margin-top: 2px; }
.m-mini { width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; text-decoration: none; flex-shrink: 0; }
.m-grid { padding: 12px 16px 16px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.m-tile { text-align: left; border-radius: 14px; border: 1px solid #252b35; background: #12161d; color: #e6edf3; padding: 10px; display: flex; flex-direction: column; gap: 6px; min-height: 76px; cursor: pointer; font-family: Geist, system-ui, sans-serif; }
.m-tile:disabled { opacity: 0.45; cursor: default; }
.m-tile.err { border-color: #7f1d1d; }
.m-tile-h { display: flex; align-items: center; gap: 8px; }
.m-tile-h .ic { font-size: 18px; line-height: 1; }
.m-tile-h .nm { font-size: 13px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }
.m-tile-h .ct { font-family: 'Geist Mono', ui-monospace, monospace; font-size: 11px; color: #8b949e; }
.m-tile-p { font-size: 11px; color: #8b949e; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.m-search { display: flex; align-items: center; gap: 10px; height: 48px; padding: 0 8px 0 14px; border-radius: 14px; border: 1px solid #252b35; background: #12161d; }
.m-search:focus-within { border-color: #58a6ff; }
.m-search input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; color: #e6edf3; font: 500 16px Geist, system-ui, sans-serif; }
.m-search input::placeholder { color: #6e7681; }
.m-x { width: 32px; height: 32px; border-radius: 16px; border: none; background: #252b35; color: #c9d1d9; display: flex; align-items: center; justify-content: center; padding: 0; cursor: pointer; }
.m-recent { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.m-recent span { font-size: 11px; color: #6e7681; margin-right: 2px; }
.m-chip { height: 32px; padding: 0 12px; border-radius: 16px; border: 1px solid #252b35; background: transparent; color: #c9d1d9; font: 500 12px Geist, system-ui, sans-serif; cursor: pointer; }
.m-res-h { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.m-res-h .t { font-size: 13px; font-weight: 700; }
.m-res-h .s { font-family: 'Geist Mono', ui-monospace, monospace; font-size: 11px; color: #8b949e; }
.m-gn { min-height: 48px; border-radius: 14px; border: 1px dashed #30363d; background: transparent; color: #c9d1d9; font: 600 13px Geist, system-ui, sans-serif; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; padding: 8px 12px; text-align: center; }
.m-nav { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; background: rgba(13,17,23,0.97); border-top: 1px solid #1b2028; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding-bottom: env(safe-area-inset-bottom, 0px); }
.m-nav button { height: 64px; border: none; background: transparent; color: #8b949e; font: 600 11px Geist, system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; cursor: pointer; }
.m-nav button[aria-current="page"] { color: #e6edf3; }
`;

const IconRefresh = ({ spin }) => (
  <svg className={spin ? 'm-spin' : ''} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"></path><path d="M21 3v5h-5"></path></svg>
);
const IconOpen = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 3h6v6"></path><path d="M10 14 21 3"></path><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path></svg>
);
const IconDash = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1"></rect><rect x="14" y="3" width="7" height="5" rx="1"></rect><rect x="14" y="12" width="7" height="9" rx="1"></rect><rect x="3" y="16" width="7" height="5" rx="1"></rect></svg>
);
const IconGrid = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="3" y="14" width="7" height="7" rx="1"></rect><rect x="14" y="14" width="7" height="7" rx="1"></rect></svg>
);
const IconSearch = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m21 21-4.3-4.3"></path></svg>
);
const IconGlobe = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18"></path><path d="M12 3a14 14 0 0 1 0 18"></path><path d="M12 3a14 14 0 0 0 0 18"></path></svg>
);

function EditorBtn({ href, label = true, mini = false }) {
  const inner = <><span className="m-a">A</span>{label && 'Editor'}</>;
  if (!href) {
    return <button type="button" className={mini ? 'm-mini' : 'ed'} aria-label="Buka di editor Agora Vada" onClick={() => alert('Alamat editor belum diatur.')}>{inner}</button>;
  }
  return <a href={href} className={mini ? 'm-mini' : 'ed'} aria-label="Buka di editor Agora Vada">{inner}</a>;
}

// Kartu isu (Dashboard)
function IsuCard({ c, kategoriAktif, expanded, onToggle, editorHref }) {
  const badges = [];
  if (c.kategori === 'hot') badges.push('hot');
  if (c.kategori === 'potensi') badges.push('potensi');
  if (c.sentiment === 'positif') badges.push('positif');
  if (c.isKutipan) badges.push('kutipan');
  badges.sort((a, b) => (a === kategoriAktif ? -1 : b === kategoriAktif ? 1 : 0));
  return (
    <article className={`m-card${c.kategori === 'hot' ? ' hot' : ''}`}>
      <div className="m-card-in">
        <div className="m-meta">{c.topicTitle && <b>{c.topicIcon} {c.topicTitle}</b>}{c.topicTitle ? ' · ' : ''}{c.source} · {c.time}</div>
        <div className="m-judul">{c.title}</div>
        <div className="m-badges">
          {badges.map(k => <span key={k} className="m-badge" style={{ color: BADGE[k].color, borderColor: BADGE[k].border }}>{BADGE[k].text}</span>)}
          <span className="m-badge">{c.sourceCount} media</span>
        </div>
      </div>
      <div className="m-acts">
        <a href={c.mainUrl} target="_blank" rel="noopener noreferrer"><IconOpen />Buka</a>
        <EditorBtn href={editorHref(c.mainUrl, c.title, c.domain)} />
        {c.isCluster
          ? <button type="button" onClick={onToggle} aria-expanded={!!expanded}>{expanded ? 'Tutup' : `${c.count} berita`}</button>
          : <span className="off">1 berita</span>}
      </div>
      {c.isCluster && expanded && (
        <div className="m-sub">
          {c.headlines.map(h => (
            <div key={h.id} className="m-sub-row">
              <a className="m-sub-link" href={h.url} target="_blank" rel="noopener noreferrer">
                <div className="m-meta">{h.source} · {h.time}</div>
                <div className="m-sub-t">{h.title}</div>
              </a>
              <EditorBtn href={editorHref(h.url, h.title, h.domain)} label={false} mini />
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

// Kartu hasil pencarian (satu berita)
function HasilCard({ h, q, editorHref }) {
  const parts = splitMatch(h.title, q);
  return (
    <article className="m-card">
      <div className="m-card-in">
        <div className="m-meta">{h.topicTitle && <b>{h.topicIcon} {h.topicTitle}</b>}{h.topicTitle ? ' · ' : ''}{h.source} · {h.time}</div>
        <div className="m-judul" style={{ fontSize: '14.5px', fontWeight: 600 }}>
          {parts ? <>{parts[0]}<mark>{parts[1]}</mark>{parts[2]}</> : h.title}
        </div>
      </div>
      <div className="m-acts" style={{ '--cols': 2 }}>
        <a href={h.url} target="_blank" rel="noopener noreferrer"><IconOpen />Buka</a>
        <EditorBtn href={editorHref(h.url, h.title, h.domain)} />
      </div>
    </article>
  );
}

export default function RadarMobile({ topics, allTopic, trendTimeFilter, setTrendTimeFilter, loading, fetchError, lastSync, onRefresh, onOpenTopic, editorHref }) {
  const [tab, setTab] = useState('dashboard');
  const [kategori, setKategori] = useState('hot');
  const [expanded, setExpanded] = useState({});
  const [q, setQ] = useState('');
  const [recent, setRecent] = useState([]);
  const [gn, setGn] = useState({ q: '', loading: false, error: '', items: null });

  // Ingat tab & kategori terakhir (mis. setelah kembali dari editor)
  useEffect(() => {
    setTab(load('session', 'radar-tab', 'dashboard'));
    setKategori(load('session', 'radar-kategori', 'hot'));
    setRecent(load('local', 'radar-recent', []));
  }, []);
  useEffect(() => { save('session', 'radar-tab', tab); }, [tab]);
  useEffect(() => { save('session', 'radar-kategori', kategori); }, [kategori]);

  const gantiTab = (t) => { setTab(t); setExpanded({}); try { window.scrollTo(0, 0); } catch {} };

  const feed = useMemo(() => {
    const list = pilihKategori(allTopic?.analyzed || [], kategori);
    const byHeat = kategori === 'hot' || kategori === 'potensi';
    return [...list].sort((a, b) => byHeat ? (b.heat - a.heat) || (a.minutesAgo - b.minutesAgo) : a.minutesAgo - b.minutesAgo).slice(0, 60);
  }, [allTopic, kategori]);

  // Pencarian di berita yang sudah dimuat Radar (instan)
  const qTrim = q.trim();
  const hasilLokal = useMemo(() => {
    if (qTrim.length < 2) return [];
    const re = new RegExp(`(^|[^a-z0-9])${escapeRegex(qTrim)}`, 'i');
    const seen = new Set();
    const out = [];
    (topics || []).forEach(tp => (tp.headlines || []).forEach(h => {
      const key = h.title.toLowerCase();
      if (seen.has(key) || !re.test(h.title)) return;
      seen.add(key);
      out.push({ ...h, topicTitle: tp.title, topicIcon: tp.icon });
    }));
    return out.sort((a, b) => a.minutesAgo - b.minutesAgo).slice(0, 60);
  }, [topics, qTrim]);
  const jumlahTopik = new Set(hasilLokal.map(h => h.topicTitle)).size;

  const simpanRecent = (kata) => {
    const k = kata.trim();
    if (k.length < 2) return;
    const next = [k, ...recent.filter(r => r.toLowerCase() !== k.toLowerCase())].slice(0, 6);
    setRecent(next);
    save('local', 'radar-recent', next);
  };

  const cariGoogle = async () => {
    if (qTrim.length < 2) return;
    simpanRecent(qTrim);
    setGn({ q: qTrim, loading: true, error: '', items: null });
    try {
      const res = await fetch(`/api/trend-radar?q=${encodeURIComponent(qTrim)}`);
      const data = await res.json();
      setGn({ q: qTrim, loading: false, error: data?.headlines ? '' : 'Gagal mengambil hasil', items: data?.headlines || [] });
    } catch {
      setGn({ q: qTrim, loading: false, error: 'Gagal mengambil hasil. Cek koneksi lalu coba lagi.', items: null });
    }
  };
  const lokalTitles = new Set(hasilLokal.map(h => h.title.toLowerCase()));
  const hasilGoogle = gn.q === qTrim && gn.items ? gn.items.filter(h => !lokalTitles.has(h.title.toLowerCase())) : null;

  const syncText = loading ? 'Memperbarui…' : fetchError ? 'Gagal sync' : lastSync ? `LIVE · diperbarui ${lastSync.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : 'Memuat…';
  const dotCls = loading ? 'm-dot wait' : fetchError ? 'm-dot err' : 'm-dot';

  const header = (
    <header className="m-head">
      <div className="m-brand">
        <img src="/logo.png" alt="" width={40} height={40} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="m-title">Public Trend Radar</h1>
          <div className="m-live"><span className={dotCls}></span>{syncText}</div>
        </div>
        <button type="button" className="m-icon-btn" onClick={onRefresh} disabled={loading} aria-label="Perbarui data"><IconRefresh spin={loading} /></button>
      </div>
      <div className="m-seg" role="group" aria-label="Rentang waktu">
        {['3 Jam', '6 Jam', '24 Jam'].map(f => (
          <button key={f} type="button" aria-pressed={trendTimeFilter === f} onClick={() => setTrendTimeFilter(f)}>{f}</button>
        ))}
      </div>
      {tab === 'dashboard' && (
        <div className="m-stats">
          {KATEGORI.map(k => (
            <button key={k.key} type="button" className="m-stat" aria-pressed={kategori === k.key} onClick={() => { setKategori(k.key); setExpanded({}); }}
              style={{ '--b': BADGE[k.key].border, '--c': BADGE[k.key].color, '--bg': 'rgba(255,255,255,0.04)' }}>
              <span className="n">{allTopic?.counts?.[k.key] ?? 0}</span>
              <span className="l">{k.icon} {k.label}</span>
            </button>
          ))}
        </div>
      )}
    </header>
  );

  const kat = KATEGORI.find(k => k.key === kategori) || KATEGORI[0];

  return (
    <div className="m-root">
      <style>{CSS}</style>

      {tab !== 'cari' && header}

      {fetchError && !loading && tab !== 'cari' && (
        <div style={{ padding: '0 16px 10px' }}><div className="m-banner">Data radar tidak bisa diambil. Tekan tombol perbarui di kanan atas.</div></div>
      )}

      {tab === 'dashboard' && (
        <div className="m-body">
          <div className="m-label">{kat.icon} {kat.title} · dari semua topik</div>
          {feed.length === 0 && (
            <div className="m-empty">{loading ? 'Mengambil berita terbaru…' : `Belum ada isu ${kat.title} dalam ${trendTimeFilter}. Coba rentang waktu yang lebih panjang.`}</div>
          )}
          {feed.map(c => (
            <IsuCard key={c.id} c={c} kategoriAktif={kategori} expanded={expanded[c.id]} editorHref={editorHref}
              onToggle={() => setExpanded(prev => ({ ...prev, [c.id]: !prev[c.id] }))} />
          ))}
        </div>
      )}

      {tab === 'topik' && (
        <div className="m-grid">
          {(topics || []).length === 0 && <div className="m-empty" style={{ gridColumn: '1 / -1' }}>{loading ? 'Mengambil berita terbaru…' : 'Belum ada data.'}</div>}
          {(topics || []).map(tp => {
            const total = tp.headlines?.length || 0;
            const top = [...(tp.analyzed || [])].sort((a, b) => b.heat - a.heat)[0];
            const preview = tp.error ? 'Gagal ambil data' : top ? `${top.kategori === 'hot' ? '🔥 ' : top.kategori === 'potensi' ? '⚡ ' : ''}${top.title}` : `Belum ada berita dalam ${trendTimeFilter}`;
            return (
              <button key={tp.id} type="button" className={`m-tile${tp.error ? ' err' : ''}`} disabled={total === 0} onClick={() => onOpenTopic(tp.id)}>
                <div className="m-tile-h"><span className="ic">{tp.icon}</span><span className="nm">{tp.title}</span><span className="ct">{total}</span></div>
                <div className="m-tile-p" style={tp.error ? { color: '#f87171' } : undefined}>{preview}</div>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'cari' && (
        <>
          <header className="m-head">
            <h1 className="m-title">Cari berita</h1>
            <form className="m-search" role="search" onSubmit={(e) => { e.preventDefault(); simpanRecent(qTrim); try { document.activeElement?.blur(); } catch {} }}>
              <IconSearch size={18} color="#8b949e" />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ketik tokoh, isu, atau kata…" aria-label="Kata kunci" enterKeyHint="search" autoComplete="off" />
              {q && <button type="button" className="m-x" aria-label="Hapus" onClick={() => setQ('')}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>
              </button>}
            </form>
            {recent.length > 0 && (
              <div className="m-recent">
                <span>Terakhir:</span>
                {recent.map(r => <button key={r} type="button" className="m-chip" onClick={() => setQ(r)}>{r}</button>)}
              </div>
            )}
          </header>
          <div className="m-body">
            {qTrim.length < 2 ? (
              <div className="m-empty">Ketik minimal 2 huruf. Radar mencari di semua berita dari 16 topik dalam {trendTimeFilter} terakhir.</div>
            ) : (
              <>
                <div className="m-res-h"><span className="t">{hasilLokal.length} berita · {jumlahTopik} topik</span><span className="s">dalam {trendTimeFilter}</span></div>
                {hasilLokal.length === 0 && <div className="m-empty">Tidak ada berita yang memuat “{qTrim}” di 16 topik. Coba cari di Google News di bawah.</div>}
                {hasilLokal.map(h => <HasilCard key={h.id} h={h} q={qTrim} editorHref={editorHref} />)}

                {!hasilGoogle && (
                  <button type="button" className="m-gn" onClick={cariGoogle} disabled={gn.loading}>
                    <IconGlobe />{gn.loading ? 'Mencari di Google News…' : `Cari “${qTrim}” di semua berita Google News`}
                  </button>
                )}
                {gn.error && gn.q === qTrim && <div className="m-banner">{gn.error}</div>}
                {hasilGoogle && (
                  <>
                    <div className="m-res-h" style={{ marginTop: '8px' }}><span className="t">Dari Google News · {hasilGoogle.length} berita lain</span><span className="s">24 jam</span></div>
                    {hasilGoogle.length === 0 && <div className="m-empty">Tidak ada berita tambahan di Google News.</div>}
                    {hasilGoogle.map(h => <HasilCard key={h.id} h={h} q={qTrim} editorHref={editorHref} />)}
                  </>
                )}
              </>
            )}
          </div>
        </>
      )}

      <nav className="m-nav" aria-label="Navigasi utama">
        <button type="button" aria-current={tab === 'dashboard' ? 'page' : undefined} onClick={() => gantiTab('dashboard')}><IconDash />Dashboard</button>
        <button type="button" aria-current={tab === 'topik' ? 'page' : undefined} onClick={() => gantiTab('topik')}><IconGrid />Topik</button>
        <button type="button" aria-current={tab === 'cari' ? 'page' : undefined} onClick={() => gantiTab('cari')}><IconSearch />Cari</button>
      </nav>
    </div>
  );
}
