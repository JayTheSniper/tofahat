'use client';
import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, Play, X } from 'lucide-react';
import { CharacterArt } from './brand-art';
import { useLocale } from './site';
import { money } from '@/lib/market';

export function AuctionPreview(){
 const locale=useLocale(),ar=locale==='ar';
 const ref=useRef<HTMLDialogElement>(null);
 const [price,setPrice]=useState(10000),[seconds,setSeconds]=useState(60),[sound,setSound]=useState(false),[running,setRunning]=useState(false);
 const [bids,setBids]=useState(0);
 function bell(){
  try{
   const ctx=new AudioContext(),t=ctx.currentTime;
   for(const [delay,freq] of [[0,880],[.12,1174]]){
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.frequency.value=freq;gain.gain.setValueAtTime(.0001,t+delay);
    gain.gain.exponentialRampToValueAtTime(.09,t+delay+.02);
    gain.gain.exponentialRampToValueAtTime(.0001,t+delay+.28);
    osc.connect(gain);gain.connect(ctx.destination);osc.start(t+delay);osc.stop(t+delay+.3);
   }
   window.setTimeout(()=>void ctx.close(),700);
  }catch{}
 }
 function start(){
  setPrice(10000);setSeconds(60);setBids(0);setRunning(true);ref.current?.showModal();
 }
 useEffect(()=>{
  if(!running)return;
  const timer=window.setInterval(()=>setSeconds(v=>Math.max(0,v-1)),1000);
  return ()=>clearInterval(timer);
 },[running]);
 function bid(){
  if(seconds<=0)return;
  setPrice(p=>p+1000);setBids(b=>b+1);if(sound)bell();
 }
 return <>
  <button className="pill" onClick={start}><Play size={16}/> {ar?'معاينة':'Preview'}</button>
  <dialog className="auction-preview-dialog" ref={ref} onClose={()=>setRunning(false)}>
   <div className="header"><strong>{ar?'معاينة المزاد':'Auction preview'}</strong>
    <button className="pill" onClick={()=>ref.current?.close()} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
   <div className="preview-stage"><CharacterArt pose={bids%2?'point':'rest'}/>
    <div><strong>{ar?'سعر المعاينة':'Preview price'}</strong><p className="price">{money(price,locale)}</p>
     <p aria-live="off">◷ {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</p></div></div>
   <p className="muted">{ar?'تجربة محلية، لا تُرسل مزايدات حقيقية.':'Local preview. No real bids are submitted.'}</p>
   <div className="actions"><button className="primary" disabled={!seconds} onClick={bid}>{ar?'جرّب المزايدة':'Try a bid'}</button>
    <button className="pill" aria-pressed={sound} onClick={()=>{if(!sound)bell();setSound(!sound);}}>{sound?<Bell size={18}/>:<BellOff size={18}/>}</button>
    {!seconds&&<button className="pill" onClick={()=>{setPrice(10000);setSeconds(60);setBids(0);}}>{ar?'إعادة':'Restart'}</button>}</div>
  </dialog>
 </>;
}
