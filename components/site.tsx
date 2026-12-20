'use client';
import Link from 'next/link';
import { BrandLogo } from './brand-art';
import { createContext, useContext, useEffect, useState, Suspense } from 'react';
import { words, type Locale } from '@/lib/market';
import { FomoAgent } from './fomo-agent';
import { MascotProvider } from './mascot-motion';
import { RegionalProvider, RegionalTrigger } from './regional-settings';
import { ReferralCapture } from './referral-capture';
import { ActionSheetProvider, SheetButton } from './action-sheet';
import { MarketNotifications } from './market-notifications';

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
  useEffect(()=>{
    const media=window.matchMedia('(prefers-color-scheme: dark)');
    function apply(){
      const mode=localStorage.getItem('tofahat-appearance')||'system',hour=new Date().getHours();
      document.documentElement.dataset.theme=(mode==='dark'||(mode==='system'&&media.matches)||(mode==='auto'&&(hour<7||hour>=19)))?'dark':'light';
    }
    apply();media.addEventListener('change',apply);window.addEventListener('tofahat-theme',apply);
    const timer=window.setInterval(apply,60000);
    return ()=>{media.removeEventListener('change',apply);window.removeEventListener('tofahat-theme',apply);clearInterval(timer);};
  },[]);
  function toggle() {
    const next = locale === 'ar' ? 'en' : 'ar';
    setLocale(next);
    localStorage.setItem('tofahat-locale', next);
  }
  return <LocaleContext.Provider value={locale}>
    <MascotProvider><RegionalProvider ar={locale==='ar'}><ActionSheetProvider ar={locale==='ar'}><Suspense fallback={null}><ReferralCapture/></Suspense><div className="shell">
      <header className="header">
        <Link href="/" className="brand" aria-label={locale==='ar'?'فومو ديل':'FomoDeal'}><BrandLogo/></Link>
        <div className="header-tools"><RegionalTrigger ar={locale==='ar'}/><MarketNotifications/><SheetButton className="pill" kind="account">{locale==='ar'?'حسابي':'Account'}</SheetButton><button className="pill" onClick={toggle} aria-label={locale === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}>{locale === 'ar' ? 'EN' : 'العربية'}</button></div>
      </header>
      {children}
      <footer><Link href="/auctions">{locale==='ar'?'المزادات':'Auctions'}</Link><Link href="/offers">{locale==='ar'?'العروض':'Offers'}</Link><Link href="/terms">{w.terms}</Link><Link href="/privacy">{w.privacy}</Link><Link href="/refund-policy">{w.refund}</Link><Link href="/admin">{w.admin}</Link></footer>
    </div>
    <Suspense fallback={null}><FomoAgent/></Suspense></ActionSheetProvider></RegionalProvider></MascotProvider>
  </LocaleContext.Provider>;
}
