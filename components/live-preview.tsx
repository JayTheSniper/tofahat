'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/market';
import { useLocale } from './site';
type Preview={id:string;title:string;ends_at:string;highest_piasters:number|null;start_piasters:number};
export function LivePreview(){
 const locale=useLocale(),ar=locale==='ar';
 const [items,setItems]=useState<Preview[]>([]);
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  let active=true;
  async function load(){
   if(document.hidden)return;
   const {data,error}=await db!.rpc('live_bidding_feed_v1');
   if(active&&!error&&data?.auctions)setItems((data.auctions as Preview[]).filter(a=>Date.parse(a.ends_at)>Date.now()).slice(0,3));
  }
  void load();const timer=window.setInterval(()=>void load(),10000);
  return ()=>{active=false;clearInterval(timer);};
 },[]);
 return <section className="live-preview"><div className="header"><strong><span className="live-dot"/> {ar?'المزاد اللحظي':'Live auctions'}</strong>
 <Link className="pill" href="/welcome">{ar?'ادخل المزاد':'Enter auctions'}</Link></div>
 {items.length?items.map(a=><Link className="live-preview-row" key={a.id} href="/auctions"><span>{a.title}</span><strong>{money(a.highest_piasters??a.start_piasters,locale)}</strong></Link>):
 <p className="muted">{ar?'لا توجد مزايدات نشطة الآن. يمكنك متابعة ساحة المزادات.':'No active auctions right now. Visit the auction stage for updates.'}</p>}
 </section>;
}
