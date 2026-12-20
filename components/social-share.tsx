'use client';
import { useState } from 'react';
import { Share2, Copy } from 'lucide-react';
import { useLocale } from './site';

type Platform='WhatsApp'|'Facebook'|'Instagram'|'TikTok'|'X'|'YouTube'|'Snapchat';
const platforms:Platform[]=['WhatsApp','Facebook','Instagram','TikTok','X','YouTube','Snapchat'];
function SocialMark({name}:{name:Platform}){
 return <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="currentColor">
  {name==='Facebook'&&<path d="M14 22v-9h3l.5-3.5H14V7.3c0-1 .4-1.8 2-1.8h1.8V2.4c-.8-.2-1.9-.4-3.2-.4-3.3 0-5.4 2-5.4 5.6v1.9H6.5V13h2.7v9Z"/>}
  {name==='Instagram'&&<g fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></g>}
  {name==='TikTok'&&<path d="M14 2h3c.4 3 2 4.5 5 4.9v3.4a10 10 0 0 1-5-1.6v7.4a6 6 0 1 1-6-6h1v3.5a3 3 0 1 0 2 2.5Z"/>}
  {name==='X'&&<path d="M3 3h5l5 7 6-7h2l-7 8.5L22 22h-5l-5.5-7.5L5 22H2l8-9.5Zm3 2 12 15h2L8 5Z"/>}
  {name==='YouTube'&&<path fillRule="evenodd" d="M21 7c-.3-1.6-1-2.3-2.7-2.6A54 54 0 0 0 12 4a54 54 0 0 0-6.3.4C4 4.7 3.3 5.4 3 7a26 26 0 0 0 0 10c.3 1.6 1 2.3 2.7 2.6A54 54 0 0 0 12 20a54 54 0 0 0 6.3-.4c1.7-.3 2.4-1 2.7-2.6a26 26 0 0 0 0-10ZM10 8v8l6-4Z"/>}
  {name==='Snapchat'&&<path d="M12 2c-4 0-6 3-6 7l.1 2c-1-.3-2-.8-2.5.3-.4 1 1.6 1.8 2.6 2.3-.7 2-2.1 3.1-4 3.7.1 1 1.8 1.1 3 1.3l.6 1.8c2-.7 3.4.2 4.8 1.1.8.5 2 .7 2 .7s1.2-.2 2-.7c1.4-.9 2.8-1.8 4.8-1.1l.6-1.8c1.2-.2 2.9-.3 3-1.3-1.9-.6-3.3-1.7-4-3.7 1-.5 3-1.3 2.6-2.3-.5-1.1-1.5-.6-2.5-.3l.1-2c0-4-2-7-6-7Z"/>}
  {name==='WhatsApp'&&<><path fill="none" stroke="currentColor" strokeWidth="1.8" d="M21 11.5a9 9 0 0 1-13.5 7.8L3 21l1.5-4.5A9 9 0 1 1 21 11.5Z"/><path d="m8 7 2 1 1 2-1 1c1 2 2 3 4 4l1-1 2 1 1 2c-4 3-12-5-10-10Z"/></>}
 </svg>;
}
export function SocialShare(){
 const ar=useLocale()==='ar';const [message,setMessage]=useState('');
 async function share(name:Platform){
  const url='https://fomodeal.com';
  if(name==='WhatsApp'){window.open('https://wa.me/?text='+encodeURIComponent(url),'_blank','noopener,noreferrer');return;}
  if(name==='Facebook'){window.open('https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url),'_blank','noopener,noreferrer');return;}
  if(name==='X'){window.open('https://twitter.com/intent/tweet?url='+encodeURIComponent(url),'_blank','noopener,noreferrer');return;}
  try{
   if(navigator.share){await navigator.share({title:'Fomo Deal',url});return;}
   await navigator.clipboard.writeText(url);setMessage(ar?'تم نسخ الرابط للمشاركة.':'Link copied for sharing.');
  }catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setMessage(ar?'الرابط https://fomodeal.com':'https://fomodeal.com');}
 }
 return <section className="social-share" aria-label={ar?'مشاركة فومو ديل':'Share Fomo Deal'}>
  <div className="social-heading"><Share2 size={16}/><strong>{ar?'شارك فومو ديل':'Share Fomo Deal'}</strong></div>
  <div className="social-strip">{platforms.map(p=><button key={p} className="social-button" title={p} aria-label={p} onClick={()=>void share(p)}><SocialMark name={p}/><span>{p}</span></button>)}</div>
  {message&&<p role="status"><Copy size={14}/> {message}</p>}
 </section>;
}
