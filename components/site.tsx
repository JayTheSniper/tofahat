'use client';
import Link from 'next/link';
import { BrandLogo } from './brand-art';
import { createContext, useContext, useEffect, useState, Suspense } from 'react';
import { usePathname } from 'next/navigation';
import { words, type Locale } from '@/lib/market';
import { MascotGuide } from './mascot-guide';
import { MarketNotifications } from './market-notifications';
import { SocialShare } from './social-share';
import { StudioWelcome } from './studio-welcome';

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
    <div className="shell">
      <header className="header">
        <Link href="/" className="brand" aria-label={w.brand}><BrandLogo/></Link>
        <div className="header-tools"><MarketNotifications/><Link className="pill" href="/account">{locale==='ar'?'حسابي':'Account'}</Link><button className="pill" onClick={toggle} aria-label={locale === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}>{locale === 'ar' ? 'EN' : 'العربية'}</button></div>
      </header>
      <StudioWelcome/>
      {children}
      <div className="fomo-walkway" aria-hidden="true"><div className="walk-track"><span className="walk-sprite"></span></div></div>
      <SocialShare/>
      <footer><div className="footer-brand"><BrandLogo/></div><nav className="footer-links"><Link href="/showcase">{locale==='ar'?'تجربة فومو ديل':'Fomo Deal Showcase'}</Link><Link href="/journey">{locale==='ar'?'رحلة فومو ديل':'Fomo Deal journey'}</Link><Link href="/auctions">{locale==='ar'?'المزادات':'Auctions'}</Link><Link href="/offers">{locale==='ar'?'العروض':'Offers'}</Link><Link href="/terms">{w.terms}</Link><Link href="/privacy">{w.privacy}</Link><Link href="/refund-policy">{w.refund}</Link><Link href="/admin">{w.admin}</Link></nav><span className="footer-ip">Powered by Exits Capital International Inc. • Patent Pending</span></footer>
    </div>
    <Suspense fallback={null}><GuideVisibility/></Suspense>
  </LocaleContext.Provider>;
}

function GuideVisibility(){
 const path=usePathname();
 return path==='/'?null:<MascotGuide/>;
}
