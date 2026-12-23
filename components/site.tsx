'use client';
import Link from 'next/link';
import { HeaderMenu } from './header-menu';
import { createContext, useContext, useEffect, useState, Suspense } from 'react';
import type { Locale } from '@/lib/market';
import { FomoAgent } from './fomo-agent';
import { MascotProvider } from './mascot-motion';
import { RegionalProvider } from './regional-settings';
import { ReferralCapture } from './referral-capture';
import { ActionSheetProvider } from './action-sheet';
import { LegalConsentRecorder } from './legal-consent-recorder';
import { PwaInstallPrompt } from './pwa-install-prompt';

const LocaleContext = createContext<Locale>('ar');
export function useLocale() { return useContext(LocaleContext); }
export function Site({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>('ar');
  useEffect(() => {
    const saved = localStorage.getItem('tofahat-locale');
    if (saved === 'en' || saved === 'ar') { queueMicrotask(()=>setLocale(saved)); return; }
    const preferred=[navigator.language,...navigator.languages].filter(Boolean).map(x=>x.toLowerCase());
    queueMicrotask(()=>setLocale(preferred.some(x=>x.startsWith('ar'))?'ar':'en'));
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
    <MascotProvider><RegionalProvider ar={locale==='ar'}><ActionSheetProvider ar={locale==='ar'}><Suspense fallback={null}><ReferralCapture/></Suspense><LegalConsentRecorder/><div className="shell">
      <header className="header"><HeaderMenu locale={locale} onToggle={toggle}/></header>
      {children}
      <footer><Link href="/auctions">{locale==='ar'?'المزادات':'Auctions'}</Link><Link href="/offers">{locale==='ar'?'العروض':'Offers'}</Link></footer>
    </div>
    <PwaInstallPrompt/>
    <Suspense fallback={null}><FomoAgent/></Suspense></ActionSheetProvider></RegionalProvider></MascotProvider>
  </LocaleContext.Provider>;
}
