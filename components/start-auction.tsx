'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { recommendMode, modeMinutes } from '@/lib/arena';
export function StartAuction({listingId}:{listingId:string}){
 const ar=useLocale()==='ar';
 const [owner,setOwner]=useState(false);
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  let active=true;
  async function check(){
   const {data:{user}}=await db!.auth.getUser();
   if(!user||!active)return;
   const {data}=await db!.from('listings').select('id').eq('id',listingId).eq('owner_id',user.id).eq('status','active').maybeSingle();
   if(active)setOwner(!!data);
  }
  void check();return ()=>{active=false;};
 },[listingId]);
 const [mode,setMode]=useState('auto'),[recommended,setRecommended]=useState(15),[auctionType,setAuctionType]=useState<'ascending'|'reverse'>('ascending');
 const [floor,setFloor]=useState(''),[drop,setDrop]=useState('');
 const [start,setStart]=useState(''),[minutes,setMinutes]=useState('15'),[delay,setDelay]=useState('0'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  if(!owner)return;
  let active=true;
  void fetch('/api/agent/live-auctions',{cache:'no-store'}).then(async r=>{
   if(!r.ok)return;
   const data=await r.json() as {auctions:unknown[]};
   if(active)setRecommended(modeMinutes[recommendMode(data.auctions?.length||0,new Date().getHours())]);
  }).catch(()=>{});
  return ()=>{active=false;};
 },[owner]);
 async function create(){
  const db=getSupabase(),value=Math.round(Number(start)*100),duration=auctionType==='reverse'?5:mode==='auto'?recommended:Number(minutes),floorValue=Math.round(Number(floor)*100),dropValue=Math.round(Number(drop)*100);
  if(!db||!Number.isSafeInteger(value)||value<100||value>1000000000||!Number.isInteger(duration)||duration<5||duration>10080||!Number.isInteger(Number(delay))||Number(delay)<0||Number(delay)>10080||(auctionType==='reverse'&&(!Number.isSafeInteger(floorValue)||floorValue<100||floorValue>=value||!Number.isSafeInteger(dropValue)||dropValue<1||dropValue>value-floorValue))){
   setMessage(ar?'أدخل سعراً ومدة صحيحة.':'Enter a valid price and duration.');return;
  }
  setBusy(true);
  try{
   const r=auctionType==='reverse'?await db.rpc('create_reverse_drop_v1',{p_listing:listingId,p_start:value,p_floor:floorValue,p_drop:dropValue,p_minutes:duration}):await db.rpc('create_live_bidding_v2',{p_listing:listingId,p_start:value,p_minutes:duration,p_delay:Number(delay)});
   setMessage(r.error?(ar?'تعذر بدء المزاد. تحقق من ملكية الإعلان وحالة المزاد.':'Unable to start. Check listing ownership and auction status.'):
     (ar?'تم بدء المزاد.':'Auction started.'));
  }finally{setBusy(false);}
 }
 if(!owner)return null;
 return <details className="panel"><summary>{ar?'بدء مزاد لهذا الإعلان':'Start an auction for this listing'}</summary>
  <p className="muted">{ar?'لصاحب الإعلان فقط. اختر مزاداً تصاعدياً أو سعراً هابطاً؛ المطالبة تخضع لعربون التحقق.':'Listing owners only. Choose ascending bids or a reverse price drop; claiming requires a verified bidder hold.'}</p>
  <label>{ar?'نوع المزاد':'Auction format'}<select className="field" value={auctionType} onChange={e=>setAuctionType(e.target.value as 'ascending'|'reverse')}><option value="ascending">{ar?'مزاد تصاعدي 🔥':'Ascending auction 🔥'}</option><option value="reverse">{ar?'سعر هابط ⚡':'Reverse price drop ⚡'}</option></select></label>
  <input className="field" type="number" min="1" placeholder={ar?'سعر البداية بالجنيه':'Starting price in EGP'} value={start} onChange={e=>setStart(e.target.value)}/>
  {auctionType==='reverse'&&<><input className="field" type="number" min="1" placeholder={ar?'السعر الأدنى بالجنيه':'Floor price in EGP'} value={floor} onChange={e=>setFloor(e.target.value)}/><input className="field" type="number" min="0.01" placeholder={ar?'مقدار الهبوط كل ثانية بالجنيه':'Price drop per second in EGP'} value={drop} onChange={e=>setDrop(e.target.value)}/></>}
  <label>{ar?'وضع مدة المزاد':'Auction duration mode'}
   <select className="field" value={mode} onChange={e=>{setMode(e.target.value);if(e.target.value!=='auto')setMinutes(e.target.value);}}>
    <option value="auto">{ar?'اقتراح حسب النشاط':'Activity recommendation'} · {recommended} min</option>
    <option value="5">{ar?'وضع الذروة':'Rush'} · 5 min</option>
    <option value="15">{ar?'الوضع السريع':'Standard'} · 15 min</option>
    {[30,45,60].map(m=><option key={m} value={m}>{ar?'وضع السهرانين':'Off-peak'} · {m} min</option>)}
   </select>
  </label>
  <label>{ar?'البدء بعد دقائق، صفر للبدء فوراً':'Start delay in minutes, zero for now'}
   <input className="field" type="number" min="0" max="10080" value={delay} onChange={e=>setDelay(e.target.value)}/>
  </label>
  <button className="primary" disabled={busy} onClick={()=>void create()}>{ar?'ابدأ المزاد':'Start auction'}</button>
  {message&&<p role="status">{message} <Link href="/auctions">{ar?'ساحة المزادات':'Auction stage'}</Link></p>}
 </details>;
}
