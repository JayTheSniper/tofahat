'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, ArrowUpRight, BadgeCheck, Clock3, Gavel, Radio, Users } from 'lucide-react';
import { MascotStage } from './brand-art';
import { MascotCaption, MascotSoundToggle } from './mascot-motion';
import { openCopilot, reactMascot } from '@/lib/mascot-events';
import { useLocale } from './site';
import { FomoBell } from './fomo-bell';
import { SheetButton, useActionSheet } from './action-sheet';
import { ShareButton } from './share-button';
import { LotArt } from './lot-art';
import { DemoArena } from './demo-arena';
import { useRegion } from './regional-settings';
import { matchesRegion } from '@/lib/regions';
import { countdown, auctionMode, recommendMode, type ArenaAuction, type ArenaMode } from '@/lib/arena';
import { money } from '@/lib/market';
import styles from '../app/home.module.css';

const labels:Record<ArenaMode,{ar:string;en:string}>={rush:{ar:'وضع الذروة ⚡',en:'Rush'},standard:{ar:'الوضع السريع',en:'Standard'},offpeak:{ar:'وضع السهرانين',en:'Off-peak'}};

export function LiveArena(){
 const locale=useLocale(),ar=locale==='ar',open=useActionSheet(),region=useRegion();
 const [rows,setRows]=useState<ArenaAuction[]>([]),[state,setState]=useState<'loading'|'ready'|'error'>('loading');
 const [now,setNow]=useState(0),[offset,setOffset]=useState(0);
 const [showAll,setShowAll]=useState(false);
 const observed=useRef<Map<string,{end:number;price:number}>|null>(null);
 const ended=useRef(new Set<string>());
 const refresh=useCallback(async()=>{
  try{
   const res=await fetch('/api/agent/live-auctions',{cache:'no-store'});
   if(!res.ok)throw new Error('feed');
   const data=await res.json() as {auctions:ArenaAuction[];server_now:string};
   const incoming=Array.isArray(data.auctions)?data.auctions:[];
   if(observed.current){
    for(const a of incoming){
     const old=observed.current.get(a.id),price=a.highest_piasters??a.start_piasters;
     if(!old)reactMascot('start');
     else if(price>old.price)reactMascot(Date.parse(a.ends_at)>old.end?'overtime':'bid');
    }
   }
   observed.current=new Map(incoming.map(a=>[a.id,{end:Date.parse(a.ends_at),price:a.highest_piasters??a.start_piasters}]));
   setRows(incoming);
   const t=Date.now();setNow(t);setOffset(Date.parse(data.server_now)-t||0);setState('ready');
  }catch{setState('error');setRows([]);}
 },[]);
 useEffect(()=>{
  const initial=window.setTimeout(()=>{const start=Date.now();setNow(start);void refresh();},0);
  const tick=window.setInterval(()=>setNow(Date.now()),1000);
  const poll=window.setInterval(()=>{if(!document.hidden)void refresh();},15000);
  const visible=()=>{if(!document.hidden)void refresh();};
  document.addEventListener('visibilitychange',visible);window.addEventListener('tofahat-bid',visible);
  return ()=>{clearTimeout(initial);clearInterval(tick);clearInterval(poll);document.removeEventListener('visibilitychange',visible);window.removeEventListener('tofahat-bid',visible);};
 },[refresh]);
 useEffect(()=>{
  if(!now)return;
  for(const [id,lot] of observed.current||[]){
   if(lot.end<=now+offset&&!ended.current.has(id)){ended.current.add(id);reactMascot('end');}
  }
 },[now,offset]);
 const active=rows.filter(a=>Date.parse(a.ends_at)>now+offset);
 const live=active.filter(a=>matchesRegion(a.city,region));
 const showingDemo=state!=='loading'&&!active.length;
 const visibleCards=showAll?live:live.slice(0,8);
 const ending=live.filter(a=>Date.parse(a.ends_at)-(now+offset)<=240000).length;
 const mode=recommendMode(live.length,new Date(now||0).getHours());
 const jsonld={'@context':'https://schema.org','@type':'ItemList',itemListElement:live.map((a,i)=>({
  '@type':'ListItem',position:i+1,item:{'@type':'Offer',name:a.title,price:(a.highest_piasters??a.start_piasters)/100,
  priceCurrency:'EGP',url:'https://fomodeal.com/listing/'+encodeURIComponent(a.listing_id),validThrough:a.ends_at}
 }))};
 return <>
  <section className={styles.hero} aria-labelledby="home-title">
   <div className={styles.copy}>
    <span className={styles.eyebrow}><span/> {ar?'حلبة الأسواق اللحظية':'Live Flash Markets'}</span>
    <h1 id="home-title">{ar?<>أسواق لحظية<br/><em>بأفضل الأسعار</em></>:<>Live market<br/><em>great prices</em></>}</h1>
    <p>{ar?'آيفون • سيارات • وأكثر':'iPhone • Cars • More'}</p>
    <div className={styles.actions}>
     <a className={styles.primary} href="#live-markets">{ar?'شاهد الأسواق ⚡':'Explore markets ⚡'}</a>
     <SheetButton className={styles.secondary} kind="sell">{ar?'اعرض سلعتك':'List an item'}</SheetButton>
    </div>
   </div>
   <div className={styles.art}>
    {ending>0&&<p className="arena-bubble" role="status">{ar?'🔥 '+ending+' أسواق هتخلص خلال 4 دقائق':'🔥 '+ending+' markets end within 4 minutes'}</p>}
    <MascotCaption ar={ar}/>
    <button type="button" className={styles.heroMascot} onClick={openCopilot} aria-label={ar?'افتح مساعد فوموديل':'Open FomoDeal assistant'}>
     <MascotStage base="square"/>
    </button>
    <MascotSoundToggle ar={ar}/>
   </div>
  </section>
  <section id="live-markets" className="arena-section" aria-labelledby="arena-title">
   <div className="arena-heading"><div><span className="arena-kicker"><Radio size={15}/> {ar?'السوق الآن':'Market now'}</span>
    <h2 id="arena-title">{ar?'حلبة الأسواق اللحظية':'Live Flash Market Arena'}</h2></div>
    {state==='ready'&&live.length>0&&<span className="arena-mode"><Activity size={16}/> {ar?'اقتراح النشاط':'Activity suggestion'} · {labels[mode][locale]}</span>}
   </div>
   {state==='loading'&&<p className="arena-loading" role="status"><FomoBell mode="loading" size={42}/>{ar?'جار تحميل الأسواق…':'Loading markets…'}</p>}
   {showingDemo&&<p className="arena-notice" role="status">{state==='error'
    ?(ar?'تعذر الاتصال بالأسواق المباشرة. يمكنك تجربة الأسواق محلياً.':'Live feed unavailable. Try the local market sandbox.')
    :(ar?'لا توجد أسواق نشطة الآن. يمكنك تجربة الأسواق محلياً.':'No active markets right now. Try the local market sandbox.')}
    <button onClick={()=>void refresh()}>{ar?'تحديث':'Refresh'}</button></p>}
   {showingDemo&&<DemoArena/>}
   {active.length>0&&!live.length&&<p className="arena-notice" role="status">{ar?'لا توجد أسواق نشطة في المنطقة المختارة. غيّر المنطقة من أعلى الصفحة.':'No active markets in the selected region. Change the region in the header.'}</p>}
   {!showingDemo&&<div className="arena-grid">
    {state!=='loading'&&visibleCards.map(a=>{
     const mode=auctionMode(a.starts_at,a.ends_at);
     return <article className="arena-card" id={'market-'+a.id} key={a.id}>
      <div className="arena-art"><LotArt title={a.title} category={a.category}/>
       <span className="lot-status">{ar?'مباشر':'Live'}</span>
       <span className="lot-clock" dir="ltr"><Clock3 size={14}/> {countdown(a.ends_at,now+offset)}</span>
      </div>
      <div className="arena-card-body">
       <span className="lot-mode">{labels[mode][locale]}</span>
       <h3 dir="auto">{a.title}</h3>
       <p className="lot-meta">{a.city}{a.certified_at&&<span><BadgeCheck size={15}/> {ar?'مفحوص':'Certified'}</span>}</p>
       <strong className="lot-price">{money(a.highest_piasters??a.start_piasters,locale)}</strong>
       {typeof a.bidder_count==='number'&&<p className="lot-meta"><Users size={15}/> {a.bidder_count} {ar?'مزايد':'bidders'}</p>}
       {<><button className="primary" onClick={()=>open({kind:'bid',auction:a})}>{ar?'زايد الآن ⚡':'Place bid ⚡'}</button>
         <Link className="lot-link" href="/offers"><Gavel size={15}/> {ar?'مراجعة عروض البائع':'Review seller offers'}</Link>
         <ShareButton path={'/listing/'+a.listing_id} title={a.title} endsAt={a.ends_at} bar/></>}
      </div>
     </article>;
    })}
   </div>}
   {live.length>8&&<button className="secondary" onClick={()=>setShowAll(!showAll)}>{showAll?(ar?'عرض أقل':'Show less'):(ar?'عرض المزيد':'Show more')} <ArrowUpRight size={15}/></button>}
  </section>
  {live.length>0&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(jsonld).replace(/</g,'\\u003c')}}/>}
 </>;
}
