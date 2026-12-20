'use client';
import { useState } from 'react';
import Link from 'next/link';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
export function HomeBid({id,minimum,onBid}:{id:string;minimum:number;onBid:()=>void}){
 const ar=useLocale()==='ar';
 const [amount,setAmount]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[login,setLogin]=useState(false);
 async function submit(){
  const value=amount?Math.round(Number(amount)*100):minimum;
  if(!Number.isSafeInteger(value)||value<minimum||value>1000000000){setMessage(ar?'أدخل قيمة مزايدة صحيحة.':'Enter a valid bid.');return;}
  const db=getSupabase();if(!db){setMessage(ar?'الخدمة غير متاحة.':'Service unavailable.');return;}
  setBusy(true);setMessage('');
  try{
   const {data:{user}}=await db.auth.getUser();
   if(!user){setLogin(true);setMessage(ar?'سجل الدخول للمزايدة.':'Sign in to bid.');return;}
   const r=await db.rpc('place_live_bid_v1',{p_auction:id,p_amount:value,p_request:crypto.randomUUID()});
   if(r.error){setMessage(r.error.message.includes('escrow')?(ar?'يلزم تأمين مؤكد متاح.':'Verified escrow is required.'):(ar?'تعذر تسجيل المزايدة. حدّث السعر.':'Bid failed. Refresh the price.'));return;}
   setAmount('');setMessage(ar?'تم تسجيل المزايدة.':'Bid recorded.');onBid();
  }finally{setBusy(false);}
 }
 return <form className="home-bid" onSubmit={e=>{e.preventDefault();void submit();}}>
  <input type="number" min={minimum/100} step=".01" value={amount} onChange={e=>setAmount(e.target.value)} placeholder={String(minimum/100)} aria-label={ar?'قيمة المزايدة':'Bid amount'}/>
  <button className="primary" disabled={busy}>{ar?'زايد الآن':'Place bid'}</button>
  {message&&<p role="status">{message} {login&&<Link href="/welcome">{ar?'دخول':'Sign in'}</Link>}</p>}
 </form>;
}
