'use client';
import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { getSupabase } from '@/lib/supabase';
import { qrDataUrl } from '@/lib/venue-qr';
import type { Currency } from '@/lib/monetization';
import { useLocale } from './site';
type Revenue={tier:'certified'|'gold'|'diamond';percent:number;referrals:number;activeStores:number;
 entries:Array<{currency:Currency;bucket:string;amount:string}>;pending:Array<{currency:Currency;amount:string}>};
export function PartnerBrackets(){
 const ar=useLocale()==='ar';
 return <section className="panel partner-public-brackets">
  <h2>{ar?'عمولات شركاء فوموديل':'FomoDeal partner commissions'}</h2>
  <p>{ar?'من كل رسوم المنصة، ٥٠٪ للخزينة و٥٠٪ لمكافآت الشركاء. كل عمولة نصفها نقد ونصفها رصيد فوموديل لمدة ٦٠ يوماً.':
   'Each platform fee is split 50% treasury and 50% partner rewards. Partner commissions are half cash and half FomoDeal credits valid for 60 days.'}</p>
  <div className="partner-tier-grid">
   {([['Certified','1–10',15],['Gold','11–30',22],['Diamond','31+',30]] as const).map(([name,range,percent])=>
    <article key={name}><strong>{name}</strong><span>{range} · {percent}%</span><small>{percent/2}% {ar?'نقد':'cash'} + {percent/2}% {ar?'رصيد':'credits'}</small></article>)}
  </div>
  <p className="muted">{ar?'المستوى الثاني ٧٪–١٠٪ من الرسوم. الإحالة فعّالة ١٢ شهراً، والتجديد السنوي يتطلب ١٢ متجراً نشطاً.':
   'Tier 2 earns 7–10% of the platform fee. Attribution lasts 12 months, renewable with 12 active stores.'}</p>
 </section>;
}
export function PartnerRevenuePanel({referral}:{referral:string}){
 const ar=useLocale()==='ar';
 const [data,setData]=useState<Revenue|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [qr,setQr]=useState(''),[currency,setCurrency]=useState<Currency>('EGP');
 const headers=useCallback(async()=>{const db=getSupabase();if(!db)return null;
  const {data:{session}}=await db.auth.getSession();return session?{Authorization:'Bearer '+session.access_token}:null;},[]);
 const refresh=useCallback(async()=>{
  const h=await headers();if(!h)return;
  try{const r=await fetch('/api/monetization/partners',{headers:h,cache:'no-store'});
   if(!r.ok)return;const result=await r.json() as Revenue;setData(result);
  }catch{}
 },[headers]);
 useEffect(()=>{
  queueMicrotask(()=>void refresh());const focus=()=>void refresh();window.addEventListener('focus',focus);
  return ()=>window.removeEventListener('focus',focus);
 },[refresh]);
 const link=referral?'https://fomodeal.com/join?ref='+encodeURIComponent(referral):'';
 useEffect(()=>{if(!link)return;try{const image=qrDataUrl(link);queueMicrotask(()=>setQr(image));}catch{}},[link]);
 const cash=Number(data?.entries.find(e=>e.currency===currency&&e.bucket==='cash')?.amount||0);
 const pending=Number(data?.pending.find(e=>e.currency===currency)?.amount||0);
 const available=Math.max(0,cash-pending);
 async function cashout(){
  const h=await headers();if(!h||!available)return;setBusy(true);setMessage('');
  try{const r=await fetch('/api/monetization/partners',{method:'POST',headers:{...h,'Content-Type':'application/json'},
   body:JSON.stringify({currency,amount:available})});
   setMessage(r.ok?(ar?'سُجل طلب السحب.':'Cash-out request recorded.'):(ar?'تعذر طلب السحب.':'Cash-out request failed.'));await refresh();
  }catch{setMessage(ar?'تعذر الاتصال.':'Could not connect.');}finally{setBusy(false);}
 }
 if(!data)return null;
 return <section className="panel commerce-checkout">
  <h2>{ar?'إيرادات الترويج والتوثيق':'Boost & verification earnings'}</h2>
  <p>{data.tier} · {data.percent}% · {data.referrals} {ar?'إحالة':'referrals'} · {data.activeStores} {ar?'متجر نشط':'active stores'}</p>
  {data.entries.map(e=><p key={e.currency+e.bucket}>{e.bucket==='cash'?(ar?'نقد':'Cash'):(ar?'رصيد':'Credits')} · {(Number(e.amount)/100).toFixed(2)} {e.currency}</p>)}
  <label>{ar?'عملة السحب':'Cash-out currency'}<select className="field" value={currency} onChange={e=>setCurrency(e.target.value as Currency)}>
   {['EGP','SAR','AED','USD'].map(c=><option key={c}>{c}</option>)}</select></label>
  <button className="secondary" disabled={busy||!available} onClick={()=>void cashout()}>{ar?'طلب سحب':'Request cash-out'} · {(available/100).toFixed(2)} {currency}</button>
  {qr&&<div className="partner-qr"><Image src={qr} alt={ar?'رمز رابط الإحالة':'Referral QR code'} width={148} height={148} unoptimized/><a href={link}>{ar?'رابط الإحالة':'Referral link'}</a></div>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
