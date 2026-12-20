'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ScanLine, Gift, Wallet, Package } from 'lucide-react';
import { useLocale } from './site';
import { SocialSignIn } from './social-sign-in';
import { getSupabase } from '@/lib/supabase';
import { words } from '@/lib/market';
import { ProfileEditor } from './profile-editor';
import { Appearance } from './appearance';
import { PasskeyAction } from './passkey-action';
import { MarketSettings } from './market-settings';
export function AccountPortal(){
 const locale=useLocale(),w=words[locale],ar=locale==='ar';
 const [email,setEmail]=useState(''),[code,setCode]=useState(''),[sent,setSent]=useState(false);
 const [user,setUser]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  void db.auth.getSession().then(({data})=>setUser(data.session?.user.email||data.session?.user.id||''));
  const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>setUser(session?.user.email||session?.user.id||''));
  return ()=>subscription.unsubscribe();
 },[]);
 async function auth(){
  const db=getSupabase();if(!db){setMessage(w.unavailable);return;}
  setBusy(true);
  try{
   const r=sent?await db.auth.verifyOtp({email,token:code,type:'email'}):await db.auth.signInWithOtp({email});
   if(r.error)setMessage(w.error);
   else if(sent)setMessage('');
   else {setSent(true);setMessage(w.sent);}
  }finally{setBusy(false);}
 }
 async function signOut(){const db=getSupabase();if(db){await db.auth.signOut();setUser('');}}
 return <main><h1 className="text-3xl font-black mt-6">{ar?'حسابي':'My account'}</h1>
 <section className="panel grid gap-3">
 {user?<><p dir="auto">{user}</p>
 <nav className="account-services">
  {([{href:'/inspection',label:ar?'الفحص الذكي':'Inspection',Icon:ScanLine},
   {href:'/rewards',label:ar?'المكافآت':'Rewards',Icon:Gift},
   {href:'/wallet',label:ar?'محفظتي':'Wallet',Icon:Wallet},
   {href:'/sell',label:ar?'بيع منتج':'Sell an item',Icon:Package}]).map(({href,label,Icon})=>
    <Link key={href} href={href}><Icon size={20}/><span>{label}</span></Link>)}
 </nav><ProfileEditor/><div className="actions"><span>{ar?'المظهر':'Appearance'}</span><Appearance/></div><PasskeyAction register/><MarketSettings/><Link className="pill" href="/offers">{ar?'العروض':'Offers'}</Link>
 <Link className="pill" href="/wallet">{w.wallet}</Link><button className="secondary" onClick={()=>void signOut()}>{ar?'تسجيل الخروج':'Sign out'}</button></>:
 <><h2>{w.signin}</h2><SocialSignIn/>
 <input className="field" type="email" placeholder={w.email} value={email} onChange={e=>setEmail(e.target.value)}/>
 {sent&&<input className="field" placeholder={w.code} value={code} onChange={e=>setCode(e.target.value)}/>}
 <button className="primary" disabled={busy||!email||(sent&&!code)} onClick={()=>void auth()}>{sent?w.verify:w.send}</button></>}
 {message&&<p role="status">{message}</p>}
 </section></main>;
}
