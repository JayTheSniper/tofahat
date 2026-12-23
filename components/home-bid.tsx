'use client';
import { useState } from 'react';
import Link from 'next/link';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { ShareButton } from './share-button';
import { reactMascot } from '@/lib/mascot-events';
export function HomeBid({id,minimum,onBid,listingId,title,endsAt}:{id:string;minimum:number;onBid:()=>void;listingId?:string;title?:string;endsAt?:string}){
 const ar=useLocale()==='ar';
 const [submitted,setSubmitted]=useState(false);
 const [amount,setAmount]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[login,setLogin]=useState(false);
 async function submit(){
  const value=amount?Math.round(Number(amount)*100):minimum;
  if(!Number.isSafeInteger(value)||value<minimum||value>1000000000){setMessage(ar?'أدخل قيمة مزايدة صحيحة.':'Enter a valid bid.');return;}
  const db=getSupabase();if(!db){setMessage(ar?'الخدمة غير متاحة.':'Service unavailable.');return;}
  setBusy(true);setMessage('');
  try{
   const {data:{user}}=await db.auth.getUser();
   if(!user){setLogin(true);setMessage(ar?'سجل الدخول للمزايدة.':'Sign in to bid.');return;}
   const {data:{session}}=await db.auth.getSession();
   if(!session?.access_token){setMessage(ar?'انتهت الجلسة. سجّل الدخول مجدداً.':'Session expired. Sign in again.');return;}
   const response=await fetch('/api/auctions/bid',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},
    body:JSON.stringify({auctionId:id,amountPiasters:value,requestId:crypto.randomUUID()})});
   if(!response.ok){setMessage(ar?'تعذر تسجيل المزايدة. حدّث السعر وتحقق من أن السوق ما زال مفتوحاً.':'Bid failed. Refresh the price and confirm that the market is still open.');return;}
   setAmount('');setSubmitted(true);reactMascot('bid');setMessage(ar?'تم تسجيل العرض.':'Offer recorded.');onBid();
   if(!sessionStorage.getItem('fomodeal-first-bid-alert-prompted')){sessionStorage.setItem('fomodeal-first-bid-alert-prompted','1');window.dispatchEvent(new Event('fomodeal-install'));}
  }finally{setBusy(false);}
 }
 return <><form className="home-bid" onSubmit={e=>{e.preventDefault();void submit();}}>
  <input type="number" min={minimum/100} step=".01" value={amount} onChange={e=>setAmount(e.target.value)} placeholder={String(minimum/100)} aria-label={ar?'قيمة المزايدة':'Bid amount'}/>
  <button className="primary" disabled={busy}>{ar?'زايد الآن':'Place bid'}</button>
  {message&&<p role="status">{message} {login&&<Link href="/account">{ar?'دخول':'Sign in'}</Link>}</p>}
 </form>
  {submitted&&listingId&&<ShareButton path={'/listing/'+listingId} title={title} endsAt={endsAt} bar/>}
 </>;
}
