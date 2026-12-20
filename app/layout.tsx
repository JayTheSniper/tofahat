import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/baloo-bhaijaan-2';
import './globals.css';
import { Site } from '@/components/site';

export const viewport: Viewport = {width:'device-width',initialScale:1,viewportFit:'cover'};

export const metadata: Metadata = {
  title: 'FOMODEAL | فومو',
  description: 'An Arabic-first marketplace for pre-owned devices.',
  applicationName: 'FOMODEAL',
  icons: { icon: '/fomo-brand/mark.svg' },
  appleWebApp: { capable: true, title: 'FOMODEAL', statusBarStyle: 'default' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body><Site>{children}</Site></body></html>;
}
