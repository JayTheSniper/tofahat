'use client';

import Image from 'next/image';
import Link from 'next/link';
import { QrCode, Search, Store, UserRound } from 'lucide-react';
import type { Locale } from '@/lib/market';

export function SiteHeader({ locale, onToggle }: { locale: Locale; onToggle: () => void }) {
  const ar = locale === 'ar';
  return <header className="sboba-site-header" dir={ar ? 'rtl' : 'ltr'}>
    <div className="sboba-header-top">
      <Link className="sboba-wordmark" href="/" aria-label={ar ? 'سبوبة، الرئيسية' : 'SBOBA home'}>
        <Image src="/brand/sboba-bell.png" alt="" width={40} height={40} priority />
        <span className="sboba-wordmark-text">{ar ? 'سبوبة' : 'SBOBA'}</span>
      </Link>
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
    <style jsx global>{`
      .sboba-site-header{display:grid;grid-template-columns:1fr;gap:8px;min-height:0;padding:calc(7px + env(safe-area-inset-top,0px)) clamp(12px,3vw,24px) 9px}
      .sboba-header-top{display:flex;align-items:center;justify-content:space-between;gap:10px;width:min(980px,100%);margin:0 auto}
      .sboba-wordmark{gap:7px;color:#ffd600}
      .sboba-wordmark>img:first-child{width:38px;height:38px;padding:2px;border-radius:12px}
      .sboba-wordmark-text{font-family:inherit;font-size:23px;font-weight:950;letter-spacing:-.5px;white-space:nowrap}
      .sboba-header-actions{gap:5px}
      .sboba-header-actions>a,.sboba-language-toggle{min-height:34px;padding-inline:9px;font-size:10px}
      .sboba-header-actions .sboba-profile-link,.sboba-header-actions .sboba-language-toggle{width:34px;min-width:34px;height:34px}
      .sboba-header-search{display:flex;align-items:center;gap:9px;width:min(980px,100%);height:39px;margin:0 auto;padding:0 12px;border:1px solid #ffffff24;border-radius:999px;background:#151517;color:#aaaab0}
      .sboba-header-search input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:#f6f6f4;font:inherit;font-size:12px}
      .sboba-header-search input::placeholder{color:#8c8c92}
      .sboba-header-search input::-webkit-search-cancel-button{filter:grayscale(1)}
      @media(max-width:520px){.sboba-header-top{gap:5px}.sboba-wordmark{gap:4px}.sboba-wordmark>img:first-child{width:34px;height:34px}.sboba-wordmark-text{font-size:19px}.sboba-header-actions{gap:4px}.sboba-header-actions>a,.sboba-language-toggle{min-height:32px;padding-inline:7px;font-size:9px}.sboba-header-actions>a svg{width:13px;height:13px}.sboba-header-actions .sboba-profile-link,.sboba-header-actions .sboba-language-toggle{width:32px;min-width:32px;height:32px}.sboba-header-partner span{display:none}.sboba-header-partner{width:32px;padding:0}}
    `}</style>
  </header>;
}
