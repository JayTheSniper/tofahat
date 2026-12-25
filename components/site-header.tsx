'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ArrowLeft, Bell, ChevronDown, Gift, MapPin, Search, Store, UserRound } from 'lucide-react';
import type { Locale } from '@/lib/market';
import { regions } from '@/lib/regions';
import { useRegionControls } from '@/components/regional-settings';

const pageNames: Record<string, { ar: string; en: string }> = {
  '/profile': { ar: 'حسابي', en: 'Profile' }, '/merchants': { ar: 'البيع', en: 'Sell' },
  '/partner': { ar: 'شريك سبوبة', en: 'SBOBA partner' }, '/market': { ar: 'السوق', en: 'Market' },
  '/drops': { ar: 'اللايف والنشاط', en: 'Live & activity' }, '/wallet': { ar: 'طلباتي', en: 'Orders' },
  '/checkout': { ar: 'إتمام الشراء', en: 'Checkout' },
};

export function SiteHeader({ locale, onToggle }: { locale: Locale; onToggle: () => void }) {
  const ar = locale === 'ar';
  const pathname = usePathname();
  const router = useRouter();
  const { selection, open } = useRegionControls();
  const isHome = pathname === '/';
  const routeName = pageNames[pathname] || (pathname.startsWith('/item/') || pathname.startsWith('/listing/') ? { ar: 'تفاصيل المنتج', en: 'Product details' } : { ar: 'سبوبة', en: 'SBOBA' });
  const region = selection?.region || 'EG';
  const regionName = regions[region].name[locale];
  const flag = region === 'EG' ? '🇪🇬' : region === 'SA' ? '🇸🇦' : region === 'AE' ? '🇦🇪' : '🇺🇸';

  useEffect(() => {
    document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(dialog => dialog.close());
    document.querySelectorAll<HTMLElement>('[popover]:popover-open').forEach(popover => popover.hidePopover());
  }, [pathname]);

  return <header className={`sboba-site-header${isHome ? '' : ' has-route'}`} dir={ar ? 'rtl' : 'ltr'}>
    <div className="sboba-header-inner">
      <Link className="sboba-wordmark" href="/" aria-label={ar ? 'سبوبة، الرئيسية' : 'SBOBA home'}>
        <Image src="/brand/sboba-bell.png" alt="" width={40} height={40} priority />
        <span className="sboba-wordmark-text">{ar ? 'سبوبة' : 'SBOBA'}</span>
      </Link>

      <nav className="sboba-header-primary" aria-label={ar ? 'التصفح' : 'Browse'}>
        <Link href="/market" aria-current={pathname === '/market' ? 'page' : undefined}>{ar ? 'السوق المباشر' : 'Live market'}</Link>
        <Link className="sboba-auction-link" href="/drops">{ar ? 'مزاد ٩:٠٠ م ⚡' : '9:00 PM auction ⚡'}</Link>
        <Link href="/partner">{ar ? 'شريك QR 💸' : 'QR partner 💸'}</Link>
      </nav>

      <form className="sboba-header-search" action="/market" role="search">
        <Search size={20} aria-hidden="true" />
        <input name="q" type="search" placeholder={ar ? 'ابحث في سبوبة' : 'Search SBOBA'} aria-label={ar ? 'ابحث في سبوبة' : 'Search SBOBA'} />
      </form>

      <Link className="sboba-header-sell" href="/merchants"><Store size={18} /><span>{ar ? 'ابدأ البيع' : 'Start selling'}</span></Link>

      <div className="sboba-header-tools">
        <button className="sboba-region-pill" type="button" onClick={open} aria-label={ar ? 'اختيار المنطقة والعملة' : 'Choose region and currency'}>
          <MapPin size={16} /><span>{flag} {regionName}</span><bdi>{regions[region].currency}</bdi><ChevronDown size={14} />
        </button>
        <Link className="sboba-header-icon sboba-header-alerts" href="/drops" aria-label={ar ? 'اللايف والنشاط' : 'Live and activity'}><Bell size={21} /></Link>
        <Link className="sboba-header-icon sboba-header-gift" href="/partner" aria-label={ar ? 'الهدايا والشراكة' : 'Gifts and partners'}><Gift size={21} /></Link>
        <button className="sboba-language-toggle" type="button" onClick={onToggle} aria-label={ar ? 'Switch to English' : 'التبديل إلى العربية'}>{ar ? 'EN' : 'AR'}</button>
        <Link className="sboba-profile-link" href="/profile" aria-label={ar ? 'الملف الشخصي' : 'Profile'}><UserRound size={20} /></Link>
      </div>
    </div>

    {!isHome && <div className="sboba-route-line">
      <button type="button" onClick={() => { if (window.history.length > 1) router.back(); else router.push('/'); }} aria-label={ar ? 'رجوع' : 'Go back'}><ArrowLeft size={17} />{ar ? 'رجوع' : 'Back'}</button>
      <strong>{ar ? routeName.ar : routeName.en}</strong>
    </div>}

    <style jsx global>{`
      .sboba-site-header{position:sticky;top:0;z-index:75;display:block;width:100vw;margin-inline:calc((100% - 100vw)/2);padding:calc(8px + env(safe-area-inset-top,0px)) clamp(14px,3vw,30px) 0;border-bottom:1px solid #e5e5e5;background:#fff;color:#171717}
      .sboba-header-inner{display:grid;grid-template-columns:auto minmax(130px,auto) minmax(220px,1fr) auto auto;align-items:center;gap:clamp(10px,1.35vw,20px);width:min(1600px,100%);min-height:58px;margin:0 auto}
      .sboba-wordmark{display:flex;align-items:center;gap:7px;min-width:0;color:#211f20;text-decoration:none}
      .sboba-wordmark>img:first-child{width:40px;height:40px;object-fit:cover;flex:none;border-radius:13px;background:#ffd600}
      .sboba-wordmark-text{font-size:clamp(19px,2vw,26px);font-weight:950;letter-spacing:-.04em;white-space:nowrap}
      .sboba-header-primary{display:flex;align-items:center;gap:8px}
      .sboba-header-primary>a{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:0 12px;border-radius:999px;color:#272727;text-decoration:none;font-size:13px;font-weight:800;white-space:nowrap}
      .sboba-header-primary>a[aria-current=page]{background:#ffdf00;color:#111}
      .sboba-header-primary>.sboba-auction-link{background:#111;color:#ffdf00}
      .sboba-header-search{display:flex;align-items:center;gap:12px;width:100%;height:44px;margin:0;padding:0 15px;border:1.5px solid #d8d8d8;border-radius:999px;background:#fff;color:#777}
      .sboba-header-search input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:#171717;font:inherit;font-size:14px}
      .sboba-header-search input::placeholder{color:#818181}.sboba-header-search input::-webkit-search-cancel-button{filter:grayscale(1)}
      .sboba-header-sell{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;padding:0 16px;border-radius:999px;background:#f0f0f0;color:#1c1c1c;text-decoration:none;font-size:13px;font-weight:850;white-space:nowrap}
      .sboba-header-tools{display:flex;align-items:center;gap:8px}
      .sboba-region-pill,.sboba-language-toggle,.sboba-profile-link,.sboba-header-icon{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:40px;padding:0 10px;border:0;border-radius:999px;background:transparent;color:#222;text-decoration:none;font:inherit;font-size:11px;font-weight:800;white-space:nowrap}
      .sboba-region-pill{border:1px solid #e4e4e4;background:#fafafa;cursor:pointer}.sboba-region-pill bdi{color:#777;font-size:10px}
      .sboba-header-icon{width:39px;padding:0}.sboba-header-icon:hover,.sboba-profile-link:hover{background:#f3f3f3}
      .sboba-language-toggle{width:38px;padding:0;border:1px solid #dedede;background:#fff;cursor:pointer}
      .sboba-profile-link{width:40px;height:40px;padding:0;border:0;background:#ffd6f5;color:#171717}
      .sboba-route-line{display:flex;align-items:center;gap:12px;width:min(1600px,100%);height:39px;margin:0 auto;color:#737373}
      .sboba-route-line button{display:flex;align-items:center;gap:4px;padding:0;border:0;background:transparent;color:#666;font:inherit;font-size:11px;font-weight:800}
      .sboba-route-line strong{overflow:hidden;color:#303030;font-size:12px;text-overflow:ellipsis;white-space:nowrap}
      @media(max-width:1180px){.sboba-header-inner{grid-template-columns:auto auto minmax(160px,1fr) auto auto;gap:8px}.sboba-header-primary>a{padding-inline:8px;font-size:12px}.sboba-header-tools{gap:3px}.sboba-region-pill{padding-inline:7px}.sboba-header-gift{display:none}}
      @media(max-width:900px){.sboba-header-inner{grid-template-columns:auto minmax(110px,1fr) auto;gap:8px;min-height:52px}.sboba-header-primary{display:none}.sboba-header-search{height:40px}.sboba-header-sell{display:none}.sboba-header-tools{justify-content:flex-end}.sboba-header-icon{display:none}.sboba-region-pill{height:36px;padding-inline:8px}.sboba-region-pill bdi{display:inline}.sboba-region-pill>svg:last-child{display:none}}
      @media(max-width:600px){.sboba-site-header{padding:calc(5px + env(safe-area-inset-top,0px)) 10px 5px}.sboba-header-inner{grid-template-columns:auto minmax(80px,1fr) auto;gap:5px;min-height:42px}.sboba-wordmark{gap:0}.sboba-wordmark>img:first-child{width:34px;height:34px;border-radius:11px}.sboba-wordmark-text{display:none}.sboba-header-search{height:36px;padding-inline:9px;gap:6px}.sboba-header-search svg{width:17px;flex:none}.sboba-header-search input{font-size:11px}.sboba-header-tools{gap:4px}.sboba-region-pill{height:32px;gap:3px;padding:0 6px;font-size:9px}.sboba-region-pill>svg:first-child{width:13px}.sboba-region-pill span{display:none}.sboba-region-pill bdi{font-size:9px}.sboba-language-toggle{width:31px;height:31px;font-size:9px}.sboba-profile-link{width:31px;height:31px}.sboba-route-line{display:none}.sboba-site-header.has-route .sboba-header-inner{display:none}.sboba-site-header.has-route .sboba-route-line{display:flex;height:42px;gap:9px}.sboba-route-line button{gap:3px;font-size:11px}.sboba-route-line button svg{width:15px}.sboba-route-line strong{font-size:12px}}
      @media(min-width:901px){.sboba-site-header.has-route .sboba-route-line{height:35px}}
      @media(max-width:360px){.sboba-header-inner{grid-template-columns:auto minmax(68px,1fr) auto;gap:4px}.sboba-region-pill{padding-inline:4px}.sboba-header-search{padding-inline:7px}}
    `}</style>
  </header>;
}
