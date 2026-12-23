'use client';
import { CharacterArt } from './brand-art';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Volume2, X, Send } from 'lucide-react';
import { useCharacterPose } from './use-character-pose';
import { resolveTofahaTask, type TofahaTask } from '@/lib/tofaha-tasks';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/market';

export function MascotGuide(){
 const ar=useLocale()==='ar',locale=ar?'ar':'en',path=usePathname();
 const [open,setOpen]=useState(false),[voice,setVoice]=useState(false),[step,setStep]=useState(0);
 const {pose,changePose}=useCharacterPose('guide');
 const [request,setRequest]=useState(''),[task,setTask]=useState<TofahaTask|null>(null);
 const last=useRef<Record<string,number>>({});
 const tips=ar?['أهلاً، أنا مساعد فوموديل. كيف أساعدك؟','حين تصل مزايدة جديدة، أقرع الجرس وأعلن السعر.','راجع السعر والوقت قبل تأكيد المزايدة.']:
  ['Hi, I’m your FomoDeal assistant. How can I help?','The bell announces new bids in the market stage.','Check the price and time before confirming a bid.'];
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
     speak(ar?'جرس فوموديل! المزايد '+alias+' قدّم '+amount:'FomoDeal bell! Bidder '+alias+' offered '+amount);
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
  {open&&<section className="guide-panel" aria-label={ar?'مساعد فوموديل':'FomoDeal assistant'}>
   <div className="header"><strong>{ar?'مساعد فوموديل':'FomoDeal assistant'}</strong><button onClick={()=>setOpen(false)} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
   <div className="guide-scene">
    <CharacterArt pose={pose}/>
    <div><strong>{ar?'فوموديل':'FomoDeal'}</strong><p role="status">{tips[step]}</p></div>
   </div>
   <form className="guide-task" onSubmit={e=>{
    e.preventDefault();
    if(!request.trim())return;
    setTask(resolveTofahaTask(request,ar));changePose();
   }}>
    <input value={request} maxLength={120} onChange={e=>setRequest(e.target.value)}
      placeholder={ar?'اطلب مساعدة من فوموديل':'Ask FomoDeal for help'} aria-label={ar?'طلبك لمساعد فوموديل':'Your request for the FomoDeal assistant'}/>
    <button className="primary" disabled={!request.trim()} aria-label={ar?'إرسال الطلب':'Submit task'}><Send size={16}/></button>
   </form>
   {task&&<a className="pill guide-result" href={task.href} onClick={()=>setOpen(false)}>{task.label} ↗</a>}
   <div className="guide-suggestions">
    {(['/auctions','/inspection','/kit'] as const).map((href,i)=><Link key={href} className="pill" href={href} onClick={()=>setOpen(false)}>{(ar?['الأسواق','الفحص','كيت']:['Markets','Inspection','Kit'])[i]}</Link>)}
   </div>
   <div className="guide-actions">
    <button className="pill" onClick={()=>{setStep((step+1)%tips.length);changePose();}}>{ar?'نصيحة أخرى':'Another tip'}</button>
    <button className="pill" aria-pressed={voice} onClick={toggleVoice}><Volume2 size={16}/> {voice?(ar?'إيقاف الصوت':'Mute'):(ar?'تفعيل الصوت':'Enable voice')}</button>
    <Link className="primary" href="/auctions" onClick={()=>setOpen(false)}><Bell size={16}/> {ar?'الأسواق':'Markets'}</Link>
   </div>
  </section>}
  <button className="guide-toggle" onClick={()=>{setOpen(!open);changePose();}} aria-expanded={open} aria-label={ar?'افتح مساعد فوموديل':'Open FomoDeal assistant'}>
   <CharacterArt pose={pose}/>
  </button>
 </aside>;
}
