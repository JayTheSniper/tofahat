import type { Metadata } from 'next';
import './globals.css';
import { Site } from '@/components/site';

export const metadata: Metadata = {
  title: 'Tofahat | تفاحات',
  description: 'An Arabic-first marketplace for pre-owned devices.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body><Site>{children}</Site></body></html>;
}
