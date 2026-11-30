"use client";
import React, { useState, useEffect, useMemo } from 'react';
import { AdminTab } from './admin-panel';

// ============================================================
// Tampilan HP Monitoring Isu Publik: tab Dashboard, Topik, Cari,
// plus halaman topik (layar penuh) saat sebuah topik di-tap.
// Hanya tampil di layar < 768px (diatur CSS di page.js).
// Data & logika klasifikasi tetap dari page.js (dikirim lewat props).
// ============================================================

const KATEGORI = [
  { key: 'hot', icon: '🔥', title: 'Hot News' },
  { key: 'potensi', icon: '⚡', title: 'Potensi Hot' },
  { key: 'positif', icon: '❤️', title: 'Positif' },
  { key: 'kutipan', icon: '💬', title: 'Kutipan' },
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
.m-root { min-height: 100dvh; background: #0a0a0f; color: #e6edf3; padding-bottom: calc(92px + env(safe-area-inset-bottom, 0px)); }
.m-root.full { padding-bottom: calc(24px + env(safe-area-inset-bottom, 0px)); }
.m-root * { box-sizing: border-box; }
.m-head { padding: 18px 16px 14px; display: flex; flex-direction: column; gap: 14px; }
.m-brand { display: flex; align-items: center; gap: 12px; }
.m-brand img { width: 48px; height: 48px; flex-shrink: 0; }
.m-title { font-size: 24px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.15; margin: 0; }
.m-live { font-family: 'Geist Mono', ui-monospace, monospace; font-size: 13px; color: #8b949e; display: flex; align-items: center; gap: 7px; margin-top: 4px; }
.m-dot { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; display: inline-block; }
.m-dot.err { background: #f87171; } .m-dot.wait { background: #eab308; }
.m-icon-btn { width: 50px; height: 50px; border-radius: 14px; border: 1px solid #252b35; background: #12161d; color: #e6edf3; display: flex; align-items: center; justify-content: center; padding: 0; cursor: pointer; flex-shrink: 0; }
.m-spin { animation: m-spin 0.9s linear infinite; }
@keyframes m-spin { to { transform: rotate(360deg); } }
.m-seg { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; padding: 4px; background: #12161d; border: 1px solid #252b35; border-radius: 14px; }
.m-seg button { height: 44px; border-radius: 10px; border: none; background: transparent; color: #8b949e; font: 700 16px Geist, system-ui, sans-serif; cursor: pointer; }
.m-seg button[aria-pressed="true"] { background: #e6edf3; color: #000; }
.m-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.m-stat { height: 60px; border-radius: 14px; border: 1px solid #252b35; background: #12161d; color: #e6edf3; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; font-family: Geist, system-ui, sans-serif; padding: 0 4px; }
.m-stat .i { font-size: 22px; line-height: 1; }
.m-stat .n { font-size: 26px; font-weight: 800; line-height: 1; }
.m-stat[aria-pressed="true"] { border-color: #c2410c; background: rgba(255,69,0,0.12); }
.m-body { padding: 4px 16px 16px; display: flex; flex-direction: column; gap: 12px; }
.m-label { font-size: 14px; font-weight: 700; color: #8b949e; }
.m-banner { padding: 14px 16px; border-radius: 14px; border: 1px solid #7f1d1d; background: rgba(127,29,29,0.22); color: #fca5a5; font-size: 15px; line-height: 1.45; }
.m-empty { padding: 28px 18px; text-align: center; color: #8b949e; font-size: 15px; line-height: 1.5; border: 1px dashed #252b35; border-radius: 18px; background: #12161d; }
.m-card { border-radius: 18px; border: 1px solid #252b35; background: #12161d; overflow: hidden; }
.m-card.hot { border-color: #7c2d12; }
.m-card-in { padding: 14px 16px 12px; display: flex; flex-direction: column; gap: 8px; }
.m-meta { font-family: 'Geist Mono', ui-monospace, monospace; font-size: 13px; color: #8b949e; line-height: 1.4; }
.m-meta b { color: #c9d1d9; font-family: Geist, system-ui, sans-serif; font-weight: 600; }
.m-judul { font-size: 18px; font-weight: 700; line-height: 1.38; }
.m-judul mark { background: rgba(88,166,255,0.22); color: #fff; border-radius: 4px; padding: 0 3px; }
.m-badges { display: flex; gap: 8px; flex-wrap: wrap; }
.m-badge { font-size: 13px; font-weight: 700; padding: 4px 11px; border-radius: 20px; border: 1px solid #252b35; color: #8b949e; white-space: nowrap; }
.m-acts { display: grid; grid-template-columns: repeat(var(--cols, 3), minmax(0, 1fr)); border-top: 1px solid #1b2028; }
.m-acts > * { height: 52px; display: flex; align-items: center; justify-content: center; gap: 7px; font: 600 15px Geist, system-ui, sans-serif; color: #c9d1d9; text-decoration: none; background: transparent; border: none; cursor: pointer; }
.m-acts > * + * { border-left: 1px solid #1b2028; }
.m-acts .ed { color: #f0883e; font-weight: 700; }
.m-acts .off { color: #4b535d; cursor: default; }
.m-acts .open { color: #58a6ff; }
.m-a { width: 22px; height: 22px; border-radius: 6px; background: #f0883e; color: #000; font-size: 14px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.m-sub { border-top: 1px solid #1b2028; background: #0d1117; }
.m-sub-cap { font-family: 'Geist Mono', ui-monospace, monospace; font-size: 12px; color: #6e7681; padding: 10px 16px 4px; }
.m-sub-row { display: flex; align-items: center; gap: 6px; padding: 6px 8px 6px 16px; border-bottom: 1px solid #161b22; }
.m-sub-row:last-child { border-bottom: none; }
.m-sub-link { flex: 1; min-width: 0; text-decoration: none; color: inherit; padding: 6px 0; }
.m-sub-t { font-size: 15px; color: #c9d1d9; line-height: 1.42; margin-top: 3px; }
.m-mini { width: 48px; height: 48px; display: inline-flex; align-items: center; justify-content: center; text-decoration: none; flex-shrink: 0; background: transparent; border: none; cursor: pointer; }
.m-grid { padding: 14px 16px 16px; display: flex; flex-direction: column; gap: 8px; }
.m-tile { width: 100%; text-align: left; border-radius: 16px; border: 1px solid #252b35; background: #12161d; color: #e6edf3; padding: 0 14px 0 16px; min-height: 64px; display: flex; align-items: center; gap: 14px; cursor: pointer; font-family: Geist, system-ui, sans-serif; }
.m-tile:disabled { opacity: 0.45; cursor: default; }
.m-tile.err { border-color: #7f1d1d; }
.m-tile .ic { font-size: 28px; line-height: 1; flex-shrink: 0; width: 32px; text-align: center; }
.m-tile .nm { flex: 1; min-width: 0; font-size: 20px; font-weight: 700; line-height: 1.25; letter-spacing: -0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.m-tile .ct { flex-shrink: 0; min-width: 44px; height: 32px; padding: 0 10px; border-radius: 16px; background: #1b2028; color: #e6edf3; font: 700 16px 'Geist Mono', ui-monospace, monospace; display: inline-flex; align-items: center; justify-content: center; }
.m-tile.zero .ct { background: transparent; color: #6e7681; }
.m-tile.err .ct { background: rgba(127,29,29,0.35); color: #fca5a5; }
.m-detail-head { padding: 16px 16px 14px; display: flex; flex-direction: column; gap: 12px; border-bottom: 1px solid #1b2028; position: sticky; top: 0; background: #0a0a0f; z-index: 5; }
.m-detail-row { display: flex; align-items: center; gap: 12px; }
.m-detail-t { font-size: 23px; font-weight: 800; letter-spacing: -0.02em; display: flex; align-items: center; gap: 8px; margin: 0; line-height: 1.2; }
.m-detail-s { font-family: 'Geist Mono', ui-monospace, monospace; font-size: 13px; color: #8b949e; margin-top: 3px; }
.m-toggle { align-self: flex-start; height: 38px; padding: 0 14px; border-radius: 19px; border: 1px solid #30363d; background: #12161d; color: #8b949e; font: 600 14px Geist, system-ui, sans-serif; cursor: pointer; }
.m-toggle[aria-pressed="true"] { border-color: #58a6ff; background: rgba(88,166,255,0.12); color: #58a6ff; }
.m-search { display: flex; align-items: center; gap: 10px; height: 54px; padding: 0 8px 0 16px; border-radius: 16px; border: 1px solid #252b35; background: #12161d; }
.m-search:focus-within { border-color: #58a6ff; }
.m-search input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; color: #e6edf3; font: 500 17px Geist, system-ui, sans-serif; }
.m-search input::placeholder { color: #6e7681; }
.m-x { width: 36px; height: 36px; border-radius: 18px; border: none; background: #252b35; color: #c9d1d9; display: flex; align-items: center; justify-content: center; padding: 0; cursor: pointer; }
.m-recent { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.m-recent span { font-size: 13px; color: #6e7681; margin-right: 2px; }
.m-chip { height: 36px; padding: 0 14px; border-radius: 18px; border: 1px solid #252b35; background: transparent; color: #c9d1d9; font: 500 14px Geist, system-ui, sans-serif; cursor: pointer; }
.m-res-h { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.m-res-h .t { font-size: 15px; font-weight: 700; }
.m-res-h .s { font-family: 'Geist Mono', ui-monospace, monospace; font-size: 13px; color: #8b949e; }
.m-gn { min-height: 54px; border-radius: 16px; border: 1px dashed #30363d; background: transparent; color: #c9d1d9; font: 600 15px Geist, system-ui, sans-serif; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; padding: 10px 14px; text-align: center; }
@media (max-width: 374px) {
  .m-brand img { width: 42px; height: 42px; }
  .m-title { font-size: 21px; }
  .m-stat .n { font-size: 23px; } .m-stat .i { font-size: 20px; }
}
.m-nav { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; background: rgba(13,17,23,0.97); border-top: 1px solid #1b2028; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding-bottom: env(safe-area-inset-bottom, 0px); }
.m-nav button { height: 72px; border: none; background: transparent; color: #8b949e; font: 600 13px Geist, system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; cursor: pointer; }
.m-nav button[aria-current="page"] { color: #e6edf3; }
.m-nav.adm { grid-template-columns: repeat(4, minmax(0, 1fr)); }
`;

const IconRefresh = ({ spin }) => (
  <svg className={spin ? 'm-spin' : ''} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"></path><path d="M21 3v5h-5"></path></svg>
);
const IconOpen = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 3h6v6"></path><path d="M10 14 21 3"></path><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path></svg>
);
const IconBack = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>
);
const IconDash = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1"></rect><rect x="14" y="3" width="7" height="5" rx="1"></rect><rect x="14" y="12" width="7" height="9" rx="1"></rect><rect x="3" y="16" width="7" height="5" rx="1"></rect></svg>
);
const IconGrid = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="3" y="14" width="7" height="7" rx="1"></rect><rect x="14" y="14" width="7" height="7" rx="1"></rect></svg>
);
const IconSearch = ({ size = 24, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m21 21-4.3-4.3"></path></svg>
);
const IconAdmin = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3z"></path><circle cx="12" cy="10" r="2.5"></circle><path d="M8.5 16a4 4 0 0 1 7 0"></path></svg>
);
const IconGlobe = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18"></path><path d="M12 3a14 14 0 0 1 0 18"></path><path d="M12 3a14 14 0 0 0 0 18"></path></svg>
);

function EditorBtn({ href, label = true, mini = false }) {
  const inner = <><span className="m-a">A</span>{label && 'Editor'}</>;
  if (!href) {
    return <button type="button" className={mini ? 'm-mini' : 'ed'} aria-label="Buka di editor Agora Vada" onClick={() => alert('Alamat editor belum diatur.')}>{inner}</button>;
  }
  return <a href={href} className={mini ? 'm-mini' : 'ed'} aria-label="Buka di editor Agora Vada">{inner}</a>;
}

// Kartu isu: dipakai di Dashboard (dengan label topik & badge) dan di halaman topik.
// Kalau isu punya lebih dari 1 berita, tombol "N berita" membuka daftar semuanya.
function IsuCard({ c, kategoriAktif, showBadges = true, expanded, onToggle, editorHref }) {
  const badges = [];
  if (showBadges) {
    if (c.kategori === 'hot') badges.push('hot');
    if (c.kategori === 'potensi') badges.push('potensi');
    if (c.sentiment === 'positif') badges.push('positif');
    if (c.isKutipan) badges.push('kutipan');
    badges.sort((a, b) => (a === kategoriAktif ? -1 : b === kategoriAktif ? 1 : 0));
  }
  const lainnya = c.isCluster ? c.headlines.filter(h => h.url !== c.mainUrl) : [];
  return (
    <article className={`m-card${showBadges && c.kategori === 'hot' ? ' hot' : ''}`}>
      <div className="m-card-in">
        <div className="m-meta">{c.topicTitle && <b>{c.topicIcon} {c.topicTitle}</b>}{c.topicTitle ? ' · ' : ''}{c.source} · {c.time}</div>
        <div className="m-judul">{c.title}</div>
        {showBadges && (
          <div className="m-badges">
            {badges.map(k => <span key={k} className="m-badge" style={{ color: BADGE[k].color, borderColor: BADGE[k].border }}>{BADGE[k].text}</span>)}
            <span className="m-badge">{c.sourceCount} media</span>
          </div>
        )}
      </div>
      <div className="m-acts">
        <a href={c.mainUrl} target="_blank" rel="noopener noreferrer"><IconOpen />Buka</a>
        <EditorBtn href={editorHref(c.mainUrl, c.title, c.domain)} />
        {c.isCluster
          ? <button type="button" className={expanded ? 'open' : ''} onClick={onToggle} aria-expanded={!!expanded}>{expanded ? 'Tutup ▴' : `${c.count} berita ▾`}</button>
          : <span className="off">1 berita</span>}
      </div>
      {c.isCluster && expanded && (
        <div className="m-sub">
          <div className="m-sub-cap">{lainnya.length} berita lain dari {c.sourceCount} media</div>
          {lainnya.map(h => (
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
        <div className="m-judul">{parts ? <>{parts[0]}<mark>{parts[1]}</mark>{parts[2]}</> : h.title}</div>
      </div>
      <div className="m-acts" style={{ '--cols': 2 }}>
        <a href={h.url} target="_blank" rel="noopener noreferrer"><IconOpen />Buka</a>
        <EditorBtn href={editorHref(h.url, h.title, h.domain)} />
      </div>
    </article>
  );
}

export default function RadarMobile({ topics, allTopic, trendTimeFilter, setTrendTimeFilter, loading, fetchError, lastSync, onRefresh, editorHref, isAdmin = false }) {
  const [tab, setTab] = useState('dashboard');
  const [kategori, setKategori] = useState('hot');
  const [openTopicId, setOpenTopicId] = useState(null);
  const [gabung, setGabung] = useState(true);
  const [expanded, setExpanded] = useState({});
  const [q, setQ] = useState('');
  const [recent, setRecent] = useState([]);
  const [gn, setGn] = useState({ q: '', loading: false, error: '', items: null });

  // Ingat posisi terakhir (mis. setelah tap A lalu kembali dari editor)
  useEffect(() => {
    const t = load('session', 'radar-tab', 'dashboard');
    setTab(t === 'admin' && !isAdmin ? 'dashboard' : t);
    setKategori(load('session', 'radar-kategori', 'hot'));
    setOpenTopicId(load('session', 'radar-topik', null));
    setRecent(load('local', 'radar-recent', []));
  }, []);
  useEffect(() => { save('session', 'radar-tab', tab); }, [tab]);
  useEffect(() => { save('session', 'radar-kategori', kategori); }, [kategori]);
  useEffect(() => { save('session', 'radar-topik', openTopicId); }, [openTopicId]);

  // Tombol "kembali" Android menutup halaman topik, bukan keluar aplikasi
  useEffect(() => {
    const onPop = () => setOpenTopicId(null);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const toTop = () => { try { window.scrollTo(0, 0); } catch {} };
  const gantiTab = (t) => { setTab(t); setExpanded({}); toTop(); };
  const bukaTopik = (id) => {
    setOpenTopicId(id); setExpanded({}); toTop();
    try { window.history.pushState({ radarTopik: id }, ''); } catch {}
  };
  const tutupTopik = () => {
    try { if (window.history.state?.radarTopik) { window.history.back(); return; } } catch {}
    setOpenTopicId(null);
  };
  const toggle = (id) => setExpanded(prev => ({ ...prev, [id]: !prev[id] }));

  const feed = useMemo(() => {
    const list = pilihKategori(allTopic?.analyzed || [], kategori);
    const byHeat = kategori === 'hot' || kategori === 'potensi';
    return [...list].sort((a, b) => byHeat ? (b.heat - a.heat) || (a.minutesAgo - b.minutesAgo) : a.minutesAgo - b.minutesAgo).slice(0, 60);
  }, [allTopic, kategori]);

  const openTopic = useMemo(() => (topics || []).find(t => t.id === openTopicId) || null, [topics, openTopicId]);
  const detailList = useMemo(() => {
    if (!openTopic) return [];
    const list = [...(openTopic.analyzed || [])].sort((a, b) => a.minutesAgo - b.minutesAgo);
    if (gabung) return list;
    return list.flatMap(c => c.headlines.map(h => ({
      ...c, id: `single-${h.id}`, isCluster: false, count: 1, title: h.title, mainUrl: h.url,
      time: h.time, minutesAgo: h.minutesAgo, source: h.source, domain: h.domain, headlines: [h],
    }))).sort((a, b) => a.minutesAgo - b.minutesAgo);
  }, [openTopic, gabung]);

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
  const kat = KATEGORI.find(k => k.key === kategori) || KATEGORI[0];

  // ---------- Halaman topik (layar penuh) ----------
  if (openTopicId && (openTopic || loading)) {
    const total = openTopic?.headlines?.length || 0;
    return (
      <div className="m-root full">
        <style>{CSS}</style>
        <header className="m-detail-head">
          <div className="m-detail-row">
            <button type="button" className="m-icon-btn" onClick={tutupTopik} aria-label="Kembali ke daftar topik"><IconBack /></button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h1 className="m-detail-t"><span style={{ fontSize: '24px' }}>{openTopic?.icon}</span>{openTopic?.title || 'Memuat…'}</h1>
              <div className="m-detail-s">{total} berita · {openTopic?.analyzed?.length || 0} isu · {trendTimeFilter}</div>
            </div>
          </div>
          <button type="button" className="m-toggle" aria-pressed={gabung} onClick={() => { setGabung(!gabung); setExpanded({}); }}>
            {gabung ? '✓ Gabung berita mirip' : 'Tampilkan per berita'}
          </button>
        </header>
        <div className="m-body" style={{ paddingTop: '14px' }}>
          {detailList.length === 0 && <div className="m-empty">{loading ? 'Mengambil berita terbaru…' : `Belum ada berita dalam ${trendTimeFilter}.`}</div>}
          {detailList.map(c => (
            <IsuCard key={c.id} c={c} showBadges={false} expanded={expanded[c.id]} onToggle={() => toggle(c.id)} editorHref={editorHref} />
          ))}
        </div>
      </div>
    );
  }

  const header = (
    <header className="m-head">
      <div className="m-brand">
        <img src="/logo.png" alt="" width={48} height={48} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="m-title">Monitoring Isu Publik</h1>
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
            <button key={k.key} type="button" className="m-stat" aria-pressed={kategori === k.key}
              aria-label={`${k.title}: ${allTopic?.counts?.[k.key] ?? 0} isu`} title={k.title}
              onClick={() => { setKategori(k.key); setExpanded({}); }}>
              <span className="i" aria-hidden="true">{k.icon}</span>
              <span className="n" aria-hidden="true">{allTopic?.counts?.[k.key] ?? 0}</span>
            </button>
          ))}
        </div>
      )}
    </header>
  );

  return (
    <div className="m-root">
      <style>{CSS}</style>

      {tab !== 'cari' && tab !== 'admin' && header}

      {fetchError && !loading && tab !== 'cari' && tab !== 'admin' && (
        <div style={{ padding: '0 16px 10px' }}><div className="m-banner">Data radar tidak bisa diambil. Tekan tombol perbarui di kanan atas.</div></div>
      )}

      {tab === 'dashboard' && (
        <div className="m-body">
          <div className="m-label">{kat.icon} {kat.title} · dari semua topik</div>
          {feed.length === 0 && (
            <div className="m-empty">{loading ? 'Mengambil berita terbaru…' : `Belum ada isu ${kat.title} dalam ${trendTimeFilter}. Coba rentang waktu yang lebih panjang.`}</div>
          )}
          {feed.map(c => (
            <IsuCard key={c.id} c={c} kategoriAktif={kategori} expanded={expanded[c.id]} onToggle={() => toggle(c.id)} editorHref={editorHref} />
          ))}
        </div>
      )}

      {tab === 'topik' && (
        <div className="m-grid">
          {(topics || []).length === 0 && <div className="m-empty">{loading ? 'Mengambil berita terbaru…' : 'Belum ada data.'}</div>}
          {(topics || []).map(tp => {
            const total = tp.headlines?.length || 0;
            return (
              <button key={tp.id} type="button" className={`m-tile${tp.error ? ' err' : ''}${total === 0 ? ' zero' : ''}`} disabled={total === 0}
                onClick={() => bukaTopik(tp.id)} aria-label={`${tp.title}: ${tp.error ? 'gagal ambil data' : total + ' berita'}`}>
                <span className="ic" aria-hidden="true">{tp.icon}</span>
                <span className="nm">{tp.title}</span>
                <span className="ct" aria-hidden="true">{tp.error ? '!' : total}</span>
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
              <IconSearch size={20} color="#8b949e" />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ketik tokoh, isu, atau kata…" aria-label="Kata kunci" enterKeyHint="search" autoComplete="off" />
              {q && <button type="button" className="m-x" aria-label="Hapus" onClick={() => setQ('')}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>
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

      {tab === 'admin' && isAdmin && (
        <>
          <header className="m-head">
            <h1 className="m-title">Admin</h1>
          </header>
          <div className="m-body"><AdminTab /></div>
        </>
      )}

      <nav className={`m-nav${isAdmin ? ' adm' : ''}`} aria-label="Navigasi utama">
        <button type="button" aria-current={tab === 'dashboard' ? 'page' : undefined} onClick={() => gantiTab('dashboard')}><IconDash />Dashboard</button>
        <button type="button" aria-current={tab === 'topik' ? 'page' : undefined} onClick={() => gantiTab('topik')}><IconGrid />Topik</button>
        <button type="button" aria-current={tab === 'cari' ? 'page' : undefined} onClick={() => gantiTab('cari')}><IconSearch />Cari</button>
        {isAdmin && <button type="button" aria-current={tab === 'admin' ? 'page' : undefined} onClick={() => gantiTab('admin')}><IconAdmin />Admin</button>}
      </nav>
    </div>
  );
}
