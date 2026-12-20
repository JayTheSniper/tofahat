'use client';
import { useEffect, useState } from 'react';
import { useLocale } from './site';
import type { PublicAuction } from '@/lib/arena';
import { money } from '@/lib/market';

export function FomoCopilot(){
 const locale=useLocale(),ar=locale==='ar';
 const [photo,setPhoto]=useState(''),[query,setQuery]=useState(''),[budget,setBudget]=useState('');
 const [rows,setRows]=useState<PublicAuction[]>([]),[status,setStatus]=useState('');
 useEffect(()=>()=>{if(photo)URL.revokeObjectURL(photo);},[photo]);
 async function compare(e:React.FormEvent){
  e.preventDefault();setStatus(ar?'جار المقارنة…':'Comparing…');setRows([]);
  try{
   const res=await fetch('/api/agent/live-auctions');
   if(!res.ok)throw new Error();
   const data=await res.json() as {auctions:PublicAuction[]};
   const matches=data.auctions.filter(a=>a.title.toLowerCase().includes(query.trim().toLowerCase()));
   setRows(matches);setStatus(matches.length?'':ar?'لا توجد أسعار مقارنة حالياً.':'No comparable prices available.');
  }catch{setStatus(ar?'تعذر تحميل الأسعار.':'Unable to load prices.');}
 }
 const prices=rows.map(a=>a.highest_piasters??a.start_piasters).sort((a,b)=>a-b);
 const median=prices.length?Math.round((prices[Math.floor((prices.length-1)/2)]+prices[Math.floor(prices.length/2)])/2):null;
 const eligible=rows.filter(a=>(a.highest_piasters??a.start_piasters)<=Number(budget)*100);
 return <main className="form-page copilot-page"><h1>Speak to Fomo</h1>
  <p>{ar?'قارن أسعار المزادات باستخدام اسم المنتج وصورته.':'Compare auction prices using a product name and photo.'}</p>
  <form onSubmit={e=>void compare(e)}>
   <label>{ar?'صورة المنتج':'Product photo'}<input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];setPhoto(file?URL.createObjectURL(file):'');}}/></label>
   {photo&&<div className="copilot-photo" style={{backgroundImage:'url("'+photo+'")'}} role="img" aria-label={ar?'معاينة الصورة':'Photo preview'}/>}
   <label>{ar?'اسم المنتج أو الموديل':'Product name or model'}<input className="field" required value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <button className="primary">{ar?'قارن الأسعار':'Compare prices'}</button>
  </form>
  {status&&<p role="status">{status}</p>}
  {median!==null&&<p>{ar?'السعر الوسيط للمزادات المطابقة':'Median matching auction price'} · <strong>{money(median,locale)}</strong></p>}
  <section><h2>{ar?'مزايدة تلقائية بالوكالة':'Smart Agency Auto-Bids'}</h2>
   <p>{ar?'خطط للمزايدة ضمن ميزانيتك. يتطلب تقديم العرض تأكيدك في المزاد.':'Plan bids within your budget. Confirm any bid in the auction.'}</p>
   <label>{ar?'الحد الأقصى للميزانية (ج.م)':'Maximum budget (EGP)'}<input className="field" type="number" min="1" value={budget} onChange={e=>setBudget(e.target.value)}/></label>
   {Number(budget)>0&&eligible.map(a=><p key={a.id}><a className="pill" href={'/listing/'+encodeURIComponent(a.listing_id)}>{a.title} · {money(a.highest_piasters??a.start_piasters,locale)}</a></p>)}
  </section>
 </main>;
}
