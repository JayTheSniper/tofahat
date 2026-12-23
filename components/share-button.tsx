'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { useLocale } from './site';
import { loadReferralCode } from '@/lib/referral-client';
import { referralUrl } from '@/lib/referral';
import { countdown } from '@/lib/arena';

type Network='whatsapp'|'instagram'|'x'|'snapchat'|'facebook'|'youtube'|'tiktok';
const networks:{id:Network;name:string;native?:boolean}[]=[
 {id:'whatsapp',name:'WhatsApp'},{id:'instagram',name:'Instagram',native:true},
 {id:'x',name:'X'},
 {id:'snapchat',name:'Snapchat',native:true},{id:'facebook',name:'Facebook'},
 {id:'youtube',name:'YouTube',native:true},{id:'tiktok',name:'TikTok',native:true}
];
function BrandIcon({network}:{network:Network}){
 return <svg viewBox="0 0 24 24" aria-hidden="true" width="21" height="21" fill="currentColor">
  {network==='whatsapp'&&<><path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" d="M20.6 11.6a8.7 8.7 0 0 1-12.8 7.7L3 20.6l1.3-4.7A8.7 8.7 0 1 1 20.6 11.6Z"/><path d="M8.2 7.3c.5-.4 1-.2 1.3.4l1 2.1c.2.4-.2.9-.8 1.5.8 1.6 2 2.6 3.6 3.3.6-.6 1-1.5 1.6-1.2l2.2 1c.6.3.6.8.3 1.4-.6 1.3-1.8 1.6-3.1 1.2-3.5-1.1-6.6-3.7-7.8-7.1-.4-1.1.7-2.3 1.7-2.6Z"/></>}
  {network==='facebook'&&<path d="M14 21v-8h2.8l.5-3.2H14V7.7c0-.9.4-1.6 1.7-1.6h1.8V3.2c-.8-.1-1.8-.2-2.7-.2-2.8 0-4.7 1.7-4.7 4.8v2H7.5V13h2.6v8Z"/>}
  {network==='x'&&<path d="M3 3h4.7l5.6 7.4L19.7 3H22l-7.6 9.2L22 21h-4.7l-6.1-8-6.7 8H2l8-9.8L3 3Zm3 1.8 12.2 14.4h1L7 4.8Z"/>}
  {network==='instagram'&&<g fill="none" stroke="currentColor" strokeWidth="1.9"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.8" r="1" fill="currentColor" stroke="none"/></g>}
  {network==='snapchat'&&<path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" d="M12 3c-3 0-5 2.2-5 5.3v3c-1.5-.6-2.7-.3-2.9.5-.2.8 1.4 1.5 2.6 2.1-.4 2.6-2.2 3.8-4 4.2 1.1 1.1 2.8.6 4.1 1.1 1.2 1 2.4.4 3.4 1.2 1.2 1 2.4 1 3.6 0 1-.8 2.2-.2 3.4-1.2 1.3-.5 3 .1 4.1-1.1-1.8-.4-3.6-1.6-4-4.2 1.2-.6 2.8-1.3 2.6-2.1-.2-.8-1.4-1.1-2.9-.5v-3C17 5.2 15 3 12 3Z"/>}
  {network==='tiktok'&&<path d="M14 3h3c.4 2.8 2 4.4 4 4.8v3.1c-1.7-.1-3.1-.7-4.3-1.7v7.1c0 3.1-2.4 5.2-5.7 5.2S5.3 19.2 5.3 16s2.6-5.7 6-5.7c.6 0 1.2.1 1.7.2v3.3a4 4 0 0 0-1.6-.3c-1.7 0-2.9 1-2.9 2.5s1.2 2.4 2.7 2.4c1.7 0 2.8-1 2.8-2.9V3Z"/>}
  {network==='youtube'&&<><rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="m10 9 5.5 3-5.5 3Z" fill="white"/></>}
 </svg>;
}
function shareIntent(network:Network,url:string,message:string){
 const u=encodeURIComponent(url),t=encodeURIComponent(message);
 if(network==='whatsapp')return 'https://wa.me/?text='+encodeURIComponent(message+' '+url+' https://fomodeal.com/download');
 if(network==='facebook')return 'https://www.facebook.com/sharer/sharer.php?u='+u;
 if(network==='x')return 'https://twitter.com/intent/tweet?text='+t+'&url='+u;
 return '';
}
export function ShareButton({path='/',title,endsAt,celebration=false,bar=false,shareText}:{
 path?:string;title?:string;endsAt?:string;celebration?:boolean;bar?:boolean;shareText?:string
}) {
 const ar=useLocale()==='ar';
 const [open,setOpen]=useState(bar),[code,setCode]=useState(''),[ready,setReady]=useState(false);
 const [status,setStatus]=useState(''),[fallback,setFallback]=useState(false),[now,setNow]=useState(0);
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!open)return;
  let active=true;
  const refresh=()=>{void loadReferralCode().then(value=>{if(active){setCode(value);setReady(true);}});};
  refresh();window.addEventListener('focus',refresh);window.addEventListener('tofahat-bid',refresh);window.addEventListener('fomodeal-referral-refresh',refresh);
  return ()=>{active=false;window.removeEventListener('focus',refresh);window.removeEventListener('tofahat-bid',refresh);window.removeEventListener('fomodeal-referral-refresh',refresh);};
 },[open]);
 useEffect(()=>{
  if(!open||!endsAt)return;
  const update=()=>setNow(Date.now());
  const first=window.setTimeout(update,0),timer=window.setInterval(update,1000);
  return ()=>{clearTimeout(first);clearInterval(timer);};
 },[open,endsAt]);
 useEffect(()=>{
  if(!open||bar)return;
  function outside(e:PointerEvent){if(!ref.current?.contains(e.target as Node))setOpen(false);}
  function key(e:KeyboardEvent){if(e.key==='Escape')setOpen(false);}
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);
  return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};
 },[open,bar]);
 const url=referralUrl(path,code);
 const remaining=endsAt&&now?countdown(endsAt,now):'';
 const message=shareText||(celebration?(ar?'فزت بعرض على فوموديل ⚡':'I won an offer on FomoDeal ⚡'):
  (ar?'شوف السوق على فوموديل 🔥':'See this FomoDeal market 🔥'))+
  (title?' · '+title:'')+(remaining?' · '+(ar?'الوقت المتبقي ':'Time left ')+remaining:'');
 async function copy(){
  try{await navigator.clipboard.writeText(message+' '+url);setStatus(ar?'تم نسخ الرابط':'Link copied');setFallback(false);}
  catch{setFallback(true);setStatus(ar?'انسخ الرابط من الحقل':'Copy the link below');}
 }
 async function nativeShare(){
  if(!navigator.share){await copy();return;}
  try{await navigator.share({title:title||'FomoDeal',text:message,url});setStatus(ar?'فُتحت مشاركة الجهاز':'Device share sheet opened');}
  catch(e){if(!(e instanceof Error&&e.name==='AbortError'))await copy();}
 }
 return <div className={'share-control viral-share'+(bar?' viral-bar':'')} ref={ref}>
  {!bar&&<button type="button" className="pill viral-trigger" aria-expanded={open} onClick={()=>{setOpen(!open);setReady(false);setStatus('');}}>
   <Share2 size={16}/> {shareText?(ar?'مشاركة':'Share'):(ar?'شارك واكسب 🔥':'Share & Earn 🔥')}</button>}
  {open&&<div className={bar?'viral-options':'share-menu viral-options viral-popover'} aria-label={ar?'خيارات المشاركة':'Share options'}>
   {bar&&<span className="viral-label"><Share2 size={14}/> {ar?'شارك واكسب 🔥':'Share & Earn 🔥'}</span>}
   <div className="viral-icons">
   {networks.map(n=>n.native?
    <button type="button" key={n.id} className={'share-icon viral-'+n.id} disabled={!ready} onClick={()=>void nativeShare()}
     aria-label={n.name+' · '+(ar?'مشاركة الجهاز أو النسخ':'device share or copy')} title={n.name+' · '+(ar?'مشاركة الجهاز':'Device share')}><BrandIcon network={n.id}/></button>:
    <a key={n.id} className={'share-icon viral-'+n.id} href={shareIntent(n.id,url,message)} target="_blank" rel="noopener noreferrer"
     aria-label={n.name} title={n.name} onClick={e=>{if(!ready)e.preventDefault();}}><BrandIcon network={n.id}/></a>)}
   <button type="button" className="share-icon share-neutral" disabled={!ready} onClick={()=>void copy()} aria-label={ar?'نسخ الرابط':'Copy link'} title={ar?'نسخ الرابط':'Copy link'}>{status&&(status==='Link copied'||status==='تم نسخ الرابط')?<Check size={19}/>:<Copy size={19}/>}</button>
   </div>
   {!ready&&<small>{ar?'جار تجهيز الرابط…':'Preparing link…'}</small>}
   {ready&&!code&&<small>{ar?'سجّل الدخول لإضافة رمز إحالتك.':'Sign in to add your referral code.'}</small>}
   {ready&&code&&<small>{ar?'رابط إحالة شخصي. مشاركة الرابط لا تمنح رصيداً نقدياً تلقائياً.':'Personal referral link. Sharing does not automatically award cash credit.'}</small>}
   {ready&&<small>{ar?'لإنستغرام وسناب وتيك توك ويوتيوب، اختر التطبيق من مشاركة الجهاز.':'For Instagram, Snapchat, TikTok and YouTube, choose the app in the device share sheet.'}</small>}
   {status&&<small role="status">{status}</small>}
   {fallback&&<input className="field" readOnly value={url} onFocus={e=>e.target.select()} aria-label={ar?'رابط المشاركة':'Share link'}/>}
  </div>}
 </div>;
}
