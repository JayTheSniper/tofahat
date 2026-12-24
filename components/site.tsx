'use client';
import { createContext, useContext, useEffect, useState, Suspense } from 'react';
import type { Locale } from '@/lib/market';
import { MascotProvider } from './mascot-motion';
import { RegionalProvider } from './regional-settings';
import { ReferralCapture } from './referral-capture';
import { ActionSheetProvider } from './action-sheet';
import { LegalConsentRecorder } from './legal-consent-recorder';
import { SiteHeader } from './site-header';
import { BottomNav } from './bottom-nav';

const LocaleContext = createContext<Locale>('ar');
export function useLocale() { return useContext(LocaleContext); }
export function Site({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>('ar');
  useEffect(() => {
    try {
      const firstSessionLoad = !sessionStorage.getItem('sboba-session-boot-v1');
      const saved = localStorage.getItem('tofahat-locale');
      const next: Locale = firstSessionLoad ? 'ar' : saved === 'en' ? 'en' : 'ar';
      if (firstSessionLoad) {
        localStorage.setItem('tofahat-locale', 'ar');
        sessionStorage.setItem('sboba-session-boot-v1', '1');
      }
      queueMicrotask(() => setLocale(next));
    } catch { queueMicrotask(() => setLocale('ar')); }
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);
  useEffect(()=>{
    const media=window.matchMedia('(prefers-color-scheme: dark)');
    function apply(){
      const mode=localStorage.getItem('tofahat-appearance')||'system';
      document.documentElement.dataset.theme=(mode==='dark'||(mode!=='light'&&media.matches))?'dark':'light';
    }
    apply();media.addEventListener('change',apply);window.addEventListener('tofahat-theme',apply);
    return ()=>{media.removeEventListener('change',apply);window.removeEventListener('tofahat-theme',apply);};
  },[]);
  function toggle() {
    const next = locale === 'ar' ? 'en' : 'ar';
    setLocale(next);
    localStorage.setItem('tofahat-locale', next);
  }
  return <LocaleContext.Provider value={locale}>
    <MascotProvider><RegionalProvider ar={locale==='ar'}><ActionSheetProvider ar={locale==='ar'}><Suspense fallback={null}><ReferralCapture/></Suspense><LegalConsentRecorder/><div className="shell">
      <Suspense fallback={<header className="sboba-site-header" aria-hidden="true"/>}><SiteHeader locale={locale} onToggle={toggle}/></Suspense>
      {children}
      <Suspense fallback={null}><BottomNav locale={locale}/></Suspense>
    </div>
    </ActionSheetProvider></RegionalProvider></MascotProvider>
  </LocaleContext.Provider>;
}
