'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Camera, Mic, Search, Send, Sparkles, X } from 'lucide-react';
import { CharacterArt, MascotStage } from './brand-art';
import { OPEN_COPILOT } from '@/lib/mascot-events';
import { useLocale } from './site';
import { money } from '@/lib/market';
import { localComparablePrice, scoutAuctions, type ArenaAuction } from '@/lib/arena';

type SpeechResult={results:{[index:number]:{[index:number]:{transcript:string}}}};
type SpeechInput={lang:string;onresult:((event:SpeechResult)=>void)|null;onerror:(()=>void)|null;start:()=>void;stop:()=>void};
type SpeechWindow=Window & {SpeechRecognition?:new()=>SpeechInput;webkitSpeechRecognition?:new()=>SpeechInput};

export function FomoAgent(){
 const locale=useLocale(),ar=locale==='ar',dialog=useRef<HTMLDialogElement>(null),router=useRouter();
 const [tab,setTab]=useState<'scout'|'photo'|'bid'>('scout');
 const [query,setQuery]=useState(''),[model,setModel]=useState(''),[cap,setCap]=useState('');
 const [photo,setPhoto]=useState(''),[message,setMessage]=useState(''),[results,setResults]=useState<ArenaAuction[]|null>(null);
 const [busy,setBusy]=useState(false),[estimate,setEstimate]=useState<number|null>(null),[source,setSource]=useState<'live'|'demo'>('live');
 const speech=useRef<SpeechInput|null>(null);
 useEffect(()=>()=>{if(photo)URL.revokeObjectURL(photo);},[photo]);
 useEffect(()=>()=>speech.current?.stop(),[]);
 useEffect(()=>{
  const open=()=>{if(!dialog.current?.open)dialog.current?.showModal();};
  window.addEventListener(OPEN_COPILOT,open);return ()=>window.removeEventListener(OPEN_COPILOT,open);
 },[]);
 async function feed(){
  const res=await fetch('/api/agent/live-auctions',{cache:'no-store'});
  if(!res.ok)throw new Error('unavailable');
  const data=await res.json() as {auctions:ArenaAuction[]};
  return Array.isArray(data.auctions)?data.auctions:[];
 }
 async function scout(){
  if(!query.trim())return;
  setBusy(true);setMessage('');setResults(null);
  try{setResults(scoutAuctions(await feed(),query,Date.now()).slice(0,5));}
  catch{setMessage(ar?'تعذر تحميل المزادات المباشرة.':'Live auctions are unavailable.');}
  finally{setBusy(false);}
 }
 async function valuation(){
  if(!model.trim()||!photo)return;
  setBusy(true);setEstimate(null);setMessage('');
  try{
   const matches=scoutAuctions(await feed(),model,Date.now());
   const prices=matches.map(a=>a.highest_piasters??a.start_piasters).sort((a,b)=>a-b);
   if(prices.length){
    setSource('live');setEstimate(Math.round((prices[Math.floor((prices.length-1)/2)]+prices[Math.ceil((prices.length-1)/2)])/2));
   }else{
    const fallback=localComparablePrice(model);
    if(fallback!==null){setSource('demo');setEstimate(fallback);}
    else setMessage(ar?'لا توجد أسعار مقارنة متاحة لهذا الموديل.':'No comparable prices are available for this model.');
   }
  }catch{
   const fallback=localComparablePrice(model);
   if(fallback!==null){setSource('demo');setEstimate(fallback);}
   else setMessage(ar?'تعذر تحميل الأسعار المقارنة.':'Comparable prices are unavailable.');
  }
  finally{setBusy(false);}
 }
 function useEstimate(){
  if(estimate===null)return;
  try{
   sessionStorage.setItem('fomodeal-sell-draft',JSON.stringify({title:model.trim(),price:estimate/100,source}));
   dialog.current?.close();router.push('/sell');
  }catch{setMessage(ar?'تعذر حفظ المسودة.':'Unable to save the draft.');}
 }
 function listen(){
  const w=window as SpeechWindow,Ctor=w.SpeechRecognition||w.webkitSpeechRecognition;
  if(!Ctor){setMessage(ar?'الإملاء الصوتي غير مدعوم هنا. اكتب سؤالك.':'Voice input is unavailable here. Type your question.');return;}
  speech.current?.stop();const input=new Ctor();speech.current=input;input.lang=ar?'ar-EG':'en-US';
  input.onresult=e=>setQuery(e.results[0][0].transcript);input.onerror=()=>setMessage(ar?'تعذر تشغيل الصوت.':'Voice input failed.');
  try{input.start();}catch{setMessage(ar?'تعذر تشغيل الصوت.':'Voice input failed.');}
 }
 function draft(){
  const value=Number(cap);
  if(!model.trim()||!Number.isFinite(value)||value<=0)return;
  try{localStorage.setItem('fomodeal-bid-draft',JSON.stringify({model:model.trim(),cap:value}));}catch{}
  setMessage(ar?'حُفظت مسودة محليًا. المزايدة التلقائية غير مفعلة.':'Draft saved on this device. Automatic bidding is not enabled.');
 }
 function openAgent(){
  try{
   const saved=JSON.parse(localStorage.getItem('fomodeal-bid-draft')||'null');
   if(saved&&typeof saved.model==='string'&&typeof saved.cap==='number'){setModel(saved.model);setCap(String(saved.cap));}
  }catch{}
  dialog.current?.showModal();
 }
 function switchTab(next:typeof tab){setTab(next);setMessage('');setResults(null);setEstimate(null);}
 return <aside className="fomo-agent">
  <button className="agent-launch" onClick={openAgent} aria-label={ar?'مساعد فومو الذكي':'Ask Fomo Agent'}>
   <CharacterArt/><span><Sparkles size={13}/></span>
  </button>
  <dialog ref={dialog} className="action-sheet agent-sheet" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
   <div className="sheet-inner">
    <div className="sheet-header"><strong>{ar?'مساعد فومو الذكي':'Fomo Agent'}</strong>
     <button className="pill" onClick={()=>dialog.current?.close()} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
    <div className="agent-intro"><MascotStage base="round"/><p>{ar?'اسألني عن المزادات أو قارن الأسعار المتاحة.':'Ask about live auctions or compare available prices.'}</p></div>
    <div className="agent-tabs" role="group" aria-label={ar?'مهام المساعد':'Agent tasks'}>
     {(['scout','photo','bid'] as const).map((t,i)=><button key={t} className={tab===t?'selected':''} onClick={()=>switchTab(t)}>
      {(ar?['البحث','تسعير بالصور','مسودة مزايدة']:['Scout','Photo pricing','Bid draft'])[i]}</button>)}
    </div>
    {tab==='scout'&&<form className="agent-form" onSubmit={e=>{e.preventDefault();void scout();}}>
     <label>{ar?'ابحث في المزادات اللحظية':'Search live auctions'}
      <input className="field" value={query} maxLength={120} onChange={e=>setQuery(e.target.value)} placeholder={ar?'أرخص آيفون في القاهرة':'Cheapest iPhone in Cairo'}/></label>
     <div className="actions"><button type="button" className="secondary" onClick={listen}><Mic size={16}/> {ar?'صوت':'Voice'}</button>
      <button className="primary" disabled={busy||!query.trim()}><Search size={16}/> {ar?'ابحث':'Search'}</button></div>
    </form>}
    {tab==='photo'&&<form className="agent-form" onSubmit={e=>{e.preventDefault();void valuation();}}>
     <label><Camera size={17}/> {ar?'أضف صورة للسلعة':'Add an item photo'}
      <input type="file" accept="image/*" capture="environment" onChange={e=>{
       const f=e.target.files?.[0];setPhoto(f?URL.createObjectURL(f):'');setEstimate(null);
      }}/></label>
     {photo&&<Image className="agent-photo" src={photo} width={300} height={150} unoptimized alt={ar?'معاينة الصورة':'Photo preview'}/>}
     <label>{ar?'الموديل للمقارنة':'Model for comparison'}<input className="field" value={model} maxLength={80} onChange={e=>{setModel(e.target.value);setEstimate(null);}} placeholder="iPhone 15 Pro"/></label>
     <p className="muted">{ar?'الصورة للمعاينة على جهازك. التقدير يعتمد على أسعار المزادات المطابقة.':'The photo stays on your device. Estimates use matching live auction prices.'}</p>
     <button className="primary" disabled={busy||!photo||!model.trim()}>{ar?'قارن الأسعار':'Compare prices'}</button>
    </form>}
    {tab==='bid'&&<form className="agent-form" onSubmit={e=>{e.preventDefault();draft();}}>
     <label>{ar?'الموديل':'Model'}<input className="field" value={model} maxLength={80} onChange={e=>setModel(e.target.value)}/></label>
     <label>{ar?'الحد الأقصى بالجنيه':'Maximum EGP'}<input className="field" type="number" min="1" max="10000000" value={cap} onChange={e=>setCap(e.target.value)}/></label>
     <p className="muted">{ar?'المسودة لا تنفذ مزايدات تلقائية.':'A draft does not place automatic bids.'}</p>
     <button className="primary" disabled={!model.trim()||Number(cap)<=0}><Send size={16}/> {ar?'احفظ المسودة':'Save draft'}</button>
    </form>}
    {message&&<p role="status">{message}</p>}
    {estimate!==null&&<div className="arena-notice">
     <p>{source==='live'?(ar?'وسيط أسعار المزادات المطابقة':'Median matching auction price'):(ar?'مرجع توضيحي محلي':'Illustrative local reference')} · {money(estimate,locale)}</p>
     <button className="primary" onClick={useEstimate}>{ar?'استخدم كمسودة إعلان':'Use in listing draft'}</button>
     <p className="muted">{ar?'راجع السعر قبل النشر. الصورة لم تُحلل آلياً.':'Review the price before publishing. The photo was not analyzed by AI.'}</p>
    </div>}
    {results&&<div className="agent-results">{results.length?results.map(a=><Link key={a.id} href={'/#auction-'+a.id} onClick={()=>dialog.current?.close()}>
     {a.title} · {money(a.highest_piasters??a.start_piasters,locale)}</Link>):<p>{ar?'لا توجد نتائج مطابقة.':'No matching auctions.'}</p>}</div>}
   </div>
  </dialog>
 </aside>;
}
