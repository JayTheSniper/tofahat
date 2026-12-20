'use client';
import { CharacterArt } from './brand-art';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Volume2, X } from 'lucide-react';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/market';

export function MascotGuide(){
 const ar=useLocale()==='ar',locale=ar?'ar':'en',path=usePathname();
 const [open,setOpen]=useState(false),[voice,setVoice]=useState(false),[step,setStep]=useState(0);
 const last=useRef<Record<string,number>>({});
 const tips=ar?['أهلاً بك! أنا شخصية تفاحات، وحامل جرس المزاد.','حين تصل مزايدة جديدة، أقرع الجرس وأعلن السعر.','حتى الجرس يحتاج ثانية لالتقاط أنفاسه! راجع السعر والوقت.']:
  ['Hello! I am the Tofahat character.','The bell announces new bids in the auction stage.','Check the price and time before bidding.'];
 const speak=useCallback((text:string)=>{
  if(!('speechSynthesis' in window))return;
  window.speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(text);utterance.lang=ar?'ar-EG':'en-US';
  window.speechSynthesis.speak(utterance);
 },[ar]);
 useEffect(()=>{
  if(!voice||path==='/auctions')return;
  let live=true;
  const poll=async()=>{
   if(document.hidden)return;
   const db=getSupabase();if(!db)return;
   const {data,error}=await db.rpc('live_bidding_feed_v1');
   if(!live||error||!data?.auctions)return;
   const next:Record<string,number>={};
   for(const a of data.auctions as {id:string;highest_piasters:number|null;events:{alias:string}[]}[]){
    if(a.highest_piasters===null)continue;
    next[a.id]=a.highest_piasters;
    if(last.current[a.id]!==undefined && a.highest_piasters>last.current[a.id]){
     const amount=money(a.highest_piasters,locale),alias=a.events[0]?.alias||'';
     speak(ar?'جرس تفاحات! المزايد '+alias+' قدّم '+amount:'Tofahat bell! Bidder '+alias+' offered '+amount);
    }
   }
   last.current=next;
  };
  void poll();const timer=window.setInterval(()=>void poll(),15000);
  return ()=>{live=false;clearInterval(timer);};
 },[voice,path,ar,locale,speak]);
 useEffect(()=>()=>{if('speechSynthesis' in window)window.speechSynthesis.cancel();},[]);
 function toggleVoice(){
  const next=!voice;setVoice(next);last.current={};
  if(next)speak(ar?'الصوت مفعّل. سأعلن المزايدات الجديدة.':'Voice enabled. I will announce new bids.');
  else if('speechSynthesis' in window)window.speechSynthesis.cancel();
 }
 return <aside className="mascot-guide">
  {open&&<section className="guide-panel" aria-label={ar?'مساعد تفاحات':'Tofahat guide'}>
   <div className="header"><strong>{ar?'شخصية تفاحات':'Tofahat character'}</strong><button onClick={()=>setOpen(false)} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
   <p role="status">{tips[step]}</p>
   <div className="guide-actions">
    <button className="pill" onClick={()=>setStep((step+1)%tips.length)}>{ar?'نصيحة أخرى':'Another tip'}</button>
    <button className="pill" aria-pressed={voice} onClick={toggleVoice}><Volume2 size={16}/> {voice?(ar?'إيقاف الصوت':'Mute'):(ar?'تفعيل الصوت':'Enable voice')}</button>
    <Link className="primary" href="/auctions" onClick={()=>setOpen(false)}><Bell size={16}/> {ar?'المزادات':'Auctions'}</Link>
   </div>
  </section>}
  <button className="guide-toggle" onClick={()=>setOpen(!open)} aria-expanded={open} aria-label={ar?'افتح شخصية تفاحات':'Open Tofahat character'}>
   <CharacterArt pose={open?(step%2?'seated':'point'):'rest'}/>
  </button>
 </aside>;
}
