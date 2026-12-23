import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Site } from '@/components/site';

export const viewport: Viewport = {width:'device-width',initialScale:1,maximumScale:1,userScalable:false,viewportFit:'cover'};

export const metadata: Metadata = {
  title: 'FOMODEAL | فوموديل',
  description: 'Live market, seller videos and verified marketplace deals from FomoDeal.',
  metadataBase: new URL('https://fomodeal.com'),
  alternates: {canonical: '/'},
  applicationName: 'FOMODEAL',
  icons: { apple: '/apple-icon.png', icon: '/icon.png', shortcut: '/favicon.ico' },
  openGraph: { title: 'FOMODEAL | فوموديل', description: 'Live market, seller videos and verified marketplace deals from FomoDeal.', url: 'https://fomodeal.com', siteName: 'FomoDeal', images: ['https://fomodeal.com/brand/fomodeal-bell.png?v=2'], locale: 'ar_EG', type: 'website' },
  twitter: { card: 'summary_large_image', title: 'FOMODEAL | فوموديل', description: 'Live market, seller videos and verified marketplace deals from FomoDeal.', images: ['https://fomodeal.com/brand/fomodeal-bell.png?v=2'] },
  appleWebApp: { capable: true, title: 'FOMODEAL', statusBarStyle: 'default' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl" suppressHydrationWarning><head>
    <script dangerouslySetInnerHTML={{__html:"try{var m=localStorage.getItem('tofahat-appearance');document.documentElement.dataset.theme=m==='dark'||(m!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'}catch(e){}"}}/>
  </head><body><Site>{children}</Site></body></html>;
}
