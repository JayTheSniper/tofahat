'use client';
import { useRef } from 'react';
import Link from 'next/link';
import { Search, UserRound, Store, Gavel, Package, Wallet, Languages, X, Sparkles } from 'lucide-react';
import { BrandLogo } from './brand-art';
import { MarketNotifications } from './market-notifications';
import type { Locale } from '@/lib/market';
import { useActionSheet } from './action-sheet';

export function HeaderMenu({locale,onToggle}:{locale:Locale;onToggle:()=>void}){
 const ar=locale==='ar',dialog=useRef<HTMLDialogElement>(null),openAction=useActionSheet();
 const close=()=>dialog.current?.close();
 const engines=[
  {href:'/',icon:<Gavel size={18}/>,label:ar?'لقطة اليوم':'Live flash auctions',detail:ar?'ساحة المزادات المباشرة':'Live auction stage',status:ar?'الصفحة متاحة':'Page available'},
  {href:null,icon:<Sparkles size={18}/>,label:ar?'اطلبها وأنت مكانك':'Buyer requests',detail:ar?'طلبات عكسية غير مفعّلة':'Reverse requests are not enabled',status:ar?'قريباً':'Not live'},
  {href:'/market?category=nearby',icon:<Store size={18}/>,label:ar?'عروض جنبك ☕':'Nearby offers ☕',detail:ar?'تصفية عروض المقاهي والخدمات حسب المدينة':'Filter cafe and service listings by city preference',status:ar?'من السوق':'Market filter'},
  {href:'/merchants',icon:<Package size={18}/>,label:ar?'كاشير التاجر':'Merchant tools',detail:ar?'بوابة API واستيراد المخزون؛ بلا ماسح POS':'API and inventory import; no POS scanner',status:ar?'بوابة التاجر':'Merchant portal'},
  {href:'/wallet',icon:<Wallet size={18}/>,label:ar?'شركاء فومو':'Fomo partners',detail:ar?'محفظة الضمان الحالية؛ برنامج الشركاء غير مفعّل':'Escrow wallet only; partner ledger is not enabled',status:ar?'غير مفعّل':'Not live'}
 ] as const;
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
    <nav className="header-menu-engines" aria-label={ar?'محركات فومو':'FomoDeal engines'}>
     {engines.map(item=>{
      const content=<><span className="header-menu-engine-icon" aria-hidden="true">{item.icon}</span><span className="header-menu-engine-copy"><strong>{item.label}</strong><small>{item.detail}</small></span><span className={'header-menu-engine-status '+(item.href?'':'is-unavailable')}>{item.status}</span></>;
      return item.href?<Link className="header-menu-engine" href={item.href} onClick={close} key={item.label}>{content}</Link>:<div className="header-menu-engine is-unavailable" aria-disabled="true" key={item.label}>{content}</div>;
     })}
    </nav>
    <nav className="header-menu-links">
     <button type="button" onClick={()=>{close();openAction({kind:'account'});}}><UserRound size={19}/>{ar?'حسابي':'My account'}</button>
     <Link href="/market" onClick={close}><Store size={19}/>{ar?'السوق والفيديوهات':'Market and videos'}</Link>
     <Link href="/merchants" onClick={close}><Store size={19}/>{ar?'بوابة التجار':'Merchant portal'}</Link>
     <Link href="/auctions" onClick={close}><Gavel size={19}/>{ar?'المزادات المباشرة':'Live auctions'}</Link>
     <Link href="/sell" onClick={close}><Package size={19}/>{ar?'بيع منتج':'Sell an item'}</Link>
     <Link href="/wallet" onClick={close}><Wallet size={19}/>{ar?'المحفظة والتأمين':'Wallet and hold'}</Link>
    </nav>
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
