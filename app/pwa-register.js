"use client";
import { useEffect } from 'react';

// Mendaftarkan service worker supaya Chrome mau meng-install Radar sebagai aplikasi.
// Tidak menampilkan apa pun di halaman.
export default function PwaRegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}
