'use client';
import { useRef } from 'react';
import Link from 'next/link';
import { Search, Gavel, Camera, Wallet, Languages, X, MapPin, ArrowDownToLine, Store, Users } from 'lucide-react';
import { BrandLogo } from './brand-art';
import { MarketNotifications } from './market-notifications';
import type { Locale } from '@/lib/market';

export function HeaderMenu({locale,onToggle}:{locale:Locale;onToggle:()=>void}){
 const ar=locale==='ar',dialog=useRef<HTMLDialogElement>(null);
 const close=()=>dialog.current?.close();
 return <div className="header-brand-nav">
  <button type="button" className="brand brand-menu-trigger" aria-label={ar?'الملف والإعدادات':'Profile and settings'}
   aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()}><BrandLogo/></button>
  <Link className="header-search" href="/market" aria-label={ar?'بحث في المنتجات والمزادات':'Search products and auctions'}>
   <Search size={19}/><span>{ar?'بحث':'Search'}</span>
  </Link>
  <dialog ref={dialog} className="header-menu-dialog" onClick={e=>{if(e.target===e.currentTarget)close();}}>
   <section className="header-menu-card" aria-label={ar?'القائمة':'Menu'}>
    <div className="header-menu-top"><strong>{ar?'فومو ديل':'FomoDeal'}</strong>
     <button type="button" className="pill header-menu-close" onClick={close} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button>
    </div>
    <div className="header-menu-notifications"><MarketNotifications/></div>
    <nav className="header-menu-links" aria-label={ar?'التنقل الرئيسي':'Main navigation'}>
     <Link href="/" onClick={close}><Gavel size={19}/>{ar?'لقطة اليوم':'Live auctions'}</Link>
     <Link href="/market" onClick={close}><Search size={19}/>{ar?'السوق':'Market'}</Link>
     <Link href="/sell" onClick={close}><Camera size={19}/>{ar?'بيع':'Sell'}</Link>
     <Link href="/nearby" onClick={close}><MapPin size={19}/>{ar?'عروض جنبك':'Nearby offers'}</Link>
     <Link href="/wallet" onClick={close}><Wallet size={19}/>{ar?'محفظتي والشركاء':'Wallet & partners'}</Link>
     <Link href="/partners" onClick={close}><Users size={19}/>{ar?'مركز الشركاء':'Partner hub'}</Link>
     <Link className="header-join-link" href="/join" onClick={close}><Store size={19}/>{ar?'انضم كتاجر / شريك ⚡':'Join as a merchant or partner ⚡'}</Link>
    </nav>
    <button type="button" className="header-menu-install" onClick={()=>{close();window.dispatchEvent(new Event('fomodeal-install'));}}>
     <ArrowDownToLine size={18}/>{ar?'نزّل تطبيق فومو':'Get FomoDeal'}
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
