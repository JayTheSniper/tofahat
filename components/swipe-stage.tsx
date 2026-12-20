'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Bell, BellOff, BadgeCheck, ChevronLeft, ChevronRight, Gavel, Share2, Sparkles, UserRound, Users, X } from 'lucide-react';
import { useLocale } from './site';
import { useRegion } from './regional-settings';
import { useActionSheet } from './action-sheet';
import { MascotStage } from './brand-art';
import { useMascotMotion } from './mascot-motion';
import { LotArt } from './lot-art';
import { StageProductArt } from './stage-product-art';
import { ShareButton } from './share-button';
import { getSupabase } from '@/lib/supabase';
import { matchesRegion } from '@/lib/regions';
import { money } from '@/lib/market';
import { openCopilot, reactMascot } from '@/lib/mascot-events';
import { loadReferralCode } from '@/lib/referral-client';
import { referralUrl } from '@/lib/referral';
import { galleryUrls, moveStage, stageIndex } from '@/lib/swipe-stage';
import { auctionMode, closeDemo, countdown, createDemoLots, demoMinimum, demoPhase, demoTime, jumpDemo,
 placeDemoBid, type ArenaAuction, type DemoLot } from '@/lib/arena';

type StageItem={id:string;title:string;city:string;category:string;end:string;start:string;price:number;
 increment:number;bidders?:number;sellerId?:string;sellerName?:string;certified?:boolean;
 live?:ArenaAuction;demo?:DemoLot};
type PhotoRow={id:string;image_url?:string;image_urls?:string[]};
const DEMO_KEY='fomodeal-local-auction-sandbox-v2';
function toLive(a:ArenaAuction):StageItem{
 return {id:a.id,title:a.title,city:a.city,category:a.category,end:a.ends_at,start:a.starts_at,
  price:a.highest_piasters??a.start_piasters,increment:a.increment_piasters,bidders:a.bidder_count,
  sellerId:a.seller_id,sellerName:a.seller_name,certified:!!a.certified_at,live:a};
}
function toDemo(d:DemoLot):StageItem{
 return {id:d.id,title:d.title,city:d.city,category:d.category,end:new Date(d.endsAt).toISOString(),
  start:new Date(d.endsAt-d.minutes*60000).toISOString(),price:d.price,increment:d.increment,bidders:d.bidCount,demo:d};
}
function readDemo(){
 try{
  const saved=JSON.parse(sessionStorage.getItem(DEMO_KEY)||'null') as DemoLot[]|null;
  if(Array.isArray(saved)&&saved.length===8&&saved.every(x=>typeof x.id==='string'&&
   Number.isFinite(x.endsAt)&&Number.isFinite(x.clockOffset)))return saved;
 }catch{}
 return createDemoLots(Date.now());
}
function StageBell({ar}:{ar:boolean}){
 const {sound,toggleSound,event,sequence}=useMascotMotion();
 return <button className="stage-rail-button" type="button" data-bell-toggle aria-pressed={sound}
  aria-label={sound?(ar?'إيقاف صوت الجرس':'Mute bell'):(ar?'تشغيل صوت الجرس':'Enable bell')}
  onClick={()=>{toggleSound();if(!sound)reactMascot('ring');}}>
  <span className={'stage-rail-icon '+(event?'is-ringing':'')} key={sequence}>
   {sound?<Bell size={23}/>:<BellOff size={23}/>}<i className="stage-ripple"/>
  </span><small>{sound?(ar?'الجرس شغال':'Bell on'):(ar?'الجرس':'Bell')}</small>
 </button>;
}
function StageBells({ringing,sequence}:{ringing:boolean;sequence:number}){
 const id=useId().replace(/[^a-zA-Z0-9_-]/g,'');
 return <span key={sequence} className={'stage-host-bells'+(ringing?' ringing':'')} aria-hidden="true">
  {[0,1].map(i=><svg key={i} className={'host-bell host-bell-'+i} viewBox="0 0 40 48">
   <defs><linearGradient id={id+'-bell-'+i} x2=".9" y2="1">
    <stop stopColor="#f5ffe0"/><stop offset=".25" stopColor="#e9be58"/>
    <stop offset=".48" stopColor="#fff3b0"/><stop offset=".72" stopColor="#079a48"/>
    <stop offset="1" stopColor="#c68b27"/>
   </linearGradient></defs>
   <path d="M15 9a5 5 0 0 1 10 0v4H15Z" fill="#d4a843"/>
   <path d="M7 33c5-6 4-12 6-17 2-5 4-7 7-7s5 2 7 7c2 5 1 11 6 17l3 4H4Z"
    fill={'url(#'+id+'-bell-'+i+')'} stroke="#f4df88" strokeWidth="1.5"/>
   <path d="M5 37h30" stroke="#f9e895" strokeWidth="3" strokeLinecap="round"/>
   <circle cx="20" cy="42" r="4" fill="#e6b743"/>
  </svg>)}
  <i/><i/>
 </span>;
}
function StageShare({item,ar,active}:{item:StageItem;ar:boolean;active:boolean}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [code,setCode]=useState(''),[ready,setReady]=useState(false),[shown,setShown]=useState(false);
 useEffect(()=>{
  if(!active)return;
  let current=true;
  void loadReferralCode().then(c=>{if(current){setCode(c);setReady(true);}});
  return ()=>{current=false;};
 },[active]);
 const path=item.live?'/listing/'+encodeURIComponent(item.live.listing_id):'/';
 function showOptions(){setShown(true);dialog.current?.showModal();}
 function share(){
  const url=referralUrl(path,code);
  if(navigator.share&&ready){
   void navigator.share({title:item.title,text:ar?'شاهد مزادات فومو ديل ⚡':'See FomoDeal auctions ⚡',url})
    .catch(e=>{if(!(e instanceof Error&&e.name==='AbortError'))showOptions();});
  }else showOptions();
 }
 return <>
  <button type="button" className="stage-rail-button" onClick={share}>
   <span className="stage-rail-icon"><Share2 size={23}/></span><small>{ar?'مشاركة':'Share'}</small>
  </button>
  <dialog ref={dialog} className="action-sheet stage-share-sheet" onClose={()=>setShown(false)} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
   <div className="sheet-inner">
    <div className="sheet-header"><strong>{ar?'مشاركة المزاد':'Share auction'}</strong>
     <button className="pill" onClick={()=>dialog.current?.close()} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
    {shown&&<ShareButton path={path} title={item.title} endsAt={item.live?.ends_at} bar/>}
   </div>
  </dialog>
 </>;
}
function StageSlide({item,active,near,offset,photos,onDemoBid,onDemoClose,onDemoJump,onReset}:{
 item:StageItem;active:boolean;near:boolean;offset:number;photos:string[];
 onDemoBid:(id:string)=>void;onDemoClose:(id:string)=>void;onDemoJump:(id:string)=>void;onReset:(id:string)=>void
}){
 const locale=useLocale(),ar=locale==='ar',open=useActionSheet(),{event,sequence}=useMascotMotion();
 const [now,setNow]=useState(0),[photoIndex,setPhotoIndex]=useState(0),[showArt,setShowArt]=useState(false);
 const [lastChange,setLastChange]=useState<{price:number;overtime:boolean}|null>(null);
 const prior=useRef({price:item.price,end:item.end}),endedEvent=useRef(false);
 useEffect(()=>{
  if(!active)return;
  const tick=()=>setNow(Date.now());
  const first=window.setTimeout(tick,0),timer=window.setInterval(tick,1000);
  return ()=>{clearTimeout(first);clearInterval(timer);};
 },[active]);
 useEffect(()=>{
  if(!active)return;
  if(prior.current.price!==item.price){
   const overtime=Date.parse(item.end)>Date.parse(prior.current.end);
   if(item.live)reactMascot(overtime?'overtime':'bid');
   queueMicrotask(()=>setLastChange({price:item.price,overtime}));
  }
  prior.current={price:item.price,end:item.end};
 },[active,item.price,item.end,item.live]);
 const time=item.demo?demoTime(item.demo,now):now+offset;
 const phase=item.demo?demoPhase(item.demo,now):time>=Date.parse(item.end)?'ended':'open';
 const ended=phase!=='open',accepted=item.demo?.stage==='closed';
 useEffect(()=>{
  if(!ended)endedEvent.current=false;
  if(active&&now&&ended&&!endedEvent.current){
   endedEvent.current=true;reactMascot(phase==='won'?'win':accepted?'accept':'end');
  }
 },[active,now,ended,phase,accepted]);
 const urgent=!!now&&!ended&&Date.parse(item.end)-time<=15000;
 if(!near)return <article className="stage-slide" inert aria-hidden="true"/>;
 const mode=auctionMode(item.start,item.end);
 const modeLabel=mode==='rush'?(ar?'وضع الذروة':'Rush'):mode==='standard'?(ar?'الوضع السريع':'Standard'):(ar?'وضع السهرانين':'Off-peak');
 const photo=photos[photoIndex]||photos[0];
 const galleryCount=photos.length+(photos.length?1:0);
 function galleryStep(delta:number){
  const next=(photoIndex+(showArt?photos.length:0)+delta+galleryCount)%galleryCount;
  setShowArt(next===photos.length);setPhotoIndex(next===photos.length?0:next);
 }
 return <article className={'stage-slide'+(active?' is-active':'')} aria-label={item.title} inert={!active}>
  <div className="stage-media" aria-hidden="true">
   {photo&&!showArt?<>
    <div className="stage-photo-blur" style={{backgroundImage:'url('+JSON.stringify(photo)+')'}}/>
    <div className="stage-photo-motion" key={photo}><Image src={photo} alt="" fill sizes="100vw" unoptimized
     loading="eager" className="stage-product-photo"/></div>
   </>:<div className="stage-illustration">{['gaming','audio','computers','watch'].includes(item.category)
    ?<StageProductArt title={item.title} category={item.category}/>
    :<LotArt title={item.title} category={item.category}/>}</div>}
  </div>
  <div className="stage-shade" aria-hidden="true"/>
  <div className="stage-top-meta">
   <span className="stage-chip stage-live"><i/> {item.demo?(ar?'تجريبي':'Demo'):(ar?'مباشر':'Live')}</span>
   <span className={'stage-chip stage-timer'+(urgent?' urgent':'')} dir="ltr">⚡ {now?countdown(item.end,time):'--:--'} <span dir={ar?'rtl':'ltr'}>· {modeLabel}</span></span>
   {typeof item.bidders==='number'&&<span className="stage-chip"><Users size={15}/> {item.bidders} {ar?'مزايد':'bidders'}</span>}
  </div>
  {galleryCount>1&&<div className="stage-gallery" dir="ltr">
   <button type="button" onClick={()=>galleryStep(-1)} aria-label={ar?'الصورة السابقة':'Previous image'}><ChevronLeft size={18}/></button>
   <span>{(showArt?photos.length:photoIndex)+1}/{galleryCount}</span>
   <button type="button" onClick={()=>galleryStep(1)} aria-label={ar?'الصورة التالية':'Next image'}><ChevronRight size={18}/></button>
  </div>}
  <aside className="stage-rail" aria-label={ar?'إجراءات المزاد':'Auction actions'}>
   <StageBell ar={ar}/>
   <StageShare item={item} ar={ar} active={active}/>
   {item.sellerId?<Link className="stage-rail-button" href={'/profile/'+encodeURIComponent(item.sellerId)}>
    <span className="stage-rail-icon">{<UserRound size={23}/>}</span>
    <small>{ar?'البائع':'Seller'}</small></Link>:
    <span className="stage-rail-button stage-rail-muted"><span className="stage-rail-icon"><UserRound size={23}/></span><small>{ar?'البائع':'Seller'}</small></span>}
   <button type="button" className="stage-rail-button" onClick={()=>{reactMascot('ring');openCopilot();}}>
    <span className="stage-rail-icon"><Sparkles size={23}/></span><small>{ar?'اسأل فومو':'Ask Fomo'}</small>
   </button>
  </aside>
  {active&&(event==='win'||event==='accept')&&<div className="stage-confetti" aria-hidden="true">
   {Array.from({length:18},(_,i)=><i key={i} style={{'--i':i} as React.CSSProperties}/>)}
  </div>}
  {active&&event&&['bid','overtime','win','ring','accept'].includes(event)&&<div key={sequence} className="stage-reaction-stream" aria-hidden="true">
   {['🔥','⚡','💸','👑','⚡','🔥'].map((emoji,i)=><span key={i} style={{'--i':i} as React.CSSProperties}>{emoji}</span>)}
  </div>}
  <div className={'stage-mascot-wrap'+(urgent&&active?' host-urgent':'')}>
   {active&&event&&<span className="stage-reaction" key={sequence}>
    {({start:ar?'بدأ المزاد!':'Auction live!',bid:ar?'المزايدة ولعت! 🔥':'Bidding is heating up! 🔥',
      overtime:ar?'+30 ثانية!':'+30 seconds!',end:ar?'انتهت الجولة':'Round ended',win:ar?'مبروك! 🎉':'Congratulations! 🎉',ring:ar?'رن الجرس!':'Bell ringing!',accept:ar?'تم قبول العرض! 🎉':'Offer accepted! 🎉'})[event]}
   </span>}
   <button className="stage-mascot" type="button" aria-label={ar?'رن الجرس وافتح مساعد فومو':'Ring bell and open Fomo Copilot'}
    onClick={()=>{reactMascot('ring');openCopilot();}}><MascotStage base="square"/>
    <StageBells ringing={active&&!!event} sequence={sequence}/></button>
  </div>
  <div className="stage-details">
   <p className="stage-location">{item.city}{item.certified&&<> · <BadgeCheck size={15}/> {ar?'مفحوص':'Certified'}</>}
    {item.demo&&<> · {ar?'محاكاة محلية':'Local simulation'}</>}</p>
   <h1 dir="auto">{item.title}</h1>
   <p className="stage-price">{money(item.price,locale)}</p>
   <p className="stage-ticker" aria-live="polite">
    {lastChange?(lastChange.overtime?(ar?'⚡ عرض جديد وتمديد 30 ثانية':'⚡ New bid and 30s overtime'):(ar?'🔥 عرض جديد · ':'🔥 New bid · ')+money(lastChange.price,locale)):
     item.demo?.leader?(item.demo.leader==='you'?(ar?'⚡ أنت تتصدر الجولة':'⚡ You lead this round'):(ar?'🔥 مزايد تجريبي يتصدر':'🔥 A simulated bidder leads')):
     ended?(ar?'انتهت الجولة':'Round ended'):(ar?'⚡ المزاد نشط وتُحدّث الأسعار دوريًا':'⚡ Auction active · prices refresh periodically')}
   </p>
   {item.live&&<div className="stage-bid-actions">
    <button className="stage-bid" disabled={ended} onClick={()=>open({kind:'bid',auction:item.live!})}>
     {ar?'زايد الآن ⚡':'Place bid ⚡'} · +{money(item.increment,locale)}</button>
    <Link className="stage-secondary" href="/offers"><Gavel size={16}/> {ar?'عروض البائع':'Seller offers'}</Link>
   </div>}
   {item.demo&&<div className="stage-bid-actions">
    {phase==='open'&&<>
     <button className="stage-bid" onClick={()=>onDemoBid(item.id)}>{ar?'زايد الآن ⚡':'Place demo bid ⚡'} · +{money(item.increment,locale)}</button>
     {!!item.demo.leader&&<button className="stage-secondary" onClick={()=>onDemoClose(item.id)}>{ar?'اقبل العرض دلوقتي ⚡':'Accept offer ⚡'}</button>}
     <button className="stage-secondary" onClick={()=>onDemoJump(item.id)}>{ar?'اختبار تمديد +30ث':'Test +30s overtime'}</button>
    </>}
    {phase!=='open'&&<button className="stage-secondary" onClick={()=>onReset(item.id)}>{ar?'أعد التجربة':'Reset demo'}</button>}
   </div>}
   <div className="stage-legal">
    <Link href="/terms">{ar?'الشروط':'Terms'}</Link><Link href="/privacy">{ar?'الخصوصية':'Privacy'}</Link>
    <Link href="/refund-policy">{ar?'الاسترجاع':'Refunds'}</Link>
   </div>
  </div>
 </article>;
}

export function SwipeStage(){
 const ar=useLocale()==='ar',region=useRegion(),scroll=useRef<HTMLElement>(null);
 const [live,setLive]=useState<ArenaAuction[]>([]),[demos,setDemos]=useState<DemoLot[]>([]);
 const [status,setStatus]=useState<'loading'|'live'|'empty'|'error'>('loading');
 const [offset,setOffset]=useState(0),[index,setIndex]=useState(0);
 const [photos,setPhotos]=useState<Record<string,string[]>>({});
 const photoCache=useRef<Record<string,string[]>>({}),indexRef=useRef(0);
 useEffect(()=>{
  let active=true;
  async function refresh(){
   try{
    const r=await fetch('/api/agent/live-auctions',{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!r.ok)throw Error('feed');
    const data=await r.json() as {auctions:ArenaAuction[];server_now:string};
    if(!active)return;
    const rows=Array.isArray(data.auctions)?data.auctions:[];
    setLive(rows);setOffset(Date.parse(data.server_now)-Date.now()||0);setStatus(rows.length?'live':'empty');
   }catch{if(active){setLive([]);setStatus('error');}}
  }
  const first=window.setTimeout(()=>{setDemos(readDemo());void refresh();},0);
  const poll=window.setInterval(()=>{if(!document.hidden)void refresh();},15000);
  const visible=()=>{if(!document.hidden)void refresh();};
  window.addEventListener('tofahat-bid',visible);document.addEventListener('visibilitychange',visible);
  return ()=>{active=false;clearTimeout(first);clearInterval(poll);window.removeEventListener('tofahat-bid',visible);
   document.removeEventListener('visibilitychange',visible);};
 },[]);
 useEffect(()=>{if(demos.length)try{sessionStorage.setItem(DEMO_KEY,JSON.stringify(demos));}catch{}},[demos]);
 useEffect(()=>{
  const db=getSupabase();if(!db||!live.length)return;
  const ids=[...new Set(live.map(a=>a.listing_id))].filter(id=>!(id in photoCache.current));
  if(!ids.length)return;
  let active=true;
  async function load(){
   const result=await db!.from('listings').select('id,image_url,image_urls').in('id',ids);
   let rows:PhotoRow[];
   if(result.error){
    const fallback=await db!.from('listings').select('id,image_url').in('id',ids);
    if(!active||fallback.error)return;
    rows=(fallback.data||[]) as PhotoRow[];
   }else{
    if(!active)return;
    rows=(result.data||[]) as PhotoRow[];
   }
   for(const id of ids){
    const row=rows.find(r=>r.id===id);
    photoCache.current[id]=galleryUrls(row?.image_urls,row?.image_url);
   }
   setPhotos({...photoCache.current});
  }
  void load();return ()=>{active=false;};
 },[live]);
 const items=useMemo(()=>status==='live'
  ?live.filter(a=>matchesRegion(a.city,region)).map(toLive)
  :status==='loading'?[]:demos.filter(d=>matchesRegion(d.city,region)).map(toDemo),[live,demos,status,region]);
 const go=useCallback((delta:number)=>{
  const el=scroll.current;if(!el)return;
  const next=moveStage(indexRef.current,delta,items.length);
  el.scrollTo({top:next*el.clientHeight,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 },[items.length]);
 useEffect(()=>{
  function key(e:KeyboardEvent){
   if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
   if(document.querySelector('dialog[open]')||(e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable]')))return;
   if(!items.length)return;
   e.preventDefault();go(e.key==='ArrowDown'?1:-1);
  }
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);
 },[go,items.length]);
 useEffect(()=>{
  const frame=requestAnimationFrame(()=>{
   const el=scroll.current;if(!el)return;
   const next=Math.min(indexRef.current,Math.max(0,items.length-1));
   if(next!==indexRef.current){indexRef.current=next;setIndex(next);el.scrollTo({top:next*el.clientHeight,behavior:'instant'});}
  });
  return ()=>cancelAnimationFrame(frame);
 },[items.length]);
 function onScroll(){
  const el=scroll.current;if(!el)return;
  const next=stageIndex(el.scrollTop,el.clientHeight,items.length);
  if(next!==indexRef.current){indexRef.current=next;setIndex(next);reactMascot('ring');}
 }
 function updateDemo(id:string,fn:(lot:DemoLot)=>DemoLot){
  setDemos(old=>old.map(d=>d.id===id?fn(d):d));
 }
 function bid(id:string){
  const d=demos.find(x=>x.id===id);if(!d)return;
  const r=placeDemoBid(d,'you',demoMinimum(d),Date.now());
  if(r.error)return;
  updateDemo(id,()=>r.lot);reactMascot(r.extended?'overtime':'bid');
 }
 function close(id:string){
  const d=demos.find(x=>x.id===id);if(!d||!d.leader)return;
  updateDemo(id,x=>closeDemo(x,Date.now()));
 }
 function jump(id:string){
  const d=demos.find(x=>x.id===id);if(!d)return;
  const t=Date.now(),nearEnd=jumpDemo(d,t,15000);
  const result=placeDemoBid(nearEnd,'other',demoMinimum(nearEnd),t);
  if(result.error)return;
  updateDemo(id,()=>result.lot);reactMascot('overtime');
 }
 function reset(id:string){
  const fresh=createDemoLots(Date.now()).find(lot=>lot.id===id);
  if(fresh){updateDemo(id,()=>fresh);reactMascot('start');}
 }
 return <>
  <main className="swipe-stage" ref={scroll} onScroll={onScroll} tabIndex={0}
   aria-label={ar?'منصة المزادات بالتمرير':'Vertical auction stage'}>
   {status==='loading'&&<div className="stage-placeholder" role="status"><span className="stage-loader"/>{ar?'جار تحميل المزادات…':'Loading auctions…'}</div>}
   {status!=='loading'&&!items.length&&<div className="stage-placeholder" role="status">{ar?'لا توجد مزادات في المنطقة المختارة. غيّر المنطقة من الأعلى.':'No auctions in this region. Change the region above.'}</div>}
   {status==='error'&&items.length>0&&<div className="stage-feed-note">{ar?'المباشر غير متاح · محاكاة محلية':'Live feed unavailable · local demo'}</div>}
   {items.map((item,i)=><StageSlide key={item.id} item={item} active={i===index} near={Math.abs(i-index)<=1} offset={offset}
    photos={item.live?photos[item.live.listing_id]||[]:[]} onDemoBid={bid} onDemoClose={close} onDemoJump={jump} onReset={reset}/>)}
  </main>
  {items.length>1&&<nav className="stage-pagination" aria-label={ar?'التنقل بين المزادات':'Auction navigation'}>
   <button onClick={()=>go(-1)} disabled={index===0} aria-label={ar?'المزاد السابق':'Previous auction'}><ArrowUp size={19}/></button>
   <span>{index+1}/{items.length}</span>
   <button onClick={()=>go(1)} disabled={index>=items.length-1} aria-label={ar?'المزاد التالي':'Next auction'}><ArrowDown size={19}/></button>
  </nav>}
 </>;
}
