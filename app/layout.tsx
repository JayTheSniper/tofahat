import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/baloo-bhaijaan-2';
import './globals.css';
import { Site } from '@/components/site';

export const viewport: Viewport = {width:'device-width',initialScale:1,viewportFit:'cover'};

export const metadata: Metadata = {
  title: 'Fomo Deal | فومو ديل',
  description: 'An Arabic-first marketplace for pre-owned devices.',
  applicationName: 'Fomo Deal',
  icons: { icon: '/fomo-brand/mark.svg' },
  appleWebApp: { capable: true, title: 'Fomo Deal', statusBarStyle: 'default' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body><Site>{children}</Site></body></html>;
}
