'use client';
import { useEffect, useRef, useState } from 'react';
import { Clock3, FlaskConical, Gavel, RotateCcw, Star, X } from 'lucide-react';
import { useLocale } from './site';
import { LotArt } from './lot-art';
import { WinnerShareCard } from './winner-share-card';
import { useRegion } from './regional-settings';
import { matchesRegion } from '@/lib/regions';
import { money } from '@/lib/market';
import { countdown } from '@/lib/arena';
import { reactMascot } from '@/lib/mascot-events';
import { closeDemo, createDemoLots, demoMinimum, demoPhase, demoTime, handoverDemo, jumpDemo,
 placeDemoBid, reviewDemo, type DemoActor, type DemoLot } from '@/lib/arena';

const clock=()=>Date.now();
const KEY='fomodeal-local-auction-sandbox-v1';
export function DemoArena(){
 const locale=useLocale(),ar=locale==='ar',region=useRegion();
 const [lots,setLots]=useState<DemoLot[]>([]),[now,setNow]=useState(0);
 const [selected,setSelected]=useState(''),[amount,setAmount]=useState(''),[rating,setRating]=useState(5);
 const [comment,setComment]=useState(''),[message,setMessage]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 const ended=useRef(new Set<string>());
 useEffect(()=>{
  const initial=window.setTimeout(()=>{
   const t=clock();setNow(t);
   try{
    const saved=JSON.parse(sessionStorage.getItem(KEY)||'null');
    if(Array.isArray(saved)&&saved.length===8&&saved.every(x=>typeof x?.id==='string'&&typeof x?.endsAt==='number'&&typeof x?.clockOffset==='number')){
     setLots(saved as DemoLot[]);return;
    }
   }catch{}
   setLots(createDemoLots(t));
  },0);
  const timer=window.setInterval(()=>setNow(clock()),1000);
  return ()=>{clearTimeout(initial);clearInterval(timer);};
 },[]);
 useEffect(()=>{if(lots.length)try{sessionStorage.setItem(KEY,JSON.stringify(lots));}catch{}},[lots]);
 useEffect(()=>{
  if(!now)return;
  for(const item of lots){
   if(item.stage==='open'&&demoTime(item,now)>=item.endsAt&&!ended.current.has(item.id)){
    ended.current.add(item.id);reactMascot(item.leader==='you'?'win':'end');
   }
  }
 },[lots,now]);
 const lot=lots.find(x=>x.id===selected);
 const phase=lot?demoPhase(lot,now):null;
 function open(id:string){
  setSelected(id);setAmount('');setRating(5);setComment('');setMessage('');
  dialog.current?.showModal();
 }
 function update(fn:(lot:DemoLot)=>DemoLot){setLots(old=>old.map(x=>x.id===selected?fn(x):x));}
 function bid(actor:DemoActor){
  if(!lot)return;
  const t=clock(),price=actor==='you'&&amount?Math.round(Number(amount)*100):demoMinimum(lot);
  const result=placeDemoBid(lot,actor,price,t);
  setNow(t);
  if(result.error){setMessage(result.error==='closed'?(ar?'انتهت الجولة.':'Round ended.'):(ar?'أدخل مبلغاً عند الحد الأدنى أو أعلى.':'Enter at least the minimum bid.'));return;}
  update(()=>result.lot);setAmount('');reactMascot(result.extended?'overtime':'bid');
  setMessage(result.extended?(ar?'تم تمديد الوقت 30 ثانية ⚡':'Overtime added 30 seconds ⚡'):
   (ar?'سُجلت المزايدة التجريبية.':'Demo bid recorded.'));
 }
 function nearEnd(){if(!lot)return;const t=clock();setNow(t);update(x=>jumpDemo(x,t,15000));setMessage(ar?'انتقل وقت هذه الجولة إلى آخر 15 ثانية.':'This lot is now at its final 15 seconds.');}
 function finish(){const t=clock();setNow(t);update(x=>closeDemo(x,t));reactMascot(lot?.leader==='you'?'win':'end');setMessage('');}
 function handover(){const t=clock();setNow(t);update(x=>handoverDemo(x,t));setMessage('');}
 function review(){const t=clock();setNow(t);update(x=>reviewDemo(x,t,rating,comment));setMessage(ar?'حُفظ التقييم التجريبي في هذه الجلسة.':'Demo review saved for this session.');}
 function reset(){
  const t=clock();ended.current.clear();setNow(t);setLots(createDemoLots(t));setMessage('');dialog.current?.close();reactMascot('start');
 }
 return <>
  <div className="demo-toolbar"><span><FlaskConical size={16}/> {ar?'مختبر المزادات المحلي':'Local auction sandbox'}</span>
   <button className="pill" onClick={reset}><RotateCcw size={15}/> {ar?'إعادة التجربة':'Reset demo'}</button></div>
  {lots.length>0&&!lots.some(x=>matchesRegion(x.city,region))&&<p role="status" className="arena-notice">{ar?'لا توجد جولات تجريبية في المنطقة المختارة.':'No demo lots in the selected region.'}</p>}
  <div className="arena-grid">
   {lots.filter(x=>matchesRegion(x.city,region)).map(x=><article className="arena-card" key={x.id} id={'auction-'+x.id}>
    <div className="arena-art"><LotArt title={x.title} category={x.category}/>
     <span className="lot-status">{ar?'تجريبي':'Demo'}</span>
     <span className="lot-clock" dir="ltr"><Clock3 size={14}/> {countdown(new Date(x.endsAt).toISOString(),demoTime(x,now))}</span>
    </div>
    <div className="arena-card-body">
     <h3 dir="auto">{x.title}</h3><p className="lot-meta">{x.city} · {x.bidCount} {ar?'مزايدات تجريبية':'demo bids'}</p>
     <strong className="lot-price">{money(x.price,locale)}</strong>
     <button className="primary" onClick={()=>open(x.id)}><Gavel size={15}/> {ar?'جرّب المزاد':'Try demo auction'}</button>
    </div>
   </article>)}
  </div>
  <dialog className="action-sheet demo-dialog" ref={dialog} onClose={()=>setSelected('')} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
   {lot&&<div className="sheet-inner">
    <div className="sheet-header"><strong>{ar?'مزاد تجريبي':'Demo auction'}</strong>
     <button className="pill" onClick={()=>dialog.current?.close()} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
    <p className="arena-notice">{ar?'محاكاة على جهازك فقط. لا أموال أو مزادات حقيقية.':'Local simulation only. No real bids or payments.'}</p>
    <h2 dir="auto">{lot.title}</h2><strong className="lot-price">{money(lot.price,locale)}</strong>
    <p><Clock3 size={16} className="inline"/> <b dir="ltr">{countdown(new Date(lot.endsAt).toISOString(),demoTime(lot,now))}</b>
     {lot.overtime>0&&<span className="lot-mode"> · +{lot.overtime*30}s ⚡</span>}</p>
    {phase==='open'&&<>
     <form className="agent-form" onSubmit={e=>{e.preventDefault();bid('you');}}>
      <label>{ar?'مزايدتك بالجنيه':'Your bid in EGP'}<input className="field" type="number" min={demoMinimum(lot)/100} step=".01"
       placeholder={String(demoMinimum(lot)/100)} value={amount} onChange={e=>setAmount(e.target.value)}/></label>
      <button className="primary">{ar?'زايد تجريبياً ⚡':'Place demo bid ⚡'}</button>
     </form>
     <div className="actions">
      <button className="secondary" onClick={()=>bid('other')}>{ar?'محاكاة مزايد آخر':'Simulate another bidder'}</button>
      <button className="secondary" onClick={nearEnd}>{ar?'اقفز لآخر 15 ثانية':'Jump to final 15s'}</button>
      {lot.leader&&<button className="secondary" onClick={finish}>{ar?'محاكاة قبول البائع':'Simulate seller acceptance'}</button>}
     </div>
    </>}
    {phase==='won'&&<><WinnerShareCard ar={ar} demo/>
     <button className="primary" onClick={handover}>{ar?'تأكيد التسليم التجريبي':'Confirm simulated handover'}</button></>}
    {phase==='lost'&&<p>{ar?'فاز المزايد التجريبي الآخر. أعد التجربة للمحاولة مجدداً.':'The simulated bidder won. Reset to try again.'}</p>}
    {phase==='ended'&&<p>{ar?'انتهى المزاد دون مزايدات.':'Auction ended without bids.'}</p>}
    {phase==='handed-over'&&<form className="agent-form" onSubmit={e=>{e.preventDefault();review();}}>
     <h3>{ar?'قيّم التجربة التجريبية':'Review the demo experience'}</h3>
     <div className="demo-stars" role="group" aria-label={ar?'التقييم':'Rating'}>
      {[1,2,3,4,5].map(n=><button key={n} type="button" aria-pressed={n===rating} onClick={()=>setRating(n)}
       aria-label={n+' / 5'}><Star size={24} fill={n<=rating?'currentColor':'none'}/></button>)}
     </div>
     <textarea className="field" maxLength={500} value={comment} onChange={e=>setComment(e.target.value)}
      placeholder={ar?'تعليق اختياري':'Optional comment'}/>
     <button className="primary">{ar?'احفظ التقييم التجريبي':'Save demo review'}</button>
    </form>}
    {phase==='reviewed'&&<p>{ar?'تم تقييم الجولة':'Round reviewed'} · {lot.rating}/5</p>}
    {message&&<p role="status">{message}</p>}
    <button className="pill" onClick={reset}><RotateCcw size={15}/> {ar?'إعادة كل الجولات':'Reset all rounds'}</button>
   </div>}
  </dialog>
 </>;
}
