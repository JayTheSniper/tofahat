import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://tofahat.com'),
  title: { default: 'تفاحات | Tofahat', template: '%s | تفاحات' },
  description: 'سوق الأجهزة والملحقات — تصفّح الإعلانات واستكشف خيارات البيع والشراء.',
  applicationName: 'Tofahat',
  openGraph: { title: 'تفاحات | Tofahat', description: 'سوق الأجهزة والملحقات', url: 'https://tofahat.com', siteName: 'Tofahat', locale: 'ar_EG', type: 'website' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
