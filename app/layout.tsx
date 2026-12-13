import type { Metadata, Viewport } from 'next';
import './globals.css';
import { StoreProvider } from '@/lib/store';
import { ToastProvider } from '@/components/Toast';

export const metadata: Metadata = {
  title: 'TruckTrack',
  description: 'Dispatch and delivery tracking for regional carriers.',
  icons: { icon: '/mark.svg' },
  other: {
    'claude:search':
      'TruckTrack demo app for a regional delivery carrier: a customer LINE-style order chat, an HQ dispatch dashboard with routes, orders and drivers, and a mobile driver app with clock in, route map and parcel scanning. Cobalt and lime brand, working forms and buttons with sample data.',
  },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#1f4fe0' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@700&family=IBM+Plex+Mono:wght@500;600&family=IBM+Plex+Sans:wght@400;600&family=IBM+Plex+Sans+JP:wght@400;600&display=swap"
        />
      </head>
      <body>
        <StoreProvider>
          <ToastProvider>{children}</ToastProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
