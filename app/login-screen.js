"use client";
import React, { useState } from 'react';

// Layar masuk Monitoring Isu Publik (HP & laptop)
const CSS = `
.lg-root { min-height: 100dvh; background: #0a0a0f; color: #e6edf3; display: flex; flex-direction: column; align-items: center; padding: 0 24px; font-family: 'Geist', system-ui, -apple-system, 'Segoe UI', sans-serif; }
.lg-root * { box-sizing: border-box; }
.lg-main { flex: 1; width: 100%; max-width: 400px; display: flex; flex-direction: column; justify-content: center; gap: 32px; padding: 40px 0; }
.lg-brand { display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; }
.lg-brand img { width: 112px; height: 112px; }
.lg-brand h1 { margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -0.02em; }
.lg-brand p { margin: 6px 0 0; font-size: 15px; color: #8b949e; }
.lg-form { display: flex; flex-direction: column; gap: 16px; }
.lg-field { display: flex; flex-direction: column; gap: 8px; }
.lg-field > span { font-size: 14px; font-weight: 600; color: #c9d1d9; }
.lg-input { height: 54px; border-radius: 14px; border: 1px solid #252b35; background: #12161d; display: flex; align-items: center; padding: 0 6px 0 16px; }
.lg-input:focus-within { border-color: #58a6ff; box-shadow: 0 0 0 1px #58a6ff; }
.lg-input.err { border-color: #f87171; }
.lg-input input { flex: 1; min-width: 0; height: 100%; border: none; outline: none; box-shadow: none; background: transparent; color: #e6edf3; font: 500 17px 'Geist', system-ui, sans-serif; border-radius: 0; -webkit-appearance: none; appearance: none; padding: 0; margin: 0; }
.lg-input input:focus, .lg-input input:focus-visible { outline: none; box-shadow: none; }
.lg-input input:-webkit-autofill, .lg-input input:-webkit-autofill:hover, .lg-input input:-webkit-autofill:focus, .lg-input input:-webkit-autofill:active {
  -webkit-text-fill-color: #e6edf3; caret-color: #e6edf3; -webkit-box-shadow: 0 0 0 1000px #12161d inset; box-shadow: 0 0 0 1000px #12161d inset; transition: background-color 9999s ease-out 0s;
}
.lg-input input::placeholder { color: #6e7681; }
.lg-eye { width: 44px; height: 44px; border: none; background: transparent; color: #8b949e; display: flex; align-items: center; justify-content: center; padding: 0; cursor: pointer; border-radius: 10px; }
.lg-check { display: flex; align-items: center; gap: 12px; min-height: 44px; cursor: pointer; font-size: 15px; color: #c9d1d9; }
.lg-check input { width: 22px; height: 22px; accent-color: #58a6ff; margin: 0; }
.lg-btn { height: 56px; border-radius: 16px; border: none; background: #e6edf3; color: #000; font: 800 17px 'Geist', system-ui, sans-serif; cursor: pointer; margin-top: 4px; }
.lg-btn:disabled { opacity: 0.6; cursor: default; }
.lg-alert { display: flex; gap: 10px; align-items: flex-start; padding: 14px 16px; border-radius: 14px; border: 1px solid #7f1d1d; background: rgba(127,29,29,0.25); color: #fca5a5; font-size: 15px; line-height: 1.45; }
.lg-foot { padding: 0 0 32px; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 13px; color: #6e7681; text-align: center; }
.lg-kick { display: flex; flex-direction: column; align-items: center; gap: 24px; text-align: center; }
.lg-kick-ic { width: 96px; height: 96px; border-radius: 28px; background: rgba(250,204,21,0.10); border: 1px solid #854d0e; display: flex; align-items: center; justify-content: center; color: #fde047; }
.lg-kick h1 { margin: 0; font-size: 26px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.2; }
.lg-kick p { margin: 0; font-size: 16px; color: #a3acb7; line-height: 1.5; }
.lg-kick .sm { font-size: 13px; color: #6e7681; }
.lg-btn:focus-visible, .lg-eye:focus-visible, .lg-check input:focus-visible { outline: 2px solid #58a6ff; outline-offset: 2px; }
`;

const IconEye = ({ off }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>
    {off && <path d="M3 3l18 18"></path>}
  </svg>
);

export default function LoginScreen({ kicked = false, kickedUser = '', onSuccess }) {
  const [showKick, setShowKick] = useState(kicked);
  const [username, setUsername] = useState(kickedUser || '');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) { setError('Isi username dan kode akses dulu.'); return; }
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, remember }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) { setPassword(''); onSuccess?.(data.user, data.role); return; }
      setError(data.error || 'Gagal masuk. Coba lagi.');
      setPassword('');
    } catch {
      setError('Tidak bisa terhubung ke server. Cek koneksi lalu coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  if (showKick) {
    return (
      <div className="lg-root">
        <style>{CSS}</style>
        <div className="lg-main">
          <div className="lg-kick">
            <div className="lg-kick-ic">
              <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2"></rect><path d="M11 18h2"></path></svg>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h1>Akun dipakai di<br />perangkat lain</h1>
              <p>Akun {kickedUser ? <b style={{ color: '#e6edf3' }}>{kickedUser}</b> : 'ini'} baru saja masuk dari perangkat lain, jadi sesi di perangkat ini dihentikan.</p>
            </div>
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '8px' }}>
              <button type="button" className="lg-btn" onClick={() => setShowKick(false)}>Masuk lagi di perangkat ini</button>
              <p className="sm">Kalau masuk lagi di sini, perangkat yang lain otomatis keluar.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="lg-root">
      <style>{CSS}</style>
      <main className="lg-main">
        <div className="lg-brand">
          <img src="/logo.png" alt="" width={112} height={112} />
          <div>
            <h1>Monitoring Isu Publik</h1>
            <p>Masuk untuk melihat radar isu</p>
          </div>
        </div>

        <form className="lg-form" onSubmit={submit} noValidate>
          {error && (
            <div className="lg-alert" role="alert">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }}><circle cx="12" cy="12" r="9"></circle><path d="M12 8v5"></path><path d="M12 16h.01"></path></svg>
              <span>{error}</span>
            </div>
          )}
          <label className="lg-field">
            <span>Username</span>
            <span className="lg-input">
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Username" />
            </span>
          </label>
          <label className="lg-field">
            <span>Kode akses</span>
            <span className={`lg-input${error ? ' err' : ''}`}>
              <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="Masukkan kode akses" />
              <button type="button" className="lg-eye" onClick={() => setShow(!show)} aria-label={show ? 'Sembunyikan kode' : 'Tampilkan kode'}><IconEye off={show} /></button>
            </span>
          </label>
          <label className="lg-check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Ingat saya di perangkat ini
          </label>
          <button type="submit" className="lg-btn" disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
        </form>
      </main>
      <div className="lg-foot">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg>
        Satu akun hanya aktif di satu perangkat
      </div>
    </div>
  );
}
