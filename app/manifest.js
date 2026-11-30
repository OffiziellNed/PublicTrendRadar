// Identitas aplikasi: otomatis tersedia di /manifest.webmanifest
export default function manifest() {
  return {
    id: '/',
    name: 'Monitoring Isu Publik',
    short_name: 'Isu Publik',
    description: 'Monitoring isu publik terupdate',
    lang: 'id',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#141414', // sama dengan latar ikon
    theme_color: '#0a0a0f',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
