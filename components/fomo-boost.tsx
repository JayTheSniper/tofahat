'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Megaphone, Sparkles } from 'lucide-react';
import { useLocale } from './site';

type Listing={id:string;title:string};
type LaunchResult={userId:string;count:number;pendingIds:string[];boostIds?:string[]};
export function LaunchResultNotice({userId}:{userId:string}){
 const ar=useLocale()==='ar';const [result,setResult]=useState<LaunchResult|null>(null);
 useEffect(()=>{
  try{const value=JSON.parse(sessionStorage.getItem('fomo-launch-result')||'null') as LaunchResult|null;
   if(value?.userId===userId&&Number.isInteger(value.count)&&Array.isArray(value.pendingIds))queueMicrotask(()=>setResult(value));
  }catch{}
 },[userId]);
 if(!result)return null;
 return <aside className="launch-result" role="status"><strong><Sparkles size={18}/>{ar?`تم نشر ${result.count} منتجات`:`${result.count} products published`}</strong>
  {!!result.pendingIds.length&&<div><p>{ar?'بعض الأسواق لم تبدأ. افتح الإعلان لإكمال البدء.':'Some markets did not start. Open each listing to start it.'}</p>
   {result.pendingIds.map(id=><Link key={id} href={'/listing/'+id}>{ar?'فتح الإعلان':'Open listing'} · {id.slice(0,8)}</Link>)}</div>}
  {!!result.boostIds?.length&&<div><p>{ar?'فعّل الترويج لكل منتج بعد الدفع.':'Activate each promotion after payment.'}</p>
   {result.boostIds.map(id=><Link key={id} href={'/billing?kind=boost&listingId='+id}>{ar?'تفعيل Boost':'Activate Boost'} · {id.slice(0,8)}</Link>)}</div>}
  <button type="button" className="pill" onClick={()=>{try{sessionStorage.removeItem('fomo-launch-result');}catch{}setResult(null);}}>{ar?'تم':'Dismiss'}</button>
 </aside>;
}

export function FomoBoost({listings}:{listings:Listing[]}){
 const ar=useLocale()==='ar';
 const [selected,setSelected]=useState('');
 const current=listings.find(p=>p.id===selected)||listings[0];
 if(!current)return null;
 return <details className="fomo-boost"><summary><Megaphone size={19}/> FomoDeal Boost</summary>
  <p>{ar?'روّج لسوق منتجك لمدة ٢٤ ساعة بعد تأكيد الدفع.':'Feature your market for 24 hours after payment is confirmed.'}</p>
  <label>{ar?'المنتج':'Product'}<select className="field" value={current.id} onChange={e=>setSelected(e.target.value)}>
   {listings.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
  <Link className="primary" href={'/billing?kind=boost&listingId='+encodeURIComponent(current.id)}>{ar?'متابعة لتفعيل Boost':'Continue to Boost checkout'}</Link>
 </details>;
}
