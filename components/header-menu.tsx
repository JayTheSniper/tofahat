/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
'use client';
import { useRef } from 'react';
import Link from 'next/link';
import { Search, UserRound, Store, Gavel, Package, Wallet, Languages, X } from 'lucide-react';
import { BrandLogo } from './brand-art';
import { MarketNotifications } from './market-notifications';
import type { Locale } from '@/lib/market';
import { useActionSheet } from './action-sheet';

export function HeaderMenu({locale,onToggle}:{locale:Locale;onToggle:()=>void}){
 const ar=locale==='ar',dialog=useRef<HTMLDialogElement>(null),openAction=useActionSheet();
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
