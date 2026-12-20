'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { useLocale } from './site';

type Network='whatsapp'|'facebook'|'telegram'|'x'|'linkedin';
const networks:{id:Network;name:string}[]=[
 {id:'whatsapp',name:'WhatsApp'},{id:'facebook',name:'Facebook'},
 {id:'telegram',name:'Telegram'},{id:'x',name:'X'},{id:'linkedin',name:'LinkedIn'}
];
function BrandIcon({network}:{network:Network}){
 return <svg viewBox="0 0 24 24" aria-hidden="true" width="23" height="23" fill="currentColor">
  {network==='whatsapp'&&<><path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" d="M20.6 11.6a8.7 8.7 0 0 1-12.8 7.7L3 20.6l1.3-4.7A8.7 8.7 0 1 1 20.6 11.6Z"/><path d="M8.2 7.3c.5-.4 1-.2 1.3.4l1 2.1c.2.4-.2.9-.8 1.5.8 1.6 2 2.6 3.6 3.3.6-.6 1-1.5 1.6-1.2l2.2 1c.6.3.6.8.3 1.4-.6 1.3-1.8 1.6-3.1 1.2-3.5-1.1-6.6-3.7-7.8-7.1-.4-1.1.7-2.3 1.7-2.6Z"/></>}
  {network==='facebook'&&<path d="M14 21v-8h2.8l.5-3.2H14V7.7c0-.9.4-1.6 1.7-1.6h1.8V3.2c-.8-.1-1.8-.2-2.7-.2-2.8 0-4.7 1.7-4.7 4.8v2H7.5V13h2.6v8Z"/>}
  {network==='telegram'&&<path d="m2.7 11 17.7-6.8c.8-.3 1.4.2 1.1 1.2l-3 14c-.2 1-1 1.2-1.8.7l-4.7-3.5-2.3 2.3c-.3.3-.5.5-1 .5l.3-4.8 8.8-8c.4-.4-.1-.5-.6-.2L6.4 13.3l-4-1.2c-.9-.3-.9-.8.3-1.1Z"/>}
  {network==='x'&&<path d="M3 3h4.7l5.6 7.4L19.7 3H22l-7.6 9.2L22 21h-4.7l-6.1-8-6.7 8H2l8-9.8L3 3Zm3 1.8 12.2 14.4h1L7 4.8Z"/>}
  {network==='linkedin'&&<path d="M5 8.5h3.4V20H5V8.5ZM6.7 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm4 5.5H14v1.6c.5-1 1.7-1.9 3.5-1.9 3.4 0 4 2.2 4 5.1V20H18v-6c0-1.5 0-3-1.9-3s-2.1 1.5-2.1 3v6h-3.3V8.5Z"/>}
 </svg>;
}
function shareUrl(network:Network,url:string){
 const u=encodeURIComponent(url);
 return {whatsapp:'https://wa.me/?text='+u,facebook:'https://www.facebook.com/sharer/sharer.php?u='+u,
 telegram:'https://t.me/share/url?url='+u,x:'https://twitter.com/intent/tweet?url='+u,
 linkedin:'https://www.linkedin.com/sharing/share-offsite/?url='+u}[network];
}
export function ShareButton({path='/',title}: {path?:string;title?:string}) {
 const ar=useLocale()==='ar';
 const [open,setOpen]=useState(false),[copied,setCopied]=useState(false),[failed,setFailed]=useState(false);
 const ref=useRef<HTMLDivElement>(null);
 const url=()=>new URL(path,window.location.origin).href;
 useEffect(()=>{
  if(!open)return;
  function outside(e:PointerEvent){if(!ref.current?.contains(e.target as Node))setOpen(false);}
  function key(e:KeyboardEvent){if(e.key==='Escape')setOpen(false);}
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);
  return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};
 },[open]);
 async function copy(){
  try{await navigator.clipboard.writeText(url());setCopied(true);setFailed(false);window.setTimeout(()=>setCopied(false),2200);}
  catch{setFailed(true);}
 }
 async function nativeShare(){
  try{await navigator.share({title:title||'Fomo Deal',url:url()});setOpen(false);}
  catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setFailed(true);}
 }
 return <div className="share-control" ref={ref}>
  <button className="pill inline-flex items-center gap-2" aria-expanded={open} onClick={()=>{setOpen(!open);setFailed(false);}}><Share2 size={16}/>{ar?'مشاركة':'Share'}</button>
  {open&&<div className="share-menu share-grid" aria-label={ar?'خيارات المشاركة':'Share options'}>
   {networks.map(n=><a key={n.id} className={'share-icon share-'+n.id} href={shareUrl(n.id,url())}
    target="_blank" rel="noopener noreferrer" aria-label={n.name} title={n.name} onClick={()=>setOpen(false)}><BrandIcon network={n.id}/></a>)}
   <button className="share-icon share-neutral" onClick={()=>void copy()} title={ar?'نسخ الرابط':'Copy link'} aria-label={ar?'نسخ الرابط':'Copy link'}>{copied?<Check size={21}/>:<Copy size={21}/>}</button>
   {typeof navigator!=='undefined'&&!!navigator.share&&<button className="share-icon share-neutral" onClick={()=>void nativeShare()} title={ar?'مشاركة الجهاز':'Device share'} aria-label={ar?'مشاركة الجهاز':'Device share'}><Share2 size={21}/></button>}
   {copied&&<span className="share-status" role="status">{ar?'تم النسخ':'Copied'}</span>}
   {failed&&<input className="share-status" readOnly value={typeof window!=='undefined'?url():''} aria-label={ar?'الرابط':'Link'} onFocus={e=>e.target.select()}/>}
  </div>}
 </div>;
}
