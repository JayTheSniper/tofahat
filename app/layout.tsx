import type { Metadata } from 'next';
import './globals.css';
import { Site } from '@/components/site';

export const metadata: Metadata = {
  title: 'Tofahat | تفاحات',
  description: 'An Arabic-first marketplace for pre-owned devices.',
  applicationName: 'Tofahat',
  icons: { apple: '/apple-touch-icon.png', icon: '/icon-192.png' },
  appleWebApp: { capable: true, title: 'Tofahat', statusBarStyle: 'default' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body><Site>{children}</Site></body></html>;
}
