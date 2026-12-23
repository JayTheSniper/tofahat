import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Site } from '@/components/site';

export const viewport: Viewport = {width:'device-width',initialScale:1,viewportFit:'cover'};

export const metadata: Metadata = {
  title: 'FOMODEAL | فوموديل',
  description: 'Live auctions, seller videos and verified marketplace deals from FomoDeal.',
  metadataBase: new URL('https://fomodeal.com'),
  alternates: {canonical: '/'},
  applicationName: 'FOMODEAL',
  icons: { apple: '/apple-touch-icon.png', icon: '/icon-192.png' },
  appleWebApp: { capable: true, title: 'FOMODEAL', statusBarStyle: 'default' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl" suppressHydrationWarning><head>
    <script dangerouslySetInnerHTML={{__html:"try{var m=localStorage.getItem('tofahat-appearance');document.documentElement.dataset.theme=m==='dark'||(m!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'}catch(e){}"}}/>
  </head><body><Site>{children}</Site></body></html>;
}
