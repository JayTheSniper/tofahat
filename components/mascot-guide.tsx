'use client';
import { CharacterArt } from './brand-art';
import { FomoPose, sceneForPath } from './fomo-pose';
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
 const tips=ar?['أهلاً بك! أنا شخصية فومو ديل، وحامل جرس المزاد.','حين تصل مزايدة جديدة، أقرع الجرس وأعلن السعر.','حتى الجرس يحتاج ثانية لالتقاط أنفاسه! راجع السعر والوقت.']:
  ['Hello! I am the Fomo Deal character.','The bell announces new bids in the auction stage.','Check the price and time before bidding.'];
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
     speak(ar?'جرس فومو ديل! المزايد '+alias+' قدّم '+amount:'Fomo Deal bell! Bidder '+alias+' offered '+amount);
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
  {open&&<section className="guide-panel" aria-label={ar?'مساعد فومو ديل':'Fomo Deal guide'}>
   <div className="header"><strong>{ar?'فومو ديل · مساعد فومو ديل':'Fomo Deal · Fomo Deal assistant'}</strong><button onClick={()=>setOpen(false)} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
   <div className="guide-scene">
    <FomoPose scene={sceneForPath(path)} className="guide-pose"/>
    <div><strong>{ar?'فومو ديل':'Fomo Deal'}</strong><p role="status">{tips[step]}</p></div>
   </div>
   <form className="guide-task" onSubmit={e=>{
    e.preventDefault();
    if(!request.trim())return;
    setTask(resolveTofahaTask(request,ar));changePose();
   }}>
    <input value={request} maxLength={120} onChange={e=>setRequest(e.target.value)}
      placeholder={ar?'اطلب مهمة من فومو ديل':'Ask Fomo Deal for a task'} aria-label={ar?'طلبك لفومو ديل':'Your task for Fomo Deal'}/>
    <button className="primary" disabled={!request.trim()} aria-label={ar?'إرسال الطلب':'Submit task'}><Send size={16}/></button>
   </form>
   {task&&<a className="pill guide-result" href={task.href} onClick={()=>setOpen(false)}>{task.label} ↗</a>}
   <div className="guide-suggestions">
    {(['/auctions','/inspection','/kit'] as const).map((href,i)=><Link key={href} className="pill" href={href} onClick={()=>setOpen(false)}>{(ar?['المزادات','الفحص','كيت']:['Auctions','Inspection','Kit'])[i]}</Link>)}
   </div>
   <div className="guide-actions">
    <button className="pill" onClick={()=>{setStep((step+1)%tips.length);changePose();}}>{ar?'نصيحة أخرى':'Another tip'}</button>
    <button className="pill" aria-pressed={voice} onClick={toggleVoice}><Volume2 size={16}/> {voice?(ar?'إيقاف الصوت':'Mute'):(ar?'تفعيل الصوت':'Enable voice')}</button>
    <Link className="primary" href="/auctions" onClick={()=>setOpen(false)}><Bell size={16}/> {ar?'المزادات':'Auctions'}</Link>
   </div>
  </section>}
  <button className="guide-toggle" onClick={()=>{setOpen(!open);changePose();}} aria-expanded={open} aria-label={ar?'افتح شخصية فومو ديل':'Open Fomo Deal character'}>
   <CharacterArt pose={pose}/>
  </button>
 </aside>;
}
