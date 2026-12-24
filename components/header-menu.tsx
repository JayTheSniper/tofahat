'use client';
import { useRef } from 'react';
import Link from 'next/link';
import { Search, Gavel, MessageCircle, Wallet, Languages, X, ArrowDownToLine, Store, Users, ChevronDown, Repeat2, CircleUserRound, BellRing } from 'lucide-react';
import { BrandLogo } from './brand-art';
import { MarketNotifications } from './market-notifications';
import type { Locale } from '@/lib/market';
import { useRegionControls } from './regional-settings';

export function HeaderMenu({locale,onToggle}:{locale:Locale;onToggle:()=>void}){
 const ar=locale==='ar',dialog=useRef<HTMLDialogElement>(null);
 const {selection:region,open:openRegion}=useRegionControls();
 const close=()=>dialog.current?.close();
 return <div className="header-brand-nav">
  <button type="button" className="brand brand-menu-trigger" aria-label={ar?'الملف والإعدادات':'Profile and settings'}
   aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()}><BrandLogo/><span className="header-brand-lockup">{ar?'فوموديل':'FomoDeal'}</span></button>
  <button type="button" className="region-toggle-pill" onClick={openRegion}>{region?.region==='SA'?'🇸🇦 السعودية · SAR':region?.region==='EG'?'🇪🇬 مصر · EGP':'🌍 المنطقة · العملة'}</button>
  <Link className="header-search" href="/market" aria-label={ar?'بحث في المنتجات والأسواق':'Search products and markets'}>
   <Search size={19}/><span>{ar?'بحث':'Search'}</span>
  </Link>
  <button type="button" className="locale-toggle-pill" onClick={onToggle} aria-label={ar?'Switch to English':'التبديل إلى العربية'}>{ar?'EN':'AR'}</button>
  <Link className="header-profile-pill" href="/profile" aria-label={ar?'حسابي':'My profile'}><CircleUserRound size={19}/></Link>
  <dialog ref={dialog} className="header-menu-dialog" onClick={e=>{if(e.target===e.currentTarget)close();}}>
   <section className="header-menu-card" aria-label={ar?'القائمة':'Menu'}>
    <div className="header-menu-top"><strong>{ar?'فوموديل':'FomoDeal'}</strong>
     <button type="button" className="pill header-menu-close" onClick={close} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button>
    </div>
    <div className="header-menu-notifications"><MarketNotifications/></div>
    <nav className="header-menu-links" aria-label={ar?'التنقل الرئيسي':'Main navigation'}>
     <Link href="/" onClick={close}><Gavel size={19}/>{ar?'الأسواق الحية':'Live market'}</Link>
     <Link href="/offers" onClick={close}><MessageCircle size={19}/>{ar?'اطلبها الآن':'Request an item'}</Link>
     <Link href="/wallet" onClick={close}><Wallet size={19}/>{ar?'محفظتي والطلبات':'Wallet & orders'}</Link>
     <Link href="/watchlist" onClick={close}><BellRing size={19}/>{ar?'الأسعار التي أتابعها':'Price watchlist'}</Link>
    </nav>
    <details className="header-menu-more">
     <summary><span>{ar?'خدمات فوموديل':'More from FomoDeal'}</span><ChevronDown size={17}/></summary>
     <nav className="header-menu-more-links" aria-label={ar?'خدمات أخرى':'More services'}>
      <Link href="/partners" onClick={close}><Users size={18}/>{ar?'مركز الشركاء':'Partner hub'}</Link>
      <Link href="/swap" onClick={close}><Repeat2 size={18}/>{ar?'استبدل جهازك':'Trade in a device'}</Link>
      <Link href="/sell" onClick={close}><Store size={18}/>{ar?'بيع جهازك':'Sell a device'}</Link>
      <Link href="/merchants" onClick={close}><Store size={18}/>{ar?'بوابة التجار':'Merchant portal'}</Link>
      <Link className="header-join-link" href="/join" onClick={close}><Store size={18}/>{ar?'انضم كتاجر أو شريك ⚡':'Join as a merchant or partner ⚡'}</Link>
     </nav>
    </details>
    <button type="button" className="header-menu-install" onClick={()=>{close();window.dispatchEvent(new Event('fomodeal-install'));}}>
     <ArrowDownToLine size={18}/>{ar?'نزّل تطبيق فوموديل':'Get FomoDeal'}
    </button>
    <div className="header-menu-legal">
     <Link href="/terms" onClick={close}>{ar?'الشروط':'Terms'}</Link>
     <Link href="/privacy" onClick={close}>{ar?'الخصوصية':'Privacy'}</Link>
     <Link href="/refund-policy" onClick={close}>{ar?'الاسترجاع':'Refunds'}</Link>
    </div>
    <button type="button" className="header-menu-language" onClick={()=>{onToggle();close();}}>
     <Languages size={18}/><span>{ar?'English':'العربية'}</span>
    </button>
   </section>
  </dialog>
 </div>;
}
