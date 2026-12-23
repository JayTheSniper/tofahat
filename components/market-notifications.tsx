'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Download } from 'lucide-react';
import { readPreferences, type MarketCategory } from '@/lib/market-categories';
import { readInterestSignals } from '@/lib/interest-signals';
import { useLocale } from './site';
import { useRegion } from './regional-settings';

type Notice={id:string;listing_id?:string;title:string;category?:MarketCategory;starts_at:string;ends_at?:string;city?:string;boost?:boolean};
const normalize=(value:string)=>value.toLowerCase().normalize('NFKC').replace(/[ً-ٰٟ]/g,'').replace(/أ|إ|آ/g,'ا').trim();
function score(item:Notice,prefs:ReturnType<typeof readPreferences>,signals:ReturnType<typeof readInterestSignals>,city?:string){
 const title=normalize(item.title),explicitCategory=prefs.categories.includes(item.category as MarketCategory);
 const explicitKeyword=(prefs.keywords||'').split(/[,،]/).map(normalize).filter(Boolean).some(word=>title.includes(word));
 const learned=signals.filter(signal=>signal.category===item.category||title.includes(normalize(signal.term)));
 const cityMatch=!prefs.cities?.length||!item.city||prefs.cities.some(value=>normalize(value)===normalize(item.city||'')||normalize(value)===normalize(city||''));
 const interest=(explicitCategory?8:0)+(explicitKeyword?10:0)+learned.reduce((sum,signal)=>sum+Math.max(1,Math.round(5*(1-(Date.now()-signal.at)/(45*86400000)))),0);
 return interest>0?interest+(cityMatch?2:0):0;
}
export function MarketNotifications(){
 const ar=useLocale()==='ar',region=useRegion();
 const [items,setItems]=useState<Notice[]>([]),[unread,setUnread]=useState(0),[open,setOpen]=useState(false);
 useEffect(()=>{
  let active=true,initialized=false;const notified=new Set<string>();
  const refresh=async()=>{
   if(!active||document.hidden)return;
   try{
    const response=await fetch('/api/market',{cache:'no-store'});if(!response.ok)return;
    const payload=await response.json() as {auctions?:Notice[]};
    const prefs=readPreferences(),signals=readInterestSignals();
    const rows=(Array.isArray(payload.auctions)?payload.auctions:[])
     .filter(item=>!item.ends_at||Date.parse(item.ends_at)>Date.now())
     .map(item=>({...item,_score:score(item,prefs,signals,region?.city)}))
     .filter(item=>item._score>0).sort((a,b)=>b._score-a._score).slice(0,20);
    const seenKey='tofahat-notice-seen-v2';let seen=new Set<string>();
    try{seen=new Set(JSON.parse(localStorage.getItem(seenKey)||'[]') as string[]);}catch{}
    const key=(item:Notice)=>item.id+(Date.parse(item.starts_at)>Date.now()?'-scheduled':'-live');
    const fresh=rows.filter(item=>!seen.has(key(item)));
    setItems(rows);setUnread(fresh.length);
    if(initialized&&prefs.alerts&&fresh.length&&'Notification' in window&&Notification.permission==='granted'){
     const next=fresh.find(item=>!notified.has(key(item)));
     if(next){
      let history:Array<{key:string;at:number}>=[];try{history=JSON.parse(localStorage.getItem('fomodeal-notification-history-v1')||'[]') as Array<{key:string;at:number}>;}catch{}
      history=history.filter(entry=>Date.now()-entry.at<60*60*1000);
      if(history.length<3){notified.add(key(next));history.push({key:key(next),at:Date.now()});try{localStorage.setItem('fomodeal-notification-history-v1',JSON.stringify(history));}catch{}
       try{const notice=new Notification(ar?'سوق يطابق اهتماماتك':'An market matches your interests',{body:next.title,tag:'fomo-market-'+next.id});notice.onclick=()=>{window.focus();window.location.hash='market-'+next.id;notice.close();};}catch{}
      }
     }
    }
    initialized=true;
   }catch{}
  };
  void refresh();const timer=window.setInterval(()=>void refresh(),60_000);
  const visibility=()=>{if(!document.hidden)void refresh();};
  document.addEventListener('visibilitychange',visibility);
  return()=>{active=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',visibility);};
 },[ar,region?.city]);
 function toggle(){
  if(!open){try{localStorage.setItem('tofahat-notice-seen-v2',JSON.stringify(items.map(item=>item.id+(Date.parse(item.starts_at)>Date.now()?'-scheduled':'-live'))));}catch{}setUnread(0);}
  setOpen(!open);
 }
 return <div className="control-menu">
  <button className="pill notification-trigger" onClick={toggle} aria-expanded={open} aria-label={ar?'تنبيهات الأسواق حسب اهتماماتك':'Market alerts based on your interests'}><Bell size={19}/>{unread>0&&<span>{unread>99?'99+':unread}</span>}</button>
  {open&&<div className="menu-panel notification-panel">
   <strong>{ar?'أسواق تهمك':'Markets for you'}</strong>
   {items.length?items.map(item=><Link key={item.id} href={'/#auction-'+item.id} onClick={()=>setOpen(false)}>{item.title}</Link>):<p>{ar?'حدّد الفئات أو كلمات البحث التي تهمك لتصلك تنبيهات أدق.':'Choose categories or search terms to make alerts more relevant.'}</p>}
   <Link className="notification-install" href="/download"><Download size={15}/>{ar?'ثبّت التطبيق لتتابع تنبيهاتك':'Install app for market alerts'}</Link>
  </div>}
 </div>;
}
