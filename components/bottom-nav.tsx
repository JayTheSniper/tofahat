'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, Home, Plus, Search, UserRound } from 'lucide-react';
import type { Locale } from '@/lib/market';

export function BottomNav({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const ar = locale === 'ar';
  return <nav className="sboba-bottom-nav" aria-label={ar ? 'التنقل الرئيسي' : 'Main navigation'} dir={ar ? 'rtl' : 'ltr'}>
    <Link href="/" aria-current={pathname === '/' ? 'page' : undefined}><Home size={20}/><span>{ar ? 'الرئيسية' : 'Home'}</span></Link>
    <Link href="/market" aria-current={pathname === '/market' || pathname.startsWith('/category/') ? 'page' : undefined}><Search size={20}/><span>{ar ? 'الأقسام' : 'Categories'}</span></Link>
    <Link className="sboba-bottom-sell" href="/merchants" aria-current={pathname === '/merchants' ? 'page' : undefined}><Plus size={20}/><span>{ar ? 'بيع +' : 'Sell +'}</span></Link>
    <Link href="/drops" aria-current={pathname === '/drops' ? 'page' : undefined}><Activity size={20}/><span>{ar ? 'النشاط' : 'Activity'}</span></Link>
    <Link href="/wallet" aria-current={pathname === '/wallet' ? 'page' : undefined}><UserRound size={20}/><span>{ar ? 'حسابي' : 'Account'}</span></Link>
    <style jsx global>{`.sboba-bottom-nav{grid-template-columns:repeat(5,minmax(0,1fr))}`}</style>
  </nav>;
}
