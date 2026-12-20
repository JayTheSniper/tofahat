'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { readPreferences, matchesInterests, type MarketCategory } from '@/lib/market-categories';
import { useLocale } from './site';
type Notice={id:string;title:string;category:MarketCategory;starts_at:string};
export function MarketNotifications(){
 const ar=useLocale()==='ar';
 const [items,setItems]=useState<Notice[]>([]),[unread,setUnread]=useState(0),[open,setOpen]=useState(false);
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  let active=true,userId='',notified=new Set<string>();
  async function refresh(){
   if(document.hidden)return;
   const {data:{session}}=await db!.auth.getSession();
   if(!active)return;
   if(!session){setItems([]);setUnread(0);userId='';return;}
   if(userId!==session.user.id){
    userId=session.user.id;
    notified=new Set();
   }
   const {data,error}=await db!.rpc('market_auction_feed_v2');
   if(!active||error||!data)return;
   const prefs=readPreferences(),rows=(data.auctions as Notice[]).filter(a=>matchesInterests(a.category,a.title,prefs));
   let known=new Set<string>();
   try{known=new Set(JSON.parse(localStorage.getItem('tofahat-notice-seen-'+userId)||'[]') as string[]);}catch{}
   const key=(a:Notice)=>a.id+(Date.parse(a.starts_at)>Date.now()?'-scheduled':'-live');
   const fresh=rows.filter(a=>Date.now()>=Date.parse(a.starts_at)+30000&&!known.has(key(a)));
   setItems(rows.slice(0,20));setUnread(fresh.length);
   if(prefs.alerts&&known.size&&fresh.some(a=>!notified.has(key(a)))&&'Notification' in window&&Notification.permission==='granted'){
    const next=fresh.find(a=>!notified.has(key(a)))!;notified.add(key(next));
    try{new Notification(ar?'عرض جديد في فومو ديل':'New Fomo Deal auction',{body:next.title});}catch{}
   }
  }
  void refresh();const timer=window.setInterval(()=>void refresh(),5000);
  document.addEventListener('visibilitychange',refresh);
  const {data:{subscription}}=db.auth.onAuthStateChange(()=>{queueMicrotask(()=>void refresh());});
  return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh);subscription.unsubscribe();};
 },[ar]);
 function toggle(){
  if(!open){
   const db=getSupabase();if(db)void db.auth.getSession().then(({data})=>{
    if(data.session)try{localStorage.setItem('tofahat-notice-seen-'+data.session.user.id,JSON.stringify(items.map(i=>i.id+(Date.parse(i.starts_at)>Date.now()?'-scheduled':'-live'))));}catch{}
   });
   setUnread(0);
  }
  setOpen(!open);
 }
 return <div className="control-menu">
  <button className="pill notification-trigger" onClick={toggle} aria-expanded={open} aria-label={ar?'التنبيهات':'Notifications'}><Bell size={19}/>{unread>0&&<span>{unread>99?'99+':unread}</span>}</button>
  {open&&<div className="menu-panel notification-panel">
   <strong>{ar?'التنبيهات':'Notifications'}</strong>
   {items.length?items.map(a=><Link key={a.id} href={'/#auction-'+a.id} onClick={()=>setOpen(false)}>{a.title}</Link>):
    <p>{ar?'لا توجد عروض مطابقة الآن.':'No matching offers right now.'}</p>}
  </div>}
 </div>;
}
