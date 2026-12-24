'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Search, Plus, Wallet } from 'lucide-react';
import type { Locale } from '@/lib/market';

export function BottomNav({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const ar = locale === 'ar';
  return <nav className="sboba-bottom-nav" aria-label={ar ? 'التنقل الرئيسي' : 'Main navigation'} dir={ar ? 'rtl' : 'ltr'}>
    <Link href="/" aria-current={pathname === '/' ? 'page' : undefined}><Home size={20}/><span>{ar ? 'الرئيسية' : 'Home'}</span></Link>
    <Link href="/market" aria-current={pathname === '/market' || pathname.startsWith('/category/') ? 'page' : undefined}><Search size={20}/><span>{ar ? 'تصفح' : 'Browse'}</span></Link>
    <Link className="sboba-bottom-sell" href="/merchants" aria-current={pathname === '/merchants' ? 'page' : undefined}><Plus size={19}/><span>{ar ? 'بيع +' : 'Sell +'}</span></Link>
    <Link href="/wallet" aria-current={pathname === '/wallet' ? 'page' : undefined}><Wallet size={20}/><span>{ar ? 'حسابي' : 'Account'}</span></Link>
  </nav>;
}
