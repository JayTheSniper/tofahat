'use client';
import { useEffect, useState } from 'react';
import { useLocale } from './site';
import type { PublicAuction } from '@/lib/arena';
import { money } from '@/lib/market';
import { AgencyBid } from './agency-bid';

export function FomoCopilot(){
 const locale=useLocale(),ar=locale==='ar';
 const [photo,setPhoto]=useState(''),[query,setQuery]=useState(''),[budget]=useState('');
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
 function dictate(){
  type Recognition={lang:string;onresult:((event:{results:{[index:number]:{[index:number]:{transcript:string}}}})=>void)|null;onerror:((event:unknown)=>void)|null;start:()=>void};
  const w=window as unknown as {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
  const Speech=w.SpeechRecognition||w.webkitSpeechRecognition;
  if(!Speech){setStatus(ar?'الإملاء الصوتي غير متاح في هذا المتصفح.':'Voice input is unavailable in this browser.');return;}
  const recognition=new Speech();recognition.lang=ar?'ar-EG':'en-US';
  recognition.onresult=e=>setQuery(e.results[0][0].transcript);
  recognition.onerror=()=>setStatus(ar?'تعذر تشغيل الإملاء.':'Voice input unavailable.');
  try{recognition.start();}catch{setStatus(ar?'تعذر تشغيل الإملاء.':'Voice input unavailable.');}
 }
 const prices=rows.map(a=>a.highest_piasters??a.start_piasters).sort((a,b)=>a-b);
 const median=prices.length?Math.round((prices[Math.floor((prices.length-1)/2)]+prices[Math.floor(prices.length/2)])/2):null;
 const eligible=rows.filter(a=>(a.highest_piasters??a.start_piasters)<=Number(budget)*100);
 return <main className="form-page copilot-page"><h1>Speak to Fomo</h1>
  <p>{ar?'قارن أسعار المزادات باسم المنتج. تبقى الصورة للمعاينة على جهازك.':'Compare auction prices by product name. Photos stay on your device.'}</p>
  <form onSubmit={e=>void compare(e)}>
   <label>{ar?'صورة المنتج':'Product photo'}<input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];setPhoto(file?URL.createObjectURL(file):'');}}/></label>
   {photo&&<div className="copilot-photo" style={{backgroundImage:'url("'+photo+'")'}} role="img" aria-label={ar?'معاينة الصورة':'Photo preview'}/>}
   <label>{ar?'اسم المنتج أو الموديل':'Product name or model'}<input className="field" required value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <button type="button" className="pill" onClick={dictate}>{ar?'أملِ اسم المنتج صوتياً':'Dictate product name'}</button>
   <button className="primary">{ar?'قارن الأسعار':'Compare prices'}</button>
  </form>
  {status&&<p role="status">{status}</p>}
  {median!==null&&<p>{ar?'السعر الوسيط للمزادات المطابقة':'Median matching auction price'} · <strong>{money(median,locale)}</strong></p>}
  {Number(budget)>0&&eligible.length>0&&<p>{ar?'عروض ضمن الميزانية':'Within budget'} {eligible.length}</p>}
  <AgencyBid/>
 </main>;
}
