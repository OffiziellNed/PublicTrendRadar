import './globals.css';
import type { Metadata, Viewport } from 'next';
import PwaRegister from './pwa-register';

export const metadata: Metadata = {
  title: 'Monitoring Isu Publik',
  description: 'Monitoring isu publik terupdate',
  applicationName: 'Monitoring Isu Publik',
  appleWebApp: { capable: true, title: 'Isu Publik', statusBarStyle: 'black-translucent' },
  icons: {
    icon: [
      { url: '/icons/favicon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0a0a0f',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body>
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
