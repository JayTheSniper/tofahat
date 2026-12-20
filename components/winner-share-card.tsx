'use client';
import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { MascotStage } from './brand-art';

export function WinnerShareCard({ar,demo=false}:{ar:boolean;demo?:boolean}){
 const [status,setStatus]=useState('');
 const message=ar
  ?(demo?'فزت بالمزاد التجريبي على فومو ديل ⚡':'تم تسجيل عرض الفوز على فومو ديل ⚡')
  :(demo?'I won a FomoDeal demo auction ⚡':'My winning offer was recorded on FomoDeal ⚡');
 async function share(){
  const url=window.location.origin+'/';
  try{
   if(navigator.share){await navigator.share({text:message,url});return;}
   await navigator.clipboard.writeText(message+' '+url);
   setStatus(ar?'تم نسخ رابط المشاركة':'Share link copied');
  }catch(e){
   if(e instanceof Error&&e.name==='AbortError')return;
   setStatus(ar?'تعذرت المشاركة على هذا الجهاز.':'Sharing is unavailable on this device.');
  }
 }
 return <section className="winner-card">
  <div className="winner-confetti" aria-hidden="true">{Array.from({length:12},(_,i)=><i key={i} style={{'--i':i} as React.CSSProperties}/>)}</div>
  <MascotStage className="winner-mascot" base="round"/>
  <div><h3>{message}</h3><button type="button" className="primary" onClick={()=>void share()}><Share2 size={16}/> {ar?'شارك الفوز':'Share win'}</button>
   {status&&<p role="status">{status}</p>}</div>
 </section>;
}
