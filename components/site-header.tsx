'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { MapPin, QrCode, Search, Store, UserRound } from 'lucide-react';
import type { Locale } from '@/lib/market';
import { regions } from '@/lib/regions';
import { useRegionControls } from '@/components/regional-settings';

const pageNames: Record<string, { ar: string; en: string }> = {
  '/profile': { ar: 'حسابي', en: 'Profile' },
  '/merchants': { ar: 'البيع', en: 'Sell' },
  '/partner': { ar: 'شريك QR', en: 'QR Partner' },
  '/market': { ar: 'السوق', en: 'Market' },
  '/drops': { ar: 'النشاط', en: 'Activity' },
  '/wallet': { ar: 'حسابي', en: 'Account' },
  '/checkout': { ar: 'إتمام الشراء', en: 'Checkout' },
};

export function SiteHeader({ locale, onToggle }: { locale: Locale; onToggle: () => void }) {
  const ar = locale === 'ar';
  const pathname = usePathname();
  const router = useRouter();
  const { selection, open } = useRegionControls();
  const isHome = pathname === '/';
  const routeName = pageNames[pathname] || (pathname.startsWith('/item/') ? { ar: 'تفاصيل المنتج', en: 'Product details' } : { ar: 'سبوبة', en: 'SBOBA' });
  const region = selection?.region || 'EG';
  const regionName = regions[region].name[locale];
  const flag = region === 'EG' ? '🇪🇬' : region === 'SA' ? '🇸🇦' : region === 'AE' ? '🇦🇪' : '🇺🇸';

  useEffect(() => {
    document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(dialog => dialog.close());
    document.querySelectorAll<HTMLElement>('[popover]:popover-open').forEach(popover => popover.hidePopover());
  }, [pathname]);

  return <header className={'sboba-site-header' + (isHome ? ' is-home' : ' is-subpage')} dir={ar ? 'rtl' : 'ltr'}>
    {isHome ? <>
      <div className="sboba-header-top">
        <Link className="sboba-wordmark" href="/" aria-label={ar ? 'سبوبة، الرئيسية' : 'SBOBA home'}>
          <Image src="/brand/sboba-bell.png" alt="" width={40} height={40} priority />
          <span className="sboba-wordmark-text">{ar ? 'سبوبة' : 'SBOBA'}</span>
        </Link>
        <button className="sboba-region-pill" type="button" onClick={open} aria-label={ar ? 'اختيار المنطقة والعملة' : 'Choose region and currency'}>
          <MapPin size={15}/><span>{flag} {regionName}</span><bdi>{regions[region].currency}</bdi>
        </button>
        <nav className="sboba-header-actions" aria-label={ar ? 'إجراءات الحساب' : 'Account actions'}>
          <Link className="sboba-header-partner" href="/partner" aria-label={ar ? 'شريك سبوبة' : 'SBOBA partner'}><QrCode size={16}/><span>{ar ? 'شريك QR' : 'Partner QR'}</span></Link>
          <Link className="sboba-header-sell" href="/merchants"><Store size={16}/><span>{ar ? 'بيع' : 'Sell'}</span></Link>
          <button className="sboba-language-toggle" type="button" onClick={onToggle} aria-label={ar ? 'Switch to English' : 'التبديل إلى العربية'}>{ar ? 'EN' : 'AR'}</button>
          <Link className="sboba-profile-link" href="/profile" aria-label={ar ? 'الملف الشخصي' : 'Profile'}><UserRound size={18}/></Link>
        </nav>
      </div>
      <form className="sboba-header-search" action="/market" role="search">
        <Search size={18} aria-hidden="true" />
        <input name="q" type="search" placeholder={ar ? 'ابحث في سبوبة...' : 'Search SBOBA...'} aria-label={ar ? 'ابحث في سبوبة' : 'Search SBOBA'} />
      </form>
    </> : <div className="sboba-subpage-bar">
      <button className="sboba-back-button" type="button" onClick={() => { if (window.history.length > 1) router.back(); else router.push('/'); }}>
        <span>{ar ? '→ رجوع' : '← Back'}</span>
      </button>
      <strong>{ar ? routeName.ar : routeName.en}</strong>
      <button className="sboba-language-toggle" type="button" onClick={onToggle} aria-label={ar ? 'Switch to English' : 'التبديل إلى العربية'}>{ar ? 'EN' : 'AR'}</button>
    </div>}
    <style jsx global>{`
      .sboba-site-header.is-home,.sboba-site-header.is-subpage{position:sticky;top:0;z-index:75;display:grid;grid-template-columns:1fr;gap:7px;width:100%;max-width:none;min-height:0;margin:0;padding:calc(7px + env(safe-area-inset-top,0px)) clamp(12px,3vw,24px) 8px;border-bottom:1px solid #ffffff12;background:#0a0a0a;color:#f8f8f7}
      .shell:has(.sboba-site-header.is-subpage){width:100%;max-width:none;min-height:100dvh;margin:0;padding:0 0 calc(110px + env(safe-area-inset-bottom,0px))}
      .sboba-header-top{display:flex;align-items:center;justify-content:space-between;gap:10px;width:min(980px,100%);margin:0 auto}
      .sboba-wordmark{display:flex;align-items:center;gap:7px;color:#ffd600;text-decoration:none}
      .sboba-wordmark>img:first-child{width:38px;height:38px;padding:0;border-radius:12px;object-fit:cover}
      .sboba-wordmark-text{font-family:inherit;font-size:23px;font-weight:950;letter-spacing:-.5px;white-space:nowrap}
      .sboba-region-pill{display:flex;align-items:center;gap:6px;min-height:34px;padding:0 10px;border:1px solid #ffffff24;border-radius:999px;background:#151517;color:#ededed;font:inherit;font-size:11px;font-weight:750;white-space:nowrap}
      .sboba-region-pill svg{color:#ffd600}.sboba-region-pill bdi{color:#aaa;font-size:10px}
      .sboba-header-actions{display:flex;align-items:center;gap:6px}
      .sboba-header-actions>a,.sboba-language-toggle{display:flex;align-items:center;justify-content:center;gap:6px;min-height:34px;padding-inline:9px;border:1px solid #ffffff24;border-radius:999px;background:#151517;color:#f2f2f2;text-decoration:none;font:inherit;font-size:10px;font-weight:800;white-space:nowrap}
      .sboba-header-actions .sboba-header-sell{background:#ffd600;border-color:#ffd600;color:#111}
      .sboba-header-actions .sboba-profile-link,.sboba-header-actions .sboba-language-toggle{width:34px;min-width:34px;height:34px;padding:0}
      .sboba-header-search{display:flex;align-items:center;gap:9px;width:min(980px,100%);height:39px;margin:0 auto;padding:0 12px;border:1px solid #ffffff24;border-radius:999px;background:#151517;color:#aaaab0}
      .sboba-header-search input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:#f6f6f4;font:inherit;font-size:12px}
      .sboba-header-search input::placeholder{color:#8c8c92}.sboba-header-search input::-webkit-search-cancel-button{filter:grayscale(1)}
      .sboba-subpage-bar{display:grid;grid-template-columns:1fr minmax(0,2fr) 1fr;align-items:center;width:min(980px,100%);min-height:43px;margin:0 auto}
      .sboba-subpage-bar>strong{overflow:hidden;text-align:center;text-overflow:ellipsis;white-space:nowrap;font-size:16px;font-weight:900}
      .sboba-back-button{display:flex;align-items:center;justify-self:start;gap:6px;min-height:36px;padding:0 9px;border:0;border-radius:10px;background:transparent;color:#f6f6f4;font:inherit;font-size:12px;font-weight:800}
      .sboba-back-button svg{color:#ffd600}
      .sboba-subpage-bar>.sboba-language-toggle{justify-self:end;width:36px;height:34px;padding:0}
      @media(max-width:620px){.sboba-header-top{gap:5px}.sboba-wordmark{gap:4px}.sboba-wordmark>img:first-child{width:34px;height:34px}.sboba-wordmark-text{font-size:19px}.sboba-region-pill{gap:4px;padding-inline:7px;font-size:9px}.sboba-region-pill svg{width:13px}.sboba-region-pill bdi{font-size:9px}.sboba-header-actions{gap:4px}.sboba-header-actions>a,.sboba-language-toggle{min-height:32px;padding-inline:7px;font-size:9px}.sboba-header-actions>a svg{width:13px;height:13px}.sboba-header-actions .sboba-profile-link,.sboba-header-actions .sboba-language-toggle{width:32px;min-width:32px;height:32px}.sboba-header-partner span{display:none}.sboba-header-partner{width:32px;padding:0}}
      @media(max-width:390px){.sboba-region-pill span{max-width:46px;overflow:hidden;text-overflow:ellipsis}.sboba-header-sell span{display:none}.sboba-header-sell{width:32px;padding:0}}
    `}</style>
  </header>;
}
