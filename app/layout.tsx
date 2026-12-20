import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Site } from '@/components/site';

export const viewport: Viewport = {width:'device-width',initialScale:1,viewportFit:'cover'};

export const metadata: Metadata = {
  title: 'Fomodeal | فوموديل',
  description: 'An Arabic-first marketplace for pre-owned devices.',
  applicationName: 'Fomodeal',
  icons: { apple: '/apple-touch-icon.png', icon: '/icon-192.png' },
  appleWebApp: { capable: true, title: 'Fomodeal', statusBarStyle: 'default' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body><Site>{children}</Site></body></html>;
}
