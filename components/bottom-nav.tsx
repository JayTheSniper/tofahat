'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { MouseEvent } from 'react';
import { Activity, Home, Plus, Search, UserRound } from 'lucide-react';
import type { Locale } from '@/lib/market';

export function BottomNav({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const router = useRouter();
  const ar = locale === 'ar';
  function navigate(event: MouseEvent<HTMLAnchorElement>, href: string, active: boolean) {
    document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(dialog => dialog.close());
    if (!active) return;
    event.preventDefault();
    if (pathname !== href) router.push(href);
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  const tabs = [
    { href: '/', label: ar ? 'الرئيسية' : 'Home', icon: Home, active: pathname === '/' },
    { href: '/market', label: ar ? 'الأقسام' : 'Categories', icon: Search, active: pathname === '/market' || pathname.startsWith('/category/') },
    { href: '/merchants', label: ar ? 'بيع +' : 'Sell +', icon: Plus, active: pathname === '/merchants' || pathname === '/sell' },
    { href: '/drops', label: ar ? 'النشاط' : 'Activity', icon: Activity, active: pathname === '/drops' },
    { href: '/wallet', label: ar ? 'حسابي' : 'Account', icon: UserRound, active: pathname === '/wallet' || pathname === '/profile' },
  ];
  return <nav className="sboba-bottom-nav" aria-label={ar ? 'التنقل الرئيسي' : 'Main navigation'} dir={ar ? 'rtl' : 'ltr'}>
    {tabs.map(({ href, label, icon: Icon, active }) => <Link key={href} href={href} className={href === '/merchants' ? 'sboba-bottom-sell' : undefined} aria-current={active ? 'page' : undefined} onClick={event => navigate(event, href, active)}>
      <Icon size={20}/><span>{label}</span>
    </Link>)}
    <style jsx global>{`
      .sboba-bottom-nav{grid-template-columns:repeat(5,minmax(0,1fr));margin-bottom:8px;padding-bottom:calc(6px + env(safe-area-inset-bottom,0px))}
      .sboba-bottom-nav>a[aria-current=page]{background:#ffd600;color:#111}
      @media(min-width:901px){.sboba-bottom-nav{display:none}}
    `}</style>
  </nav>;
}
