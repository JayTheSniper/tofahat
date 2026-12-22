/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Bell, BellOff, BadgeCheck, ChevronLeft, ChevronRight, Camera, Gavel, Share2, Sparkles, UserRound, X } from 'lucide-react';
import { useLocale } from './site';
import { useRegion } from './regional-settings';
import { useActionSheet } from './action-sheet';
import { MascotStage } from './brand-art';
import { useMascotMotion } from './mascot-motion';
import { LotArt } from './lot-art';
import { StageProductArt } from './stage-product-art';
import { ShareButton } from './share-button';
import { getSupabase } from '@/lib/supabase';
import { matchesRegion,regions } from '@/lib/regions';
import { money } from '@/lib/market';
import { openCopilot, reactMascot } from '@/lib/mascot-events';
import { loadReferralCode } from '@/lib/referral-client';
import { referralUrl } from '@/lib/referral';
import { finalCountdownWord, galleryUrls, moveStage, stageIndex } from '@/lib/swipe-stage';
import { auctionMode, bidOnStageDemo, claimStageDemo, countdown, createStageDemoAuctions, resetStageDemo,
 type ArenaAuction, type StageDemoAuction } from '@/lib/arena';
import { SellerStories } from './seller-stories';

type StageItem={id:string;title:string;city:string;category:string;end:string;start:string;price:number;
 increment:number;auctionType?:'ascending'|'reverse';floor?:number;dropPerSecond?:number;sellerId?:string;sellerName?:string;certified?:boolean;
 demo:boolean;demoStartedAt?:number;demoStartPrice?:number;demoClaimed?:boolean;live:ArenaAuction};
type PhotoRow={id:string;image_url?:string;image_urls?:string[]};
const MENA_CITIES=[...regions.EG.cities,...regions.SA.cities].map(city=>city.en);
function toLive(a:ArenaAuction|StageDemoAuction):StageItem{
 const demo='demo' in a&&a.demo===true,seed=demo?a as StageDemoAuction:null;
 return {id:a.id,title:a.title,city:a.city,category:a.category,end:a.ends_at,start:a.starts_at,
  price:a.highest_piasters??a.start_piasters,increment:a.increment_piasters,auctionType:a.auction_type,
  floor:seed?.demo_floor_price_piasters??a.floor_price_piasters,dropPerSecond:seed?.demo_drop_piasters_per_second??a.drop_piasters_per_second,
  sellerId:a.seller_id,sellerName:a.seller_name,certified:!!a.certified_at,demo,demoStartedAt:seed?.demo_started_at,
  demoStartPrice:seed?.start_piasters,demoClaimed:seed?.demo_claimed,live:a};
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
function speakFinalCountdown(seconds:number,ar:boolean){
 if(!('speechSynthesis' in window))return;
 window.speechSynthesis.cancel();
 const voice=new SpeechSynthesisUtterance(finalCountdownWord(seconds,ar?'ar':'en'));
 voice.lang=ar?'ar-EG':'en-US';voice.rate=1.08;voice.pitch=1.04;voice.volume=.88;
 window.speechSynthesis.speak(voice);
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
function StageSlide({item,active,near,offset,photos,onDemoBid,onDemoClaim,onDemoReset}:{item:StageItem;active:boolean;near:boolean;offset:number;photos:string[];
 onDemoBid:(id:string)=>void;onDemoClaim:(id:string)=>void;onDemoReset:(id:string)=>void}){
 const locale=useLocale(),ar=locale==='ar',open=useActionSheet(),{event,sequence,sound}=useMascotMotion();
 const [now,setNow]=useState(0),[photoIndex,setPhotoIndex]=useState(0),[showArt,setShowArt]=useState(false);
 const [claimMessage,setClaimMessage]=useState('');
 const [lastChange,setLastChange]=useState<{price:number;overtime:boolean}|null>(null);
 const prior=useRef({price:item.price,end:item.end}),endedEvent=useRef(false);
 const announcedCountdown=useRef(''),announcedEnd=useRef('');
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
   reactMascot(overtime?'overtime':'bid');
   queueMicrotask(()=>setLastChange({price:item.price,overtime}));
  }
  prior.current={price:item.price,end:item.end};
 },[active,item.price,item.end]);
 const time=now+offset,secondsRemaining=Math.max(0,Math.ceil((Date.parse(item.end)-time)/1000));
 const displayPrice=item.demo&&item.auctionType==='reverse'&&item.demoStartedAt!==undefined&&item.floor!==undefined&&item.dropPerSecond!==undefined
  ?Math.max(item.floor,item.demoStartPrice! - Math.floor(Math.max(0,(time-item.demoStartedAt)/1000))*item.dropPerSecond):item.price;
 const ended=secondsRemaining===0;
 useEffect(()=>{
  if(active||!('speechSynthesis' in window))return;
  window.speechSynthesis.cancel();
 },[active]);
 useEffect(()=>{
  if(!active||!sound||!now)return;
  const round=item.id+':'+item.end;
  if(secondsRemaining>0&&secondsRemaining<=10){
   const tick=round+':'+secondsRemaining;
   if(announcedCountdown.current===tick)return;
   announcedCountdown.current=tick;
   reactMascot('countdown');
   speakFinalCountdown(secondsRemaining,ar);
  }else if(ended&&announcedEnd.current!==round){
   announcedEnd.current=round;
   speakFinalCountdown(0,ar);
  }
 },[active,ar,ended,item.end,item.id,now,secondsRemaining,sound]);
 useEffect(()=>{
  if(!ended)endedEvent.current=false;
  if(active&&now&&ended&&!endedEvent.current){endedEvent.current=true;reactMascot(item.demoClaimed?'win':'end');}
 },[active,now,ended,item.demoClaimed]);
 if(!near)return <article className="stage-slide" inert aria-hidden="true"/>;
 const mode=item.auctionType==='reverse'?(ar?'سعر هابط ⚡':'Price drop ⚡'):auctionMode(item.start,item.end);
 const modeLabel=mode==='Price drop ⚡'||mode==='سعر هابط ⚡'?mode:
  (ar?'تصاعدي':'Ascending')+' · '+(mode==='rush'?(ar?'الذروة':'Rush'):mode==='standard'?(ar?'سريع':'Standard'):(ar?'السهرانين':'Off-peak'));
 const photo=photos[photoIndex]||photos[0],galleryCount=photos.length+(photos.length?1:0);
 async function claimDrop(){
  const db=getSupabase();if(!db){open({kind:'account'});return;}
  const {data:{user}}=await db.auth.getUser();if(!user){open({kind:'account'});return;}
  const r=await fetch('/api/auctions/reverse-drop/claim',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({auctionId:item.id,requestId:crypto.randomUUID()})});
  if(r.ok){reactMascot('win');setClaimMessage(ar?'تم حجز الصفقة! 🎉':'Deal claimed! 🎉');}
  else setClaimMessage(ar?'تعذر المطالبة؛ قد تكون الصفقة انتهت أو لم تعد متاحة.':'Could not claim; this price may have expired or the deal is no longer available.');
 }
 function galleryStep(delta:number){
  const next=(photoIndex+(showArt?photos.length:0)+delta+galleryCount)%galleryCount;
  setShowArt(next===photos.length);setPhotoIndex(next===photos.length?0:next);
 }
 return <article className={'stage-slide'+(active?' is-active':'')} aria-label={item.title} inert={!active}>
  <div className="stage-media" aria-hidden="true">
   {photo&&!showArt?<>
    <div className="stage-photo-blur" style={{backgroundImage:'url('+JSON.stringify(photo)+')'}}/>
    <div className="stage-photo-motion" key={photo}><Image src={photo} alt="" fill sizes="100vw" unoptimized loading="eager" className="stage-product-photo"/></div>
   </>:<div className="stage-illustration">{['gaming','audio','computers','wearables'].includes(item.category)
    ?<StageProductArt title={item.title} category={item.category}/>:<LotArt title={item.title} category={item.category}/>}</div>}
  </div>
  <div className="stage-shade" aria-hidden="true"/>
  <div className="stage-top-meta">
   <span className={'stage-chip '+(item.demo?'stage-demo':'stage-live')}><i/> {item.demo?(ar?'محاكاة':'Demo'):(ar?'مباشر':'Live')}</span>
   {item.demo&&<button className="stage-demo-cta" type="button" onClick={()=>onDemoReset(item.id)}>{ar?'جرّب المزاد التفاعلي ⚡':'Try the interactive demo ⚡'}</button>}
   <span className={'stage-chip stage-timer'+(secondsRemaining<=15?' is-urgent':'')} dir="ltr">⚡ {now?countdown(item.end,time):'--:--'} <span dir={ar?'rtl':'ltr'}>· {modeLabel}</span></span>
  </div>
  {active&&secondsRemaining<=10&&<div className={'stage-final-countdown'+(secondsRemaining<=3?' is-final-beat':'')} role="status" aria-live={sound?'off':'assertive'} key={item.id+':'+item.end+':'+secondsRemaining}>
   <strong>{new Intl.NumberFormat(ar?'ar-EG':'en-US',{useGrouping:false}).format(secondsRemaining)}</strong>
   <span>{ended?(item.demo?(ar?'انتهت الجولة التجريبية':'Demo round ended'):(ar?'انتهى المزاد · بانتظار تأكيد النتيجة':'Auction ended · result pending')):(ar?'العد التنازلي للنهاية':'Final countdown')}</span>
  </div>}
  {galleryCount>1&&<div className="stage-gallery" dir="ltr">
   <button type="button" onClick={()=>galleryStep(-1)} aria-label={ar?'الصورة السابقة':'Previous image'}><ChevronLeft size={18}/></button>
   <span>{(showArt?photos.length:photoIndex)+1}/{galleryCount}</span>
   <button type="button" onClick={()=>galleryStep(1)} aria-label={ar?'الصورة التالية':'Next image'}><ChevronRight size={18}/></button>
  </div>}
  <aside className="stage-rail" aria-label={ar?'إجراءات المزاد':'Auction actions'}>
   <StageBell ar={ar}/>
   <Link className="stage-rail-button stage-sell-button" href="/sell" aria-label={ar?'صوّر وبيع الآن':'Snap and sell now'}>
    <span className="stage-rail-icon"><Camera size={22}/></span><small>{ar?'بيع الآن':'Quick sell'}</small>
   </Link>
   <StageShare item={item} ar={ar} active={active}/>
   {item.sellerId?<Link className="stage-rail-button" href={'/profile/'+encodeURIComponent(item.sellerId)}>
    <span className="stage-rail-icon"><UserRound size={23}/></span><small>{ar?'البائع':'Seller'}</small></Link>:
    <span className="stage-rail-button stage-rail-muted"><span className="stage-rail-icon"><UserRound size={23}/></span><small>{ar?'البائع':'Seller'}</small></span>}
   <button type="button" className="stage-rail-button" onClick={()=>{reactMascot('ring');openCopilot();}}>
    <span className="stage-rail-icon"><Sparkles size={23}/></span><small>{ar?'اسأل فومو':'Ask Fomo'}</small>
   </button>
  </aside>
  {active&&event==='win'&&<div className="stage-confetti" aria-hidden="true">
   {Array.from({length:18},(_,i)=><i key={i} style={{'--i':i} as React.CSSProperties}/>)}
  </div>}
  {active&&event==='win'&&<div className="stage-victory" key={'victory-'+sequence} role="status" aria-label={ar?'مبروك، تم الفوز بالمزاد':'Congratulations, auction won'}>
   <span className="stage-victory-bells" aria-hidden="true"><Bell/><Bell/></span>
   <MascotStage className="stage-victory-mascot" base="glass"/>
   <strong>{ar?'مبروك الفوز! 🎉':'You won! 🎉'}</strong>
  </div>}
  {active&&event&&event!=='countdown'&&<div className="stage-reaction-burst" aria-hidden="true" key={'burst-'+sequence}>
   {['🔥','⚡','💸','👑','🔥','⚡'].map((emoji,i)=><i key={i} style={{'--i':i} as React.CSSProperties}>{emoji}</i>)}
  </div>}
  <div className="stage-details">
   <p className="stage-location">{item.city}{item.certified&&<> · <BadgeCheck size={15}/> {ar?'مفحوص':'Certified'}</>}</p>
   <h1 dir="auto">{item.title}</h1>
   <p className="stage-price">{money(displayPrice,locale)}</p>
   <p className="stage-ticker" aria-live="polite">
    {item.demo&&item.auctionType==='reverse'&&!ended?(ar?'محاكاة سعر هابط · جرّب المطالبة لإنهاء الجولة':'Demo price drop · claim to end this round'):
     item.demo&&!ended?(ar?'محاكاة محلية · لا توجد مزايدات حقيقية':'Local demo · no real bids'):
     lastChange?(lastChange.overtime?(ar?'⚡ مزايدة جديدة وتمديد 30 ثانية':'⚡ New bid · +30s overtime'):(ar?'🔥 عرض جديد · ':'🔥 New bid · ')+money(lastChange.price,locale)):
     ended?(ar?'انتهى المزاد':'Auction ended'):item.auctionType==='reverse'?(ar?'⚡ السعر يهبط تلقائياً — أول مطالبة صالحة تفوز':'⚡ Live price drop · first valid claim wins'):(ar?'⚡ المزاد مباشر والسعر يتحدّث تلقائيًا':'⚡ Live auction · price updates automatically')}
   </p>
   {item.demo&&<p className="stage-demo-note">{ar?'تجربة محلية فقط · بلا أموال أو مزايدات حقيقية':'Local demo only · no real bids or payments'}</p>}
   {item.demo&&typeof item.live.bidder_count==='number'&&<p className="stage-demo-count">{new Intl.NumberFormat(ar?'ar-EG':'en-US').format(item.live.bidder_count)} {ar?'مزايدات تجريبية':'demo bids'}</p>}
   <div className="stage-bid-actions">
    {item.demo&&ended?<button className="stage-bid" onClick={()=>onDemoReset(item.id)}>{ar?'أعد الجولة التجريبية':'Restart demo round'}</button>:
    <button className="stage-bid" disabled={ended} onClick={()=>item.demo?(item.auctionType==='reverse'?onDemoClaim(item.id):onDemoBid(item.id)):(item.auctionType==='reverse'?void claimDrop():open({kind:'bid',auction:item.live}))}>
     {item.demo?(item.auctionType==='reverse'?(ar?'جرّب المطالبة ⚡':'Claim demo price ⚡'):(ar?'زايد تجريبياً ⚡':'Place demo bid ⚡')):
      item.auctionType==='reverse'?(ar?'اخطفها الآن ⚡':'Claim this price ⚡'):(ar?'زايد الآن ⚡':'Place bid ⚡')}
     {!item.demo&&item.auctionType!=='reverse'&&' · +'+money(item.increment,locale)}</button>}
    {claimMessage&&<p role="status" className="stage-ticker">{claimMessage}</p>}
    <Link className="stage-secondary" href="/offers"><Gavel size={16}/> {ar?'عروض البائع':'Seller offers'}</Link>
   </div>
  </div>
 </article>;
}
export function SwipeStage(){
 const ar=useLocale()==='ar',region=useRegion(),scroll=useRef<HTMLElement>(null);
 const [live,setLive]=useState<ArenaAuction[]>([]);
 const [status,setStatus]=useState<'loading'|'ready'>('loading');
 const [demoRows,setDemoRows]=useState<StageDemoAuction[]>([]);
 const [offset,setOffset]=useState(0),[index,setIndex]=useState(0);
 const [photos,setPhotos]=useState<Record<string,string[]>>({});
 const photoCache=useRef<Record<string,string[]>>({}),indexRef=useRef(0);
 const demoCities=useMemo(()=>region?(region.city?[region.city]:regions[region.region].cities.map(city=>city.en)):MENA_CITIES,[region]);
 useEffect(()=>{const seed=window.setTimeout(()=>setDemoRows(createStageDemoAuctions(Date.now(),demoCities)),0);return()=>clearTimeout(seed);},[demoCities]);
 const regionDemoRows=demoRows.map((row,i)=>({...row,city:demoCities[i%demoCities.length]}));
 useEffect(()=>{
  let active=true;
  async function refresh(){
   try{
    const r=await fetch('/api/agent/live-auctions',{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!r.ok)throw Error('feed');
    const data=await r.json() as {auctions:ArenaAuction[];server_now:string};
    const dropsResponse=await fetch('/api/auctions/reverse-drop',{cache:'no-store',signal:AbortSignal.timeout(8000)});
    const drops=dropsResponse.ok?await dropsResponse.json() as {auctions:Array<{id:string;listing_id:string;title:string;city:string;category:string;starts_at:string;ends_at:string;start_piasters:number;current_price_piasters:number;floor_price_piasters:number;drop_piasters_per_second:number;seller_id:string;seller_name:string;certified_at:string|null;auction_type:'reverse'}>}:null;
    if(!active)return;
    const regular=Array.isArray(data.auctions)?data.auctions:[];
    const reverse=(drops?.auctions||[]).map(a=>({...a,highest_piasters:a.current_price_piasters,increment_piasters:a.drop_piasters_per_second,auction_type:'reverse' as const}));
    const rows=[...regular,...reverse] as ArenaAuction[];
    setLive(rows);setOffset(Date.parse(data.server_now)-Date.now()||0);setStatus('ready');
   }catch{if(active){setLive([]);setStatus('ready');}}
  }
  const first=window.setTimeout(()=>void refresh(),0);
  const poll=window.setInterval(()=>{if(!document.hidden)void refresh();},15000);
  const visible=()=>{if(!document.hidden)void refresh();};
  window.addEventListener('tofahat-bid',visible);document.addEventListener('visibilitychange',visible);
  return ()=>{active=false;clearTimeout(first);clearInterval(poll);window.removeEventListener('tofahat-bid',visible);
   document.removeEventListener('visibilitychange',visible);};
 },[]);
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
 const regionLive=live.filter(a=>matchesRegion(a.city,region));
 const items=regionLive.length?regionLive.map(toLive):regionDemoRows.map(toLive);
 const demoBid=useCallback((id:string)=>{const now=Date.now();setDemoRows(rows=>rows.map((row,i)=>row.id===id?bidOnStageDemo({...row,city:demoCities[i%demoCities.length]},now):row));},[demoCities]);
 const demoClaim=useCallback((id:string)=>{const now=Date.now();setDemoRows(rows=>rows.map((row,i)=>row.id===id?claimStageDemo({...row,city:demoCities[i%demoCities.length]},now):row));},[demoCities]);
 const demoReset=useCallback((id:string)=>{const now=Date.now();setDemoRows(rows=>rows.map((row,i)=>row.id===id?resetStageDemo({...row,city:demoCities[i%demoCities.length]},now):row));},[demoCities]);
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
 function onScroll(){
  const el=scroll.current;if(!el)return;
  const next=stageIndex(el.scrollTop,el.clientHeight,items.length);
  if(next!==indexRef.current){indexRef.current=next;setIndex(next);reactMascot('ring');}
 }
 useEffect(()=>{
  const frame=requestAnimationFrame(()=>{
   const el=scroll.current;if(!el)return;
   const next=Math.min(indexRef.current,Math.max(0,items.length-1));
   if(next!==indexRef.current){indexRef.current=next;setIndex(next);el.scrollTo({top:next*el.clientHeight,behavior:'instant'});}
  });
  return ()=>cancelAnimationFrame(frame);
 },[items.length]);
 return <>
  <main className="swipe-stage" ref={scroll} onScroll={onScroll} tabIndex={0}
   aria-label={ar?'منصة المزادات بالتمرير':'Vertical auction stage'}>
   <div className="stage-stories-strip"><SellerStories/></div>
   {status==='loading'&&!items.length&&<div className="stage-placeholder" role="status"><span className="stage-loader"/>{ar?'جار تحميل المزادات…':'Loading auctions…'}</div>}
   {items.map((item,i)=><StageSlide key={item.id} item={item} active={i===index} near={Math.abs(i-index)<=1} offset={offset}
    photos={photos[item.live.listing_id]||[]} onDemoBid={demoBid} onDemoClaim={demoClaim} onDemoReset={demoReset}/>)}
  </main>
  {items.length>1&&<nav className="stage-pagination" aria-label={ar?'التنقل بين المزادات':'Auction navigation'}>
   <button onClick={()=>go(-1)} disabled={index===0} aria-label={ar?'المزاد السابق':'Previous auction'}><ArrowUp size={19}/></button>
   <span>{index+1}/{items.length}</span>
   <button onClick={()=>go(1)} disabled={index>=items.length-1} aria-label={ar?'المزاد التالي':'Next auction'}><ArrowDown size={19}/></button>
  </nav>}
 </>;
}
