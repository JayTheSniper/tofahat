import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'تفاحات | Tofahat',
  description: 'سوق الأجهزة والملحقات في مصر | Egypt devices marketplace',
};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="ar" dir="rtl" className="h-full antialiased"><body className="min-h-full">{children}</body></html>;
}
