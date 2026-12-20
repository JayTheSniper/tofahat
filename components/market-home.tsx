'use client';
import Link from 'next/link';
import Image from 'next/image';
import { FomoPose } from './fomo-pose';
import { useEffect, useState } from 'react';
import { Activity, Clock3, MapPin } from 'lucide-react';
import { HomeBid } from './home-bid';
import { ReferralShare, ReferralLanding } from './referral-share';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/market';
import { categoryNames, defaultPreferences, matchesCity, matchesInterests, readPreferences, type MarketCategory } from '@/lib/market-categories';
import { rushWindow, offerJsonLd, type PublicAuction } from '@/lib/arena';

type Auction=PublicAuction & {category:MarketCategory; quantity:number; increment_piasters:number};
export function MarketHome() {
 const locale=useLocale(), ar=locale==='ar';
 const [auctions,setAuctions]=useState<Auction[]>([]);
 const [now,setNow]=useState(0),[busy,setBusy]=useState(true),[error,setError]=useState(false);
 const [prefs,setPrefs]=useState(defaultPreferences);
 useEffect(()=>{
  const db=getSupabase();
  const init=()=>setPrefs(readPreferences());
  init();
  if(!db){setBusy(false);setError(true);return;}
  let active=true;
  async function refresh(){
   if(document.hidden)return;
   const {data,error:err}=await db!.rpc('market_auction_feed_v2');
   if(!active)return;
   setBusy(false);setError(!!err);
   if(!err&&Array.isArray(data?.auctions))setAuctions(data.auctions as Auction[]);
  }
  const tick=()=>setNow(Date.now());
  tick();void refresh();
  const timer=window.setInterval(()=>{if(!document.hidden)void refresh();},15000);
  const clock=window.setInterval(tick,1000);
  const resume=()=>{if(!document.hidden){tick();void refresh();}};
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('storage',init);
  window.addEventListener('tofahat-bid',refresh);
  return ()=>{active=false;clearInterval(timer);clearInterval(clock);document.removeEventListener('visibilitychange',resume);window.removeEventListener('storage',init);window.removeEventListener('tofahat-bid',refresh);};
 },[]);
 const live=auctions.filter(a=>Date.parse(a.starts_at)<=now&&Date.parse(a.ends_at)>now&&matchesCity(a.city,prefs)&&matchesInterests(a.category,a.title,prefs));
 const mode=rushWindow(new Date(now||0),Math.min(100,auctions.length*10));
 return <main className="flash-arena">
  <section className="arena-banner">
   <div><span className="arena-live"><i/>{ar?'مباشر الآن':'Live now'}</span>
    <h1>{ar?'حلبة المزادات اللحظية':'Live Flash Auctions'}</h1>
    <div className="arena-mode"><Activity size={18}/><span>AI Dynamic Rush Timer</span><strong>{now?mode.mode:'Standard'} · {now?mode.minutes:15} {ar?'دقيقة':'min'}</strong></div>
   </div>
   <div className="fomo-stage" aria-hidden="true">
    <span className="stage-halo"/><span className="stage-shadow"/>
    <FomoPose scene="seated" className="arena-mascot"/>
   </div>
  </section>
  <div className="fomo-route-bar"><Link href="/journey" className="pill">{ar?'اكتشف رحلة الصفقة مع فومو ديل':'Explore the deal journey with Fomo Deal'}</Link></div>
  <ReferralLanding/>
  {busy&&<p role="status">{ar?'جار التحميل…':'Loading…'}</p>}
  {error&&<p role="status" className="panel">{ar?'تعذر تحديث السوق حالياً.':'Market updates are unavailable.'}</p>}
  {!busy&&!error&&!live.length&&<div className="panel">{ar?'لا توجد مزادات مطابقة الآن.':'No matching live auctions.'} <Link className="pill" href="/account">{ar?'حسابي وتفضيلاتي':'My preferences'}</Link></div>}
  <div className="market-cards">
   {live.map(a=>{
    const seconds=Math.max(0,Math.ceil((Date.parse(a.ends_at)-now)/1000));
    const timer=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
    return <article className="market-tile arena-tile" key={a.id} id={'auction-'+a.id}>
     {a.image_url&&<div className="arena-photo"><Image src={a.image_url} alt={a.title} width={480} height={280} unoptimized/></div>}
     <div className="tile-meta"><span className="live-dot"/> {categoryNames[a.category]?.[locale]||a.category} · <MapPin size={14}/> {a.city}</div>
     <h2 dir="auto">{a.title}</h2>
     <strong className="price">{money(a.highest_piasters??a.start_piasters,locale)}</strong>
     <span className="arena-clock" dir="ltr"><Clock3 size={16}/> {timer}</span>
     <HomeBid id={a.id} minimum={a.highest_piasters===null?a.start_piasters:a.highest_piasters+a.increment_piasters} onBid={()=>window.dispatchEvent(new Event('tofahat-bid'))}/>
     <ReferralShare auctionId={a.id} title={a.title}/>
     <Link className="pill" href={'/listing/'+a.listing_id}>{ar?'تفاصيل المزاد':'Auction details'}</Link>
    </article>;
   })}
  </div>
  {live.length>0&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({'@context':'https://schema.org','@type':'ItemList',itemListElement:live.map((a,i)=>({'@type':'ListItem',position:i+1,item:offerJsonLd(a)}))}).replace(/</g,'\\u003c')}}/>}
 </main>;
}
