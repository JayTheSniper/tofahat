'use client';
import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

type Auction={id:string;title:string;starts_at:string;ends_at:string;start_piasters:number;highest_piasters:number|null;increment_piasters:number};
export function AgencyBid(){
 const ar=useLocale()==='ar';
 const [auctions,setAuctions]=useState<Auction[]>([]),[id,setId]=useState(''),[budget,setBudget]=useState('');
 const [active,setActive]=useState(false),[status,setStatus]=useState('');
 useEffect(()=>{
  let live=true;
  async function refresh(){
   const db=getSupabase();if(!db)return;
   const {data,error}=await db.rpc('market_auction_feed_v2');
   if(live&&!error&&Array.isArray(data?.auctions))setAuctions((data.auctions as Auction[]).filter(a=>Date.parse(a.starts_at)<=Date.now()&&Date.parse(a.ends_at)>Date.now()));
  }
  void refresh();const timer=window.setInterval(()=>void refresh(),15000);
  return ()=>{live=false;clearInterval(timer);};
 },[]);
 useEffect(()=>{
  if(!active||!id)return;
  let stopped=false,busy=false,last=0;
  const cap=Math.floor(Number(budget)*100);
  async function bid(){
   if(busy||stopped)return;
   busy=true;
   try{
    const db=getSupabase();if(!db)throw new Error();
    const {data,error}=await db.rpc('market_auction_feed_v2');if(error)throw new Error();
    const a=(data?.auctions as Auction[]|undefined)?.find(x=>x.id===id);
    if(!a||Date.parse(a.ends_at)<=Date.now()){if(!stopped){setActive(false);setStatus(ar?'انتهى المزاد.':'Auction ended.');}return;}
    const current=a.highest_piasters??a.start_piasters;
    if(last&&current<=last)return;
    const next=a.highest_piasters===null?a.start_piasters:current+a.increment_piasters;
    if(!Number.isSafeInteger(next)||next>cap){if(!stopped){setActive(false);setStatus(ar?'وصلت إلى حد الميزانية.':'Budget limit reached.');}return;}
    if(stopped)return;
    const r=await db.rpc('place_live_bid_v1',{p_auction:id,p_amount:next,p_request:crypto.randomUUID()});
    if(stopped)return;
    if(r.error){setActive(false);setStatus(ar?'تعذر تسجيل المزايدة.':'Bid could not be recorded.');return;}
    last=next;setStatus(ar?'تم تسجيل المزايدة التلقائية.':'Automatic bid recorded.');
    window.dispatchEvent(new Event('tofahat-bid'));
   }catch{if(!stopped){setActive(false);setStatus(ar?'الخدمة غير متاحة.':'Service unavailable.');}}
   finally{busy=false;}
  }
  void bid();const timer=window.setInterval(()=>void bid(),15000);
  return ()=>{stopped=true;clearInterval(timer);};
 },[active,id,budget,ar]);
 function start(){
  const cap=Number(budget)*100;
  if(!id||!Number.isSafeInteger(cap)||cap<100||cap>1000000000){setStatus(ar?'اختر مزاداً وحداً أقصى صحيحاً.':'Choose an auction and valid cap.');return;}
  setStatus(ar?'المزايدة مفعلة أثناء فتح الصفحة.':'Bidding runs while this page is open.');setActive(true);
 }
 return <section><h2>{ar?'مزايدة تلقائية بالوكالة':'Smart Agency Auto-Bids'}</h2>
  <p>{ar?'اختر مزاداً وحداً أقصى. تُرسل عروض غير ملزمة أثناء فتح الصفحة.':'Choose an auction and maximum. Non-binding bids run while this page is open.'}</p>
  <label>{ar?'المزاد':'Auction'}<select className="field" value={id} disabled={active} onChange={e=>setId(e.target.value)}><option value="">—</option>{auctions.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label>
  <label>{ar?'الحد الأقصى (ج.م)':'Maximum (EGP)'}<input className="field" type="number" min="1" step=".01" disabled={active} value={budget} onChange={e=>setBudget(e.target.value)}/></label>
  <button className="primary" onClick={()=>active?setActive(false):start()}>{active?(ar?'إيقاف المزايدة':'Stop auto-bidding'):(ar?'ابدأ المزايدة التلقائية':'Start auto-bidding')}</button>
  {status&&<p role="status">{status}</p>}
 </section>;
}
