'use client';
import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { useLocale } from './site';
export function ShareButton({path='/',title}: {path?:string;title?:string}) {
 const locale=useLocale(),ar=locale==='ar';
 const [open,setOpen]=useState(false),[copied,setCopied]=useState(false);
 const label=ar?'مشاركة':'Share';
 function url(){return new URL(path,window.location.origin).href;}
 async function share(){
  if(navigator.share){
   try{await navigator.share({title:title||'Tofahat',url:url()});return;}catch(e){if(e instanceof Error&&e.name==='AbortError')return;}
  }
  setOpen(!open);
 }
 async function copy(){
  try{await navigator.clipboard.writeText(url());setCopied(true);}catch{setCopied(false);}
 }
 return <div className="share-control">
  <button className="pill inline-flex items-center gap-2" onClick={()=>setOpen(!open)}><Share2 size={16}/>{label}</button>
  {open&&<div className="share-menu">
   {typeof navigator!=='undefined'&&!!navigator.share&&<button onClick={()=>void share()}>{ar?'خيارات المشاركة بالجهاز':'Device sharing options'}</button>}
   <button onClick={()=>void copy()}>{copied?(ar?'تم النسخ':'Copied'):(ar?'نسخ الرابط':'Copy link')}</button>
   <a href={'https://wa.me/?text='+encodeURIComponent(url())} target="_blank" rel="noopener noreferrer">WhatsApp</a>
   <a href={'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url())} target="_blank" rel="noopener noreferrer">Facebook</a>
   <button onClick={()=>void copy()}>{copied?(ar?'تم نسخ الرابط':'Link copied'):(ar?'نسخ للنشر على Instagram و TikTok و Snapchat و YouTube':'Copy for Instagram, TikTok, Snapchat and YouTube')}</button>
   <a href={'https://x.com/intent/post?url='+encodeURIComponent(url())} target="_blank" rel="noopener noreferrer">X</a>
  </div>}
 </div>;
}
