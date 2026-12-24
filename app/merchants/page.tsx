'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Home, QrCode, Search, Store, UserRound } from 'lucide-react';
import { InstantLaunchpad } from '@/components/instant-launchpad';

export default function MerchantPage() {
  const pathname = usePathname();
  const [language, setLanguage] = useState<'ar' | 'en'>('ar');
  const ar = language === 'ar';

  useEffect(() => {
    let next: 'ar' | 'en' = 'ar';
    try {
      const bootKey = 'fomodeal-ar-first-load-v1';
      const firstLoad = !window.sessionStorage.getItem(bootKey);
      next = firstLoad ? 'ar' : window.localStorage.getItem('tofahat-locale') === 'en' ? 'en' : 'ar';
      if (firstLoad) {
        window.localStorage.setItem('tofahat-locale', 'ar');
        window.sessionStorage.setItem(bootKey, '1');
      }
    } catch { next = 'ar'; }
    const timer = window.setTimeout(() => {
      const button = document.querySelector<HTMLButtonElement>('.locale-toggle-pill');
      const currentIsEnglish = button?.getAttribute('aria-label') === 'التبديل إلى العربية';
      if (button && currentIsEnglish !== (next === 'en')) button.click();
      document.documentElement.lang = next;
      document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
      setLanguage(next);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function toggleLanguage() {
    const next: 'ar' | 'en' = ar ? 'en' : 'ar';
    setLanguage(next);
    try { window.localStorage.setItem('tofahat-locale', next); } catch { /* The page still switches when storage is unavailable. */ }
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
    const button = document.querySelector<HTMLButtonElement>('.locale-toggle-pill');
    const currentIsEnglish = button?.getAttribute('aria-label') === 'التبديل إلى العربية';
    if (button && currentIsEnglish !== (next === 'en')) button.click();
  }

  return <div className="wf-merchant" dir={ar ? 'rtl' : 'ltr'}>
    <header className="wf-header">
      <Link className="wf-brand" href="/" aria-label={ar ? 'فوموديل، الرئيسية' : 'FomoDeal home'}>
        <Image src="/brand/app-icon-yellow.png" alt="" width={38} height={38} priority />
        <span>{ar ? 'فوموديل' : 'FomoDeal'}</span>
      </Link>
      <div className="wf-header-actions">
        <Link className="wf-header-partner" href="/partner"><QrCode size={17}/><span>{ar ? 'شريك' : 'Partner'}</span></Link>
        <Link className="wf-header-sell" href="#wf-launch"><Store size={17}/><span>{ar ? 'ابدأ البيع' : 'Start selling'}</span></Link>
        <button type="button" className="wf-language" onClick={toggleLanguage}>{ar ? 'EN' : 'ع'}</button>
        <Link className="wf-profile" href="/profile" aria-label={ar ? 'الملف الشخصي' : 'Profile'}><UserRound size={19}/></Link>
      </div>
    </header>

    <div className="wf-merchant-content">
      <section className="wf-seller-hero">
        <div className="wf-seller-copy">
          <p className="wf-seller-eyebrow">{ar ? 'فوموديل للبائعين' : 'FOMODEAL FOR SELLERS'}</p>
          <h1>{ar ? <>بيع مباشر.<br/>نمو أسرع.</> : <>Sell live.<br/>Grow fast.</>}</h1>
          <p>{ar ? 'قابل مجتمعاً جديداً من المشترين واعرض منتجاتك في لحظات.' : 'Meet a new community of shoppers and list your products in minutes.'}</p>
          <a href="#wf-launch" className="wf-seller-cta">{ar ? 'ابدأ إضافة منتج' : 'Post your first product'}<span aria-hidden="true">››</span></a>
        </div>
        <div className="wf-seller-preview" aria-hidden="true">
          <div className="wf-parcel">📦</div>
          <div className="wf-sales-card"><span>{ar ? 'مثال لواجهة متجرك' : 'Sample store dashboard'}</span><strong>12,000 <small>{ar ? 'ج.م' : 'EGP'}</small></strong><div><i/><i/><i/><i/><i/><i/><i/></div><b>{ar ? 'جاهز للبيع' : 'Ready to sell'} <span>✓</span></b></div>
        </div>
      </section>

      <section className="wf-launch-section" id="wf-launch" aria-labelledby="wf-launch-title">
        <header className="wf-launch-heading"><span className="wf-launch-icon"><Store size={20}/></span><div><h2 id="wf-launch-title">{ar ? 'ابدأ بمنتجاتك' : 'Start with your products'}</h2><p>{ar ? 'أضف صوراً ومعلومات المنتج، ثم راجع إعلانك قبل النشر.' : 'Add product photos and details, then review your listing before publishing.'}</p></div></header>
        <InstantLaunchpad />
      </section>
    </div>

    <nav className="wf-bottom-nav" aria-label={ar ? 'التنقل الرئيسي' : 'Main navigation'}>
      <Link href="/" aria-current={pathname === '/' ? 'page' : undefined}><Home size={20}/><span>{ar ? 'الرئيسية' : 'Home'}</span></Link>
      <Link href="/market" aria-current={pathname === '/market' ? 'page' : undefined}><Search size={20}/><span>{ar ? 'تصفّح' : 'Browse'}</span></Link>
      <Link href="/merchants" aria-current={pathname === '/merchants' ? 'page' : undefined}><Store size={20}/><span>{ar ? 'بيع' : 'Sell'}</span></Link>
      <Link href="/profile" aria-current={pathname === '/profile' ? 'page' : undefined}><UserRound size={20}/><span>{ar ? 'حسابي' : 'Account'}</span></Link>
    </nav>

    <style jsx global>{`
      body:has(.wf-merchant){background:#09090a;color:#f6f6f4}
      .shell:has(.wf-merchant){width:100%;max-width:none;min-height:100dvh;margin:0;padding:0 0 calc(96px + env(safe-area-inset-bottom,0px));background:#09090a;color:#f6f6f4}
      .shell:has(.wf-merchant)>.header,.shell:has(.wf-merchant)>.home-category-links,.shell:has(.wf-merchant)>.smart-install-banner,.shell:has(.wf-merchant)>.app-tab-bar,body:has(.wf-merchant) .bell-entry-splash{display:none!important}
      .wf-merchant{width:min(980px,100%);min-height:100vh;margin:0 auto;padding:calc(10px + env(safe-area-inset-top,0px)) clamp(14px,3vw,28px) 34px;color:#f6f6f4;font-family:inherit}
      .wf-header,.wf-header-actions,.wf-brand,.wf-header-partner,.wf-header-sell{display:flex;align-items:center}.wf-header{justify-content:space-between;gap:12px;min-height:48px}.wf-brand{gap:9px;color:#f7f7f5;text-decoration:none;font-size:19px;font-weight:950;white-space:nowrap}.wf-brand img{border-radius:13px}.wf-header-actions{gap:8px}.wf-header-partner,.wf-header-sell{min-height:38px;justify-content:center;gap:6px;padding:0 11px;border:1px solid #ffffff1c;border-radius:999px;color:#e7e7e8;text-decoration:none;font-size:12px;font-weight:800;white-space:nowrap;background:#ffffff08}.wf-header-sell{border-color:#f8e342;background:#f8e342;color:#171611}.wf-language,.wf-profile{display:grid;place-items:center;flex:none;width:38px;height:38px;border:1px solid #ffffff1f;border-radius:50%;background:#141416;color:#fff;font:inherit;font-size:12px;font-weight:900;text-decoration:none}
      .wf-merchant-content{padding-bottom:26px}.wf-seller-hero{position:relative;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(220px,.85fr);align-items:center;gap:10px;min-height:300px;overflow:hidden;margin:27px 0 20px;padding:clamp(22px,5vw,42px);border:1px solid #f8e342;border-radius:28px;background:radial-gradient(ellipse at 93% 2%,#fff7a14d,transparent 45%),linear-gradient(135deg,#f7e53e,#f6df35 65%,#f8e947);color:#15140e}.wf-seller-copy{position:relative;z-index:1;max-width:550px}.wf-seller-eyebrow{margin:0 0 10px;color:#554d0e;font-size:11px;font-weight:950;letter-spacing:.1em}.wf-seller-copy h1{margin:0;font-size:clamp(36px,7.2vw,60px);line-height:.98;font-weight:1000;letter-spacing:-.045em}.wf-seller-copy>p:not(.wf-seller-eyebrow){max-width:440px;margin:13px 0 18px;color:#292713;font-size:15px;line-height:1.55;font-weight:650}.wf-seller-cta{display:inline-flex;align-items:center;justify-content:center;gap:14px;min-height:43px;padding:0 15px;border:1px solid #14130f;border-radius:999px;background:#15140f;color:#f8e342;text-decoration:none;font-size:12px;font-weight:900}.wf-seller-preview{position:relative;display:grid;place-items:center;min-height:230px}.wf-parcel{position:absolute;z-index:1;top:4px;inset-inline-end:10%;display:grid;place-items:center;width:110px;height:110px;border:8px solid #fff9;border-radius:24px;background:linear-gradient(135deg,#c98839,#825026);box-shadow:0 22px 40px #6d4f114d;font-size:67px;transform:rotate(9deg)}.wf-sales-card{position:absolute;inset-inline-start:0;bottom:0;display:grid;gap:5px;width:min(280px,100%);padding:17px;border:1px solid #ffffffbd;border-radius:22px;background:#fff;color:#171717;box-shadow:0 15px 35px #604c1038}.wf-sales-card>span{color:#777;font-size:10px;font-weight:800}.wf-sales-card>strong{font-size:25px;font-weight:950}.wf-sales-card>strong small{font-size:11px}.wf-sales-card>div{display:flex;align-items:end;gap:6px;height:33px;padding:3px 0}.wf-sales-card>div i{flex:1;border-radius:5px 5px 2px 2px;background:#42a66b}.wf-sales-card>div i:nth-child(1){height:35%}.wf-sales-card>div i:nth-child(2){height:57%}.wf-sales-card>div i:nth-child(3){height:43%}.wf-sales-card>div i:nth-child(4){height:75%}.wf-sales-card>div i:nth-child(5){height:62%}.wf-sales-card>div i:nth-child(6){height:88%}.wf-sales-card>div i:nth-child(7){height:100%}.wf-sales-card>b{display:flex;align-items:center;gap:5px;color:#278450;font-size:10px}.wf-sales-card>b span{display:grid;place-items:center;width:15px;height:15px;border-radius:50%;background:#dff5e7}
      .wf-launch-section{padding:clamp(16px,3vw,24px);border:1px solid #ffffff17;border-radius:25px;background:#111113}.wf-launch-heading{display:flex;align-items:center;gap:11px;margin-bottom:13px}.wf-launch-icon{display:grid;place-items:center;width:42px;height:42px;flex:none;border-radius:14px;background:#f8e342;color:#171611}.wf-launch-heading h2{margin:0;color:#f7f7f5;font-size:19px;font-weight:900}.wf-launch-heading p{margin:4px 0 0;color:#a9a9ae;font-size:12px;line-height:1.5}.wf-launch-section>.launchpad{width:100%;max-width:none;margin:0;padding:0;border:0;background:transparent;box-shadow:none;gap:14px}.wf-launch-section .launch-hero{display:none}.wf-launch-section .launch-steps{margin-inline:0}.wf-launch-section .launch-card{border-color:#ffffff18;background:#171719;color:#f7f7f5}.wf-launch-section .launch-card .muted{color:#b3b3b8}
      .wf-bottom-nav{position:fixed;z-index:70;inset-inline:0;bottom:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));width:min(700px,calc(100% - 20px));margin:0 auto calc(8px + env(safe-area-inset-bottom,0px));padding:6px;border:1px solid #ffffff1e;border-radius:22px;background:#1b1b1deF;box-shadow:0 12px 36px #0008;backdrop-filter:blur(18px)}.wf-bottom-nav>a{display:grid;justify-items:center;align-content:center;gap:4px;min-height:53px;border-radius:17px;color:#c9c9ce;text-decoration:none}.wf-bottom-nav>a span{font-size:10px;font-weight:800}.wf-bottom-nav>a[aria-current=page]{background:#2a2a2c;color:#f8e342}
      @media(max-width:680px){.wf-merchant{padding-bottom:22px}.wf-seller-hero{grid-template-columns:1fr;min-height:unset;gap:5px;margin-top:19px;padding:25px 20px;border-radius:23px}.wf-seller-copy h1{font-size:clamp(38px,11vw,52px)}.wf-seller-copy>p:not(.wf-seller-eyebrow){max-width:330px;font-size:13px}.wf-seller-preview{min-height:150px;margin-top:4px}.wf-parcel{top:-2px;inset-inline-end:12%;width:82px;height:82px;border-width:6px;border-radius:19px;font-size:48px}.wf-sales-card{inset-inline-start:0;bottom:0;width:min(250px,78%);padding:12px;border-radius:17px}.wf-sales-card>strong{font-size:21px}.wf-launch-section{padding:14px;border-radius:21px}.wf-header-partner span{display:none}.wf-header-partner{width:38px;padding:0}.wf-header-actions{gap:6px}.wf-brand{font-size:17px}}
      @media(prefers-reduced-motion:reduce){.wf-merchant *{scroll-behavior:auto!important}}
    `}</style>
  </div>;
}
