'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { readPreferences, matchesInterests, type MarketCategory } from '@/lib/market-categories';
import { useLocale } from './site';
import { useRegion } from './regional-settings';
type Notice={id:string;title:string;category?:MarketCategory;starts_at:string;city?:string;boost?:boolean};
export function MarketNotifications(){
 const ar=useLocale()==='ar',region=useRegion();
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
   const prefs=readPreferences();
   const [feed,local]=await Promise.all([
    db!.rpc('market_auction_feed_v2'),
    prefs.alerts&&region?.city?fetch('/api/monetization/featured?city='+encodeURIComponent(region.city),{cache:'no-store'})
     .then(r=>r.ok?r.json():null).catch(()=>null):Promise.resolve(null)
   ]);
   if(!active)return;
   const auctions=(!feed.error&&Array.isArray(feed.data?.auctions)?feed.data.auctions:[]) as Notice[];
   const boosts=(Array.isArray(local?.local)?local.local:[]).map((x:{id:string;title:string;city:string})=>
    ({...x,starts_at:'',boost:true})) as Notice[];
   const rows=[...boosts,...auctions.filter(a=>a.category&&matchesInterests(a.category,a.title,prefs,a.city))];
   let known=new Set<string>();
   try{known=new Set(JSON.parse(localStorage.getItem('tofahat-notice-seen-'+userId)||'[]') as string[]);}catch{}
   const key=(a:Notice)=>a.id+(a.boost?'-boost':Date.parse(a.starts_at)>Date.now()?'-scheduled':'-live');
   const fresh=rows.filter(a=>!known.has(key(a)));
   setItems(rows.slice(0,20));setUnread(fresh.length);
   if(prefs.alerts&&known.size&&fresh.some(a=>!notified.has(key(a)))&&'Notification' in window&&Notification.permission==='granted'){
    const next=fresh.find(a=>!notified.has(key(a)))!;notified.add(key(next));
    try{new Notification(ar?'عرض جديد في فوموديل':'New FomoDeal auction',{body:next.title});}catch{}
   }
  }
  void refresh();const timer=window.setInterval(()=>void refresh(),20000);
  document.addEventListener('visibilitychange',refresh);
  const channel=db.channel('fomo-local-offer-notices').on('postgres_changes',
   {event:'UPDATE',schema:'public',table:'listings'},()=>void refresh()).subscribe();
  const {data:{subscription}}=db.auth.onAuthStateChange(()=>{queueMicrotask(()=>void refresh());});
  return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh);subscription.unsubscribe();void db.removeChannel(channel);};
 },[ar,region?.city]);
 function toggle(){
  if(!open){
   const db=getSupabase();if(db)void db.auth.getSession().then(({data})=>{
    if(data.session)try{localStorage.setItem('tofahat-notice-seen-'+data.session.user.id,JSON.stringify(items.map(i=>i.id+(i.boost?'-boost':Date.parse(i.starts_at)>Date.now()?'-scheduled':'-live'))));}catch{}
   });
   setUnread(0);
  }
  setOpen(!open);
 }
 return <div className="control-menu">
  <button className="pill notification-trigger" onClick={toggle} aria-expanded={open} aria-label={ar?'التنبيهات':'Notifications'}><Bell size={19}/>{unread>0&&<span>{unread>99?'99+':unread}</span>}</button>
  {open&&<div className="menu-panel notification-panel">
   <strong>{ar?'التنبيهات':'Notifications'}</strong>
   {items.length?items.map(a=><Link key={a.id} href={a.boost?'/listing/'+a.id:'/#auction-'+a.id} onClick={()=>setOpen(false)}>{a.title}</Link>):
    <p>{ar?'لا توجد عروض مطابقة الآن.':'No matching offers right now.'}</p>}
  </div>}
 </div>;
}
