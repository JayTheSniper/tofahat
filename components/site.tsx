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
import { BellEntrySplash } from './fomo-bell';
import { usePathname } from 'next/navigation';
import { Sparkles, Zap, Wallet } from 'lucide-react';

const LocaleContext = createContext<Locale>('ar');
export function useLocale() { return useContext(LocaleContext); }
function BottomTabs({locale}:{locale:Locale}){
  const pathname=usePathname();
  return <nav className="app-tab-bar" aria-label={locale==='ar'?'التنقل الرئيسي':'Main navigation'}>
    <Link href="/offers" aria-current={pathname==='/offers'?'page':undefined}><Sparkles size={19}/><span>{locale==='ar'?'المساعد الذكي':'Shopping assistant'}</span></Link>
    <Link href="/" aria-current={pathname==='/'||pathname==='/auctions'?'page':undefined}><Zap size={19}/><span>{locale==='ar'?'الأسواق الحية':'Live market'}</span></Link>
    <Link href="/wallet" aria-current={pathname==='/wallet'?'page':undefined}><Wallet size={19}/><span>{locale==='ar'?'محفظتي والطلبات':'Wallet & orders'}</span></Link>
  </nav>;
}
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
      <header className="header"><HeaderMenu locale={locale} onToggle={toggle}/></header>
      {children}
      <Suspense fallback={null}><BottomTabs locale={locale}/></Suspense>
    </div>
    <BellEntrySplash/><PwaInstallPrompt/>
    <Suspense fallback={null}><FomoAgent/></Suspense></ActionSheetProvider></RegionalProvider></MascotProvider>
  </LocaleContext.Provider>;
}
