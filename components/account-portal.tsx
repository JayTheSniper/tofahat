'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ScanLine, Gift, Wallet, Package } from 'lucide-react';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { ProfileEditor } from './profile-editor';
import { Appearance } from './appearance';
import { PasskeyAction } from './passkey-action';
import { MarketSettings } from './market-settings';
import { PhoneAuth } from './phone-auth';
import { EmailAuth } from './email-auth';
import { SocialSignIn } from './social-sign-in';
import { LegalConsent } from './legal-consent';

export function AccountPortal(){
 const ar=useLocale()==='ar',[user,setUser]=useState<string|null|undefined>(undefined),[consent,setConsent]=useState(false);
 useEffect(()=>{
  const db=getSupabase();if(!db){queueMicrotask(()=>setUser(null));return;}
  void db.auth.getSession().then(({data})=>setUser(data.session?.user.phone||data.session?.user.email||data.session?.user.id||null));
  const {data:{subscription}}=db.auth.onAuthStateChange((_e,s)=>setUser(s?.user.phone||s?.user.email||s?.user.id||null));
  return ()=>subscription.unsubscribe();
 },[]);
 async function signOut(){const db=getSupabase();if(db)await db.auth.signOut();}
 return <main><h1 className="account-title">{ar?'حسابي':'My account'}</h1>
  {user===undefined?<p aria-busy="true">…</p>:user?<>
   <section className="account-section"><p dir="auto">{user}</p><ProfileEditor/></section>
   <nav className="account-services">
    {([{href:'/inspection',label:ar?'الفحص الذكي':'Inspection',Icon:ScanLine},
     {href:'/rewards',label:ar?'المكافآت':'Rewards',Icon:Gift},
     {href:'/wallet',label:ar?'محفظتي والتأمين':'Wallet & escrow',Icon:Wallet},
     {href:'/sell',label:ar?'بيع منتج':'Sell an item',Icon:Package}]).map(({href,label,Icon})=>
     <Link key={href} href={href}><Icon size={20}/><span>{label}</span></Link>)}
   </nav>
   <section className="account-section"><div className="actions"><span>{ar?'المظهر':'Appearance'}</span><Appearance/></div>
    <PasskeyAction register/></section>
   <MarketSettings/>
   <button className="secondary" onClick={()=>void signOut()}>{ar?'تسجيل الخروج':'Sign out'}</button>
  </>:<section className="account-section"><LegalConsent checked={consent} onChange={setConsent}/><PhoneAuth allowSignup={consent}/><EmailAuth canContinue={consent}/><PasskeyAction canContinue={consent}/><SocialSignIn canContinue={consent}/></section>}
  <nav className="account-legal" aria-label={ar?'المعلومات القانونية':'Legal information'}>
   <Link href="/terms">{ar?'الشروط':'Terms'}</Link>
   <Link href="/privacy">{ar?'الخصوصية':'Privacy'}</Link>
   <Link href="/refund-policy">{ar?'الاسترجاع':'Refunds'}</Link>
  </nav>
 </main>;
}
