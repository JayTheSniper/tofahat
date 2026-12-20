'use client';
import { useState } from 'react';
import { Share2, Download } from 'lucide-react';
import { useLocale } from './site';

export function DealCelebration(){
 const ar=useLocale()==='ar';
 const [open,setOpen]=useState(false),[message,setMessage]=useState('');
 const headline=ar?'أكملت صفقتي على Fomo Deal ⚡':'I completed a deal on Fomo Deal ⚡';
 function makeCard():Promise<Blob>{
  return new Promise((resolve,reject)=>{
   const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;
   const ctx=canvas.getContext('2d');if(!ctx){reject(new Error());return;}
   const bg=ctx.createLinearGradient(0,0,1080,1920);bg.addColorStop(0,'#ffffff');bg.addColorStop(.45,'#d5ffe4');bg.addColorStop(1,'#00c853');
   ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1920);
   ctx.fillStyle='#ffffffbb';ctx.beginPath();ctx.roundRect(65,410,950,1040,70);ctx.fill();
   ctx.fillStyle='#0a0a0a';ctx.textAlign='center';ctx.direction=ar?'rtl':'ltr';
   ctx.font='bold 84px Arial';ctx.fillText('Fomo Deal',540,650);
   ctx.font='bold 54px Arial';ctx.fillText(ar?'أكملت صفقتي':'Deal completed',540,900);
   ctx.fillStyle='#007d35';ctx.font='bold 60px Arial';ctx.fillText(ar?'فومو ديل ⚡':'Fomo Deal ⚡',540,1050);
   ctx.fillStyle='#0a0a0a';ctx.font='36px Arial';ctx.fillText('fomodeal.com · @fomodeal',540,1340);
   canvas.toBlob(b=>b?resolve(b):reject(new Error()),'image/png');
  });
 }
 async function story(){
  try{
   const blob=await makeCard(),file=new File([blob],'fomodeal-deal.png',{type:'image/png'});
   if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:headline});return;}
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=file.name;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{setMessage(ar?'تعذرت المشاركة.':'Sharing unavailable.');}
 }
 return <div className="celebration">
  <button className="pill growth-pill" onClick={()=>setOpen(!open)}><Share2 size={16}/>{ar?'شارك صفقتك':'Share your deal'}</button>
  {open&&<div className="celebration-card"><strong>Fomo Deal | فومو ديل</strong><h3>{headline}</h3><small dir="ltr">fomodeal.com · @fomodeal</small>
   <div className="actions"><a className="pill" target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text='+encodeURIComponent(headline+' https://fomodeal.com')}>WhatsApp</a>
    <button className="pill" onClick={()=>void story()}><Download size={15}/>{ar?'مشاركة القصة':'Share story'}</button></div>
  </div>}
  {message&&<p role="status">{message}</p>}
 </div>;
}
