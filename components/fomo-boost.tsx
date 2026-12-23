'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Megaphone, Sparkles } from 'lucide-react';
import { useLocale } from './site';
import { ShareButton } from './share-button';
import { referralUrl } from '@/lib/referral';

type Listing={id:string;title:string};
type LaunchResult={userId:string;count:number;pendingIds:string[]};
export function LaunchResultNotice({userId}:{userId:string}){
 const ar=useLocale()==='ar';const [result,setResult]=useState<LaunchResult|null>(null);
 useEffect(()=>{
  try{const value=JSON.parse(sessionStorage.getItem('fomo-launch-result')||'null') as LaunchResult|null;
   if(value?.userId===userId&&Number.isInteger(value.count)&&Array.isArray(value.pendingIds))queueMicrotask(()=>setResult(value));
  }catch{}
 },[userId]);
 if(!result)return null;
 return <aside className="launch-result" role="status"><strong><Sparkles size={18}/>{ar?`تم نشر ${result.count} منتجات`:`${result.count} products published`}</strong>
  {!!result.pendingIds.length&&<div><p>{ar?'بعض المزادات لم تبدأ. افتح الإعلان لإكمال البدء.':'Some auctions did not start. Open each listing to start it.'}</p>
   {result.pendingIds.map(id=><Link key={id} href={'/listing/'+id}>{ar?'فتح الإعلان':'Open listing'} · {id.slice(0,8)}</Link>)}</div>}
  <button type="button" className="pill" onClick={()=>{try{sessionStorage.removeItem('fomo-launch-result');}catch{}setResult(null);}}>{ar?'تم':'Dismiss'}</button>
 </aside>;
}

// Campaign preparation links to the advertiser's own Meta account for review and payment.
export function FomoBoost({listings}:{listings:Listing[]}){
 const ar=useLocale()==='ar';
 const [selected,setSelected]=useState(''),[budget,setBudget]=useState(''),[days,setDays]=useState('5'),[copied,setCopied]=useState(false);
 const current=listings.find(p=>p.id===selected)||listings[0];
 if(!current)return null;
 const link=referralUrl('/listing/'+current.id,'');
 const copyText=current.title+' · FomoDeal\n'+link;
 async function copy(){try{await navigator.clipboard.writeText(copyText);setCopied(true);}catch{setCopied(false);}}
 return <details className="fomo-boost"><summary><Megaphone size={19}/> Fomo Boost</summary>
  <p>{ar?'جهّز إعلاناً لمنتجك وانقله إلى مدير إعلانات Meta للمراجعة والدفع.':'Prepare a product ad, then open Meta Ads Manager to review and pay for it.'}</p>
  <label>{ar?'المنتج':'Product'}<select className="field" value={current.id} onChange={e=>{setSelected(e.target.value);setCopied(false);}}>{listings.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
  <div className="boost-fields"><label>{ar?'الميزانية اليومية (EGP)':'Daily budget (EGP)'}<input className="field" type="number" min="1" value={budget} onChange={e=>setBudget(e.target.value)}/></label>
   <label>{ar?'الأيام':'Days'}<input className="field" type="number" min="1" max="30" value={days} onChange={e=>setDays(e.target.value)}/></label></div>
  {Number(budget)>0&&Number(days)>=1&&Number(days)<=30&&<p>{ar?'إجمالي الميزانية المخطط':'Planned budget'} · {Number(budget)*Number(days)} EGP</p>}
  <div className="boost-actions"><button className="secondary" type="button" onClick={()=>void copy()}>{copied?(ar?'نُسخ النص':'Copied'):(ar?'انسخ نص الإعلان والرابط':'Copy ad text & link')}</button>
   <a className="primary" href="https://www.facebook.com/adsmanager/" target="_blank" rel="noopener noreferrer">Meta Ads Manager <ExternalLink size={16}/></a></div>
  <ShareButton path={'/listing/'+current.id} title={current.title} shareText={copyText}/>
  <small>{ar?'الميزانية هنا للتخطيط فقط. إعداد الحملة والدفع يتمان في Meta.':'This budget is for planning. Campaign setup and payment happen in Meta.'}</small>
 </details>;
}
