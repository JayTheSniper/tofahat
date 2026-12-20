'use client';
import Link from 'next/link';
import { BrandLogo } from './brand-art';
import { createContext, useContext, useEffect, useState, Suspense } from 'react';
import { Radar, ScanLine, Gift, Wallet } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { words, type Locale } from '@/lib/market';
import { Appearance } from './appearance';
import { MascotGuide } from './mascot-guide';

const LocaleContext = createContext<Locale>('ar');
export function useLocale() { return useContext(LocaleContext); }
export function Site({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>('ar');
  const w = words[locale];
  useEffect(() => {
    const saved = localStorage.getItem('tofahat-locale');
    if (saved === 'en' || saved === 'ar') queueMicrotask(()=>setLocale(saved));
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);
  function toggle() {
    const next = locale === 'ar' ? 'en' : 'ar';
    setLocale(next);
    localStorage.setItem('tofahat-locale', next);
  }
  const tabs = [
    { href: '/', label: w.market, Icon: Radar },
    { href: '/inspection', label: w.inspection, Icon: ScanLine },
    { href: '/rewards', label: w.rewards, Icon: Gift },
    { href: '/wallet', label: w.wallet, Icon: Wallet },
  ];
  return <LocaleContext.Provider value={locale}>
    <div className="shell">
      <header className="header">
        <Link href="/" className="brand" aria-label={w.brand}><BrandLogo/></Link>
        <div className="header-tools"><Appearance /><Link className="pill" href="/account">{locale==='ar'?'حسابي':'Account'}</Link><button className="pill" onClick={toggle} aria-label={locale === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}>{locale === 'ar' ? 'EN' : 'العربية'}</button></div>
      </header>
      {children}
      <footer><Link href="/auctions">{locale==='ar'?'المزادات':'Auctions'}</Link><Link href="/offers">{locale==='ar'?'العروض':'Offers'}</Link><Link href="/terms">{w.terms}</Link><Link href="/privacy">{w.privacy}</Link><Link href="/refund-policy">{w.refund}</Link><Link href="/admin">{w.admin}</Link></footer>
    </div>
    <Suspense fallback={null}><Dock tabs={tabs} label={w.market} /></Suspense>
    <Suspense fallback={null}><GuideVisibility/></Suspense>
  </LocaleContext.Provider>;
}

function Dock({tabs,label}: {tabs:{href:string;label:string;Icon:typeof Radar}[];label:string}) {
  const path=usePathname();
  return <nav className="dock" aria-label={label}>{tabs.map(({href,label,Icon}) =>
      <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}><Icon size={20} aria-hidden="true" />{label}</Link>
    )}</nav>;
}

function GuideVisibility(){
 const path=usePathname();
 return path==='/'?null:<MascotGuide/>;
}
