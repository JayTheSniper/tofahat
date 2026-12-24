import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Site } from '@/components/site';

export const viewport: Viewport = {width:'device-width',initialScale:1,maximumScale:1,userScalable:false,viewportFit:'cover'};

export const metadata: Metadata = {
  title: 'SBOBA | سبوبة',
  description: 'سبوبة · أرخص صفقة في السوق بضمان الاستلام OTP ⚡',
  metadataBase: new URL('https://sboba.com'),
  alternates: {canonical: '/'},
  applicationName: 'SBOBA',
  icons: {
    icon: [{ url: '/brand/app-icon-yellow.png?v=6', type: 'image/png' }],
    shortcut: [{ url: '/brand/app-icon-yellow.png?v=6', type: 'image/png' }],
    apple: [{ url: '/brand/app-icon-yellow.png?v=6', type: 'image/png' }],
  },
  openGraph: { title: 'SBOBA | سبوبة', description: 'سبوبة · أرخص صفقة في السوق بضمان الاستلام OTP ⚡', url: 'https://sboba.com', siteName: 'SBOBA', images: ['https://sboba.com/brand/app-icon-yellow.png'], locale: 'ar_EG', type: 'website' },
  twitter: { card: 'summary_large_image', title: 'SBOBA | سبوبة', description: 'سبوبة · أرخص صفقة في السوق بضمان الاستلام OTP ⚡', images: ['https://sboba.com/brand/app-icon-yellow.png'] },
  appleWebApp: { capable: true, title: 'SBOBA', statusBarStyle: 'default' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl" suppressHydrationWarning><head>
    <script dangerouslySetInnerHTML={{__html:"try{var m=localStorage.getItem('tofahat-appearance');document.documentElement.dataset.theme=m==='dark'||(m!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'}catch(e){}"}}/>
  </head><body><Site>{children}</Site></body></html>;
}
