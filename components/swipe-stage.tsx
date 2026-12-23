'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Bell, BellOff, BadgeCheck, ChevronLeft, ChevronRight, Camera, Gavel, Search, Share2, Sparkles, UserRound, X } from 'lucide-react';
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
import { finalCountdownWord, galleryUrls, moveStage, shouldShowFinalCountdown, stageIndex } from '@/lib/swipe-stage';
import { auctionMode, countdown, type ArenaAuction } from '@/lib/arena';
import { SellerStories } from './seller-stories';
import { FomoShieldBadge } from './fomo-shield-badge';
import { SquadDealCard } from './squad-deal-card';
import { NearestVenueBanner } from './nearest-venue-banner';
import { StockStage, type StockListing } from './stock-stage';
import { FomoBell } from './fomo-bell';

type StageItem={id:string;title:string;city:string;category:string;end:string;start:string;startPrice:number;price:number;
 increment:number;auctionType?:'ascending'|'reverse';sellerId?:string;sellerName?:string;certified?:boolean;live:ArenaAuction};
type PhotoRow={id:string;image_url?:string;image_urls?:string[]};
const cairoClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function cairoParts(timestamp:number){
 const parts=cairoClock.formatToParts(new Date(timestamp));
 const value=(key:Intl.DateTimeFormatPartTypes)=>Number(parts.find(part=>part.type===key)?.value||0);
 return {year:value('year'),month:value('month'),day:value('day'),hour:value('hour'),minute:value('minute'),second:value('second')};
}
function cairoDailyDrop(after:number){
 const current=cairoParts(after),day=new Date(Date.UTC(current.year,current.month-1,current.day+(current.hour>=21?1:0)));
 const wall=Date.UTC(day.getUTCFullYear(),day.getUTCMonth(),day.getUTCDate(),21,0,0);
 let estimate=wall;
 for(let attempt=0;attempt<2;attempt++){
  const shown=cairoParts(estimate);
  estimate+=wall-Date.UTC(shown.year,shown.month-1,shown.day,shown.hour,shown.minute,shown.second);
 }
 return estimate;
}
function NextScheduledDrop({ar,previewTitle,waitingCount=142}:{ar:boolean;previewTitle?:string;waitingCount?:number}){
 const [now,setNow]=useState<number|null>(null),[dropAt,setDropAt]=useState<number>(()=>cairoDailyDrop(Date.now()));
 const [reminderMessage,setReminderMessage]=useState('');
 const dialog=useRef<HTMLDialogElement>(null),dropRef=useRef<number|null>(dropAt);
 const reminderKey='fomodeal-daily-drop-reminder';
 useEffect(()=>{
  const target=dropAt;dropRef.current=target;
  const notifyIfDue=(timestamp:number)=>{
   try{
    const saved=Number(localStorage.getItem(reminderKey));
    if(saved&&saved<=timestamp){
     if(timestamp-saved<12*60*60*1000&&'Notification' in window&&Notification.permission==='granted')
      new Notification(ar?'بدأ سوق فوموديل اليومي':'The FomoDeal daily drop is live',{body:ar?'انضم إلى السوق المباشر الآن.':'Join the live market now.',icon:'/brand/fomodeal-bell.png',tag:'fomodeal-daily-drop'});
     localStorage.removeItem(reminderKey);
    }
   }catch{}
  };
  const tick=()=>{
   const current=Date.now();
   notifyIfDue(current);
   if(dropRef.current&&current>=dropRef.current){const next=cairoDailyDrop(current+1000);dropRef.current=next;setDropAt(next);}
   setNow(current);
  };
  const frame=window.requestAnimationFrame(tick),interval=window.setInterval(tick,1000);
  return()=>{window.cancelAnimationFrame(frame);window.clearInterval(interval);};
 },[ar,dropAt]);
 const remaining=now!==null&&dropAt!==null?Math.max(0,Math.ceil((dropAt-now)/1000)):null;
 const hours=remaining===null?'--':String(Math.floor(remaining/3600)).padStart(2,'0');
 const minutes=remaining===null?'--':String(Math.floor((remaining%3600)/60)).padStart(2,'0');
 const seconds=remaining===null?'--':String(remaining%60).padStart(2,'0');
 async function remind(){
  setReminderMessage('');
  if(!('Notification' in window)){setReminderMessage(ar?'الإشعارات غير متاحة في هذا المتصفح. يمكنك مشاركة موعد السوق عبر WhatsApp.':'Notifications are unavailable in this browser. You can share the drop time on WhatsApp.');dialog.current?.showModal();return;}
  try{
   const permission=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;
   if(permission==='granted'&&dropAt){localStorage.setItem(reminderKey,String(dropAt));setReminderMessage(ar?'تم ضبط التذكير على هذا الجهاز. أبقِ الموقع مفتوحاً لاستلام الإشعار.':'Reminder set on this device. Keep the site open to receive it.');return;}
   setReminderMessage(ar?'الإشعارات محظورة لهذا الموقع. يمكنك مشاركة موعد السوق عبر WhatsApp.':'Notifications are blocked for this site. You can share the drop time on WhatsApp.');dialog.current?.showModal();
  }catch{setReminderMessage(ar?'تعذر تفعيل الإشعار. شارك موعد السوق عبر WhatsApp.':'Could not enable notifications. Share the drop time on WhatsApp.');dialog.current?.showModal();}
 }
 const title=previewTitle|| (ar?'أحدث الهواتف والإلكترونيات بضمان موثق — يبدأ السعر من 1':'Latest phones and electronics with verified warranty — starting at 1');
 const shareText=ar?'ذكّرني بموعد السوق اليومي على فوموديل الساعة ٩ مساءً بتوقيت القاهرة: https://fomodeal.com':'Reminder: FomoDeal daily market at 9 PM Cairo time: https://fomodeal.com';
 return <section className="next-drop-card" aria-labelledby="next-drop-title">
  <div className="next-drop-topline"><span className="next-drop-live"><i aria-hidden="true"/>{ar?'السوق اليومي المباشر':'Daily live drop'}</span><span className="next-drop-timezone">{ar?'القاهرة':'Cairo'} · 9:00 PM</span></div>
  <div className="next-drop-heading"><div><p className="next-drop-kicker">{ar?'بطاقة السوق القادم':'NEXT SCHEDULED DROP'}</p><h1 id="next-drop-title">{ar?'السوق القادم يبدأ قريباً':'The next live market starts soon'}</h1></div></div>
  <div className="next-drop-countdown" role="timer" aria-label={ar?`الوقت المتبقي ${hours} ساعة و${minutes} دقيقة و${seconds} ثانية`:`${hours} hours, ${minutes} minutes and ${seconds} seconds remaining`}>
   <span><strong>{hours}</strong><small>{ar?'ساعة':'hours'}</small></span><b aria-hidden="true">:</b><span><strong>{minutes}</strong><small>{ar?'دقيقة':'minutes'}</small></span><b aria-hidden="true">:</b><span><strong>{seconds}</strong><small>{ar?'ثانية':'seconds'}</small></span>
  </div>
  <div className="next-drop-preview"><span aria-hidden="true">✦</span><p>{title}</p></div>
  <button type="button" className="next-drop-remind" onClick={()=>void remind()}><Bell size={19} aria-hidden="true"/>{ar?'ذكّرني عند البدء 🔔':'Remind me when it starts 🔔'}</button>
  <p className="next-drop-note">{ar?`${waitingCount} متسوق في انتظار الجرس`:`${waitingCount} shoppers waiting for the bell`}</p>
  {reminderMessage&&<p className="next-drop-note" role="status">{reminderMessage}</p>}
  <Link className="next-drop-market-link" href="/market">{ar?'تصفّح المنتجات المتاحة الآن':'Browse products available now'} <ChevronLeft size={16} aria-hidden="true"/></Link>
  <dialog ref={dialog} className="action-sheet next-drop-dialog" onClick={event=>{if(event.target===event.currentTarget)dialog.current?.close();}}>
   <div className="sheet-inner"><div className="sheet-header"><strong>{ar?'تذكير بموعد السوق':'Market reminder'}</strong><button type="button" className="pill" onClick={()=>dialog.current?.close()} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
    <p className="muted">{reminderMessage}</p><a className="primary next-drop-whatsapp" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer">{ar?'مشاركة الموعد عبر WhatsApp':'Share the time on WhatsApp'}</a>
   </div>
  </dialog>
 </section>;
}
function toLive(a:ArenaAuction):StageItem{
 return {id:a.id,title:a.title,city:a.city,category:a.category,end:a.ends_at,start:a.starts_at,startPrice:a.start_piasters,
  price:a.highest_piasters??a.start_piasters,increment:a.increment_piasters,auctionType:a.auction_type,
  sellerId:a.seller_id,sellerName:a.seller_name,certified:!!a.certified_at,live:a};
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
   void navigator.share({title:item.title,text:ar?'شاهد أسواق فوموديل ⚡':'See FomoDeal markets ⚡',url})
    .catch(e=>{if(!(e instanceof Error&&e.name==='AbortError'))showOptions();});
  }else showOptions();
 }
 return <>
  <button type="button" className="stage-rail-button" onClick={share}>
   <span className="stage-rail-icon"><Share2 size={23}/></span><small>{ar?'مشاركة':'Share'}</small>
  </button>
  <dialog ref={dialog} className="action-sheet stage-share-sheet" onClose={()=>setShown(false)} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
   <div className="sheet-inner">
    <div className="sheet-header"><strong>{ar?'مشاركة السوق':'Share market'}</strong>
     <button className="pill" onClick={()=>dialog.current?.close()} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
    {shown&&<ShareButton path={path} title={item.title} endsAt={item.live?.ends_at} bar/>}
   </div>
  </dialog>
 </>;
}
function StageSlide({item,active,near,offset,photos,boosted,verified}:{item:StageItem;active:boolean;near:boolean;offset:number;photos:string[];boosted:boolean;verified:boolean}){
 const locale=useLocale(),ar=locale==='ar',open=useActionSheet(),{event,sequence,sound}=useMascotMotion();
 const [now,setNow]=useState(0),[photoIndex,setPhotoIndex]=useState(0),[showArt,setShowArt]=useState(false);
 const [videoFailed,setVideoFailed]=useState(false),videoRef=useRef<HTMLVideoElement>(null);
 useEffect(()=>{const video=videoRef.current;if(!video)return;if(active)void video.play().catch(()=>{});else video.pause();},[active,item.live.video_url]);
 const [claimMessage,setClaimMessage]=useState(''),[claimBusy,setClaimBusy]=useState(false);
 const [lastChange,setLastChange]=useState<{price:number;overtime:boolean}|null>(null);
 const [optimisticBid,setOptimisticBid]=useState<{price:number;isLeading:boolean;pending:boolean}|null>(null);
 const [bidBusy,setBidBusy]=useState(false),[autoBusy,setAutoBusy]=useState(false),[autoEnabled,setAutoEnabled]=useState(false);
 const [autoMaximum,setAutoMaximum]=useState(''),[autoMessage,setAutoMessage]=useState('');
 const [autoExpanded,setAutoExpanded]=useState(false);
 const [customAmount,setCustomAmount]=useState('');
 const customSheet=useRef<HTMLDialogElement>(null);
 const bidBusyRef=useRef(false),gesture=useRef<{startX:number;timer:number;fired:boolean}|null>(null),swallowClick=useRef(false);
 const prior=useRef({price:item.price,end:item.end}),endedEvent=useRef(false);
 const announcedCountdown=useRef(''),announcedEnd=useRef('');
 const announcedHost=useRef('');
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
 useEffect(()=>{
  if(!active||item.auctionType==='reverse')return;
  let current=true;
  void (async()=>{
   const db=getSupabase();if(!db)return;
   const {data:{session}}=await db.auth.getSession();if(!session?.access_token)return;
   const result=await fetch('/api/auctions/auto-max?auctionId='+encodeURIComponent(item.id),{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store'});
   if(!current||!result.ok)return;
   const data=await result.json() as {enabled?:boolean};setAutoEnabled(data.enabled===true);
  })();
  return ()=>{current=false;};
 },[active,item.auctionType,item.id]);
 useEffect(()=>{
  if(!active||!sound||!lastChange||!('speechSynthesis' in window))return;
  const key=item.id+':'+lastChange.price+':'+item.end;if(announcedHost.current===key)return;announcedHost.current=key;
  const reverse=item.auctionType==='reverse';
  const saved=reverse&&item.startPrice>0?Math.max(0,Math.floor((item.startPrice-lastChange.price)*100/item.startPrice)):0;
  const sentence=reverse?(ar?`المذيع الذكي: السعر الآن أقل ${saved} بالمئة من سعر افتتاح الصفقة، ${money(lastChange.price,locale)}.`:`FomoDeal co-host: price is ${saved} percent below the opening ask, ${money(lastChange.price,locale)}.`)
   :(ar?`مزايدة جديدة، السعر الحالي ${money(lastChange.price,locale)}.`:`New bid. Current price ${money(lastChange.price,locale)}.`);
  const voice=new SpeechSynthesisUtterance(sentence);voice.lang=ar?'ar-EG':'en-US';voice.rate=.96;window.speechSynthesis.cancel();window.speechSynthesis.speak(voice);
 },[active,ar,item.auctionType,item.end,item.id,item.start,item.startPrice,lastChange,locale,sound]);
 const time=now+offset,secondsRemaining=Math.max(0,Math.ceil((Date.parse(item.end)-time)/1000));
 const minimumBid=item.live.highest_piasters==null?item.startPrice:Math.max(item.price+item.increment,item.startPrice);
 const showOptimistic=!!optimisticBid&&(optimisticBid.pending||item.price<=optimisticBid.price);
 const displayPrice=showOptimistic?optimisticBid!.price:item.price;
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
  if(active&&now&&ended&&!endedEvent.current){endedEvent.current=true;reactMascot('end');}
 },[active,now,ended]);
 if(!near)return <article className="stage-slide" inert aria-hidden="true"/>;
 const mode=item.auctionType==='reverse'?(ar?'سعر هابط ⚡':'Price drop ⚡'):auctionMode(item.start,item.end);
 const modeLabel=mode==='Price drop ⚡'||mode==='سعر هابط ⚡'?mode:
  (ar?'تصاعدي':'Ascending')+' · '+(mode==='rush'?(ar?'الذروة':'Rush'):mode==='standard'?(ar?'سريع':'Standard'):(ar?'السهرانين':'Off-peak'));
 const photo=photos[photoIndex]||photos[0],galleryCount=photos.length+(photos.length?1:0);
 async function claimDrop(){
  if(claimBusy||ended)return;
  const db=getSupabase();if(!db){open({kind:'account'});return;}
  setClaimBusy(true);setClaimMessage('');
  try{
   const {data:{session}}=await db.auth.getSession();if(!session?.access_token){open({kind:'account'});return;}
   const r=await fetch('/api/auctions/reverse-drop/claim',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({auctionId:item.id,requestId:crypto.randomUUID()})});
   if(r.ok){reactMascot('win');setClaimMessage(ar?'تم حجز الصفقة! 🎉':'Deal claimed! 🎉');window.dispatchEvent(new Event('tofahat-bid'));}
   else setClaimMessage(ar?'تعذر المطالبة؛ قد تكون الصفقة انتهت أو لم تعد متاحة.':'Could not claim; the deal may no longer be available.');
  }catch{setClaimMessage(ar?'تعذر الاتصال. حاول مرة أخرى.':'Connection failed. Please try again.');}
  finally{setClaimBusy(false);}
 }
 async function quickBid(customPiasters?:number){
  if(!active||ended||item.auctionType==='reverse'||bidBusyRef.current)return;
  const previous=optimisticBid,estimate=customPiasters??minimumBid;
  setOptimisticBid({price:estimate,isLeading:true,pending:true});setClaimMessage('');
  navigator.vibrate?.(12);reactMascot('bid');
  const db=getSupabase();
  if(!db){setOptimisticBid(previous);setClaimMessage(ar?'خدمة المزايدة غير متاحة الآن.':'Bidding is unavailable.');return;}
  bidBusyRef.current=true;setBidBusy(true);
  try{
   const {data:{session}}=await db.auth.getSession();
   if(!session?.access_token){setOptimisticBid(previous);open({kind:'account'});return;}
   const response=await fetch('/api/auctions/bid',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},
    body:JSON.stringify({auctionId:item.id,requestId:crypto.randomUUID(),amountPiasters:estimate})});
   const result=await response.json() as {error?:string;highestPiasters?:number;isLeading?:boolean};
   if(!response.ok){setOptimisticBid(previous);setClaimMessage(result.error||(ar?'تعذر تسجيل المزايدة. حدّث السوق وحاول مرة أخرى.':'Bid rejected. Refresh the market and try again.'));return;}
   setOptimisticBid({price:result.highestPiasters??estimate,isLeading:result.isLeading!==false,pending:false});
   setClaimMessage(result.isLeading===false?(ar?'تم تجاوزك تلقائيًا؛ السعر الحالي محدث.':'Another bidder’s maximum answered; the current price is shown.'):(ar?'أنت المتصدر الآن':'You are leading'));
   window.dispatchEvent(new Event('tofahat-bid'));
  }catch{
   setOptimisticBid(previous);setClaimMessage(ar?'فشل الاتصال؛ أُلغيت المزايدة المؤقتة.':'Connection failed; the pending bid was rolled back.');
  }finally{bidBusyRef.current=false;setBidBusy(false);}
 }
 function bidPointerDown(event:React.PointerEvent<HTMLButtonElement>){
  if(event.pointerType==='mouse'&&event.button!==0)return;
  const state={startX:event.clientX,timer:0,fired:false};
  state.timer=window.setTimeout(()=>{state.fired=true;swallowClick.current=true;void quickBid();},500);gesture.current=state;
 }
 function bidPointerUp(event:React.PointerEvent<HTMLButtonElement>){
  const state=gesture.current;if(!state)return;window.clearTimeout(state.timer);
  const delta=event.clientX-state.startX;
  if(state.fired)swallowClick.current=true;
  else if(Math.abs(delta)>36){swallowClick.current=true;if(delta>36)void quickBid();}
  gesture.current=null;
 }
 function bidPointerCancel(){const state=gesture.current;if(state)window.clearTimeout(state.timer);gesture.current=null;}
 function bidClick(){if(swallowClick.current){swallowClick.current=false;return;}void quickBid();}
 function openCustomSheet(){
  const minimum=minimumBid;
  setCustomAmount((minimum/100).toFixed(2));setAutoMessage('');customSheet.current?.showModal();
 }
 function adjustCustomAmount(direction:number){
  const minimum=minimumBid;
  const current=Math.max(minimum,Math.round((Number(customAmount)||0)*100));
  setCustomAmount((Math.max(minimum,current+direction*item.increment)/100).toFixed(2));
 }
 function submitCustomBid(){
  const piasters=Math.round(Number(customAmount)*100);
  const minimum=minimumBid;
  if(!Number.isSafeInteger(piasters)||piasters<minimum||piasters>1_000_000_000){
   setClaimMessage(ar?'يجب أن يساوي عرضك الحد الأدنى أو يتجاوزه.':'Your bid must meet or exceed the displayed minimum.');return;
  }
  customSheet.current?.close();void quickBid(piasters);
 }
 async function saveAutoMax(enabled:boolean){
  if(autoBusy||item.auctionType==='reverse')return;
  const amount=Math.round(Number(autoMaximum)*100);
  if(enabled&&(!Number.isSafeInteger(amount)||amount<100||amount>1_000_000_000)){setAutoMessage(ar?'أدخل سقفًا صالحًا بالجنيه.':'Enter a valid maximum in EGP.');return;}
  const db=getSupabase();if(!db){setAutoMessage(ar?'الخدمة غير متاحة.':'Service unavailable.');return;}
  setAutoBusy(true);setAutoMessage('');
  try{
   const {data:{session}}=await db.auth.getSession();if(!session?.access_token){open({kind:'account'});return;}
   const response=await fetch('/api/auctions/auto-max',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},
    body:JSON.stringify({auctionId:item.id,enabled,maxAmountPiasters:enabled?amount:undefined})});
   const result=await response.json() as {error?:string;enabled?:boolean;bidPlaced?:boolean;fundsReady?:boolean;isLeading?:boolean;highestPiasters?:number|null};
   if(!response.ok){setAutoMessage(result.error||(ar?'تعذر حفظ الحد الأقصى.':'Could not save the maximum.'));return;}
   setAutoEnabled(result.enabled===true);
   setAutoExpanded(false);
   if(result.bidPlaced||result.isLeading)setOptimisticBid({price:result.highestPiasters??item.price,isLeading:true,pending:false});
   setAutoMessage(!enabled?(ar?'أُوقفت المزايدة التلقائية.':'Auto-max is off.'):
    result.bidPlaced?(ar?'فُعّلت وتم تقديم أقل مزايدة.':'Enabled and the current minimum bid was placed.'):
    result.fundsReady===false?(ar?'حُفظ السقف؛ يلزم توفر رصيد ضمان متاح لتنفيذ مزايدة.':'Maximum saved; available bidder funds are needed before it can place a bid.'):
    (ar?'حُفظ السقف الخاص وسيزايد تلقائيًا عند تجاوزك.':'Private maximum saved; it will counter when you are outbid.'));
   if(result.bidPlaced)window.dispatchEvent(new Event('tofahat-bid'));
  }catch{setAutoMessage(ar?'تعذر الاتصال بحفظ المزايدة.':'Could not reach the auto-bid service.');}
  finally{setAutoBusy(false);}
 }
 function galleryStep(delta:number){
  const next=(photoIndex+(showArt?photos.length:0)+delta+galleryCount)%galleryCount;
  setShowArt(next===photos.length);setPhotoIndex(next===photos.length?0:next);
 }
 return <article className={'stage-slide'+(active?' is-active':'')+(boosted?' is-boosted':'')} aria-label={item.title} inert={!active}>
  <div className="stage-media" aria-hidden="true">
   {photo&&!showArt?<>
    <div className="stage-photo-blur" style={{backgroundImage:'url('+JSON.stringify(photo)+')'}}/>
    <div className="stage-photo-motion" key={photo}>{item.live.video_url&&!videoFailed&&photoIndex===0?
     <video ref={videoRef} className="stage-product-video" src={item.live.video_url} poster={photo} muted playsInline loop autoPlay={active} preload={active?'metadata':'none'} onError={()=>setVideoFailed(true)}/>:
     <Image src={photo} alt="" fill sizes="100vw" unoptimized loading="eager" className="stage-product-photo"/>}</div>
   </>:<div className="stage-illustration">{['gaming','audio','computers','wearables'].includes(item.category)
    ?<StageProductArt title={item.title} category={item.category}/>:<LotArt title={item.title} category={item.category}/>}</div>}
  </div>
  <div className="stage-shade" aria-hidden="true"/>
  <div className="stage-top-meta">
   {boosted&&<span className="stage-chip stage-boost-chip">⚡ FomoDeal Boost</span>}
   <span className="stage-chip stage-live"><i/> {ar?'مباشر':'Live'}</span>
   {verified&&<span className="stage-chip stage-boost-chip">✓ FomoDeal Verified</span>}
   {item.sellerId&&item.sellerName&&<Link className="stage-chip stage-seller-chip" href={'/profile/'+encodeURIComponent(item.sellerId)}><UserRound size={15}/><span>{item.sellerName}</span></Link>}
   <span className={'stage-chip stage-timer'+(secondsRemaining<=15?' is-urgent':'')} dir="ltr">⚡ {now?countdown(item.end,time):'--:--'} <span dir={ar?'rtl':'ltr'}>· {modeLabel}</span></span>
  </div>
  {shouldShowFinalCountdown(active,secondsRemaining)&&<div className={'stage-final-countdown'+(secondsRemaining<=3?' is-final-beat':'')} role="status" aria-live={sound?'off':'assertive'} key={item.id+':'+item.end+':'+secondsRemaining}>
   <strong>{new Intl.NumberFormat(ar?'ar-EG':'en-US',{useGrouping:false}).format(secondsRemaining)}</strong>
   <span>{ended?(ar?'انتهى السوق · بانتظار تأكيد النتيجة':'Market ended · result pending'):(ar?'العد التنازلي للنهاية':'Final countdown')}</span>
  </div>}
  {galleryCount>1&&<div className="stage-gallery" dir="ltr">
   <button type="button" onClick={()=>galleryStep(-1)} aria-label={ar?'الصورة السابقة':'Previous image'}><ChevronLeft size={18}/></button>
   <span>{(showArt?photos.length:photoIndex)+1}/{galleryCount}</span>
   <button type="button" onClick={()=>galleryStep(1)} aria-label={ar?'الصورة التالية':'Next image'}><ChevronRight size={18}/></button>
  </div>}
  <aside className="stage-rail" aria-label={ar?'إجراءات السوق':'Market actions'}>
   <StageBell ar={ar}/>
   <Link className="stage-rail-button stage-sell-button" href="/sell" aria-label={ar?'صوّر وبيع الآن':'Snap and sell now'}>
    <span className="stage-rail-icon"><Camera size={22}/></span><small>{ar?'بيع الآن':'Quick sell'}</small>
   </Link>
   <StageShare item={item} ar={ar} active={active}/>
   {item.sellerId?<Link className="stage-rail-button" href={'/profile/'+encodeURIComponent(item.sellerId)}>
    <span className="stage-rail-icon"><UserRound size={23}/></span><small>{ar?'البائع':'Seller'}</small></Link>:
    <span className="stage-rail-button stage-rail-muted"><span className="stage-rail-icon"><UserRound size={23}/></span><small>{ar?'البائع':'Seller'}</small></span>}
   <button type="button" className="stage-rail-button" onClick={()=>{reactMascot('ring');openCopilot();}}>
    <span className="stage-rail-icon"><Sparkles size={23}/></span><small>{ar?'اسأل فوموديل':'Ask FomoDeal'}</small>
   </button>
  </aside>
  {active&&event==='win'&&<div className="stage-confetti" aria-hidden="true">
   {Array.from({length:18},(_,i)=><i key={i} style={{'--i':i} as React.CSSProperties}/>)}
  </div>}
  {active&&event==='win'&&<div className="stage-victory" key={'victory-'+sequence} role="status" aria-label={ar?'مبروك، تم الفوز بالسوق':'Congratulations, market won'}>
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
   <p className="stage-price">{money(displayPrice,locale)}{showOptimistic&&optimisticBid?.isLeading&&<span className="stage-leading-badge">{ar?'أنت المتصدر':'You’re leading'}</span>}</p>
   <p className="stage-ticker" aria-live="polite">
    {lastChange?(lastChange.overtime?(ar?'⚡ مزايدة جديدة وتمديد 30 ثانية':'⚡ New bid · +30s overtime'):(ar?'🔥 عرض جديد · ':'🔥 New bid · ')+money(lastChange.price,locale)):
     ended?(ar?'انتهى السوق':'Market ended'):item.auctionType==='reverse'?(ar?'⚡ السعر يهبط تلقائياً — أول مطالبة صالحة تفوز':'⚡ Live price drop · first valid claim wins'):(ar?'⚡ السوق مباشر والسعر يتحدّث تلقائيًا':'⚡ Live market · price updates automatically')}
   </p>
   <div className="stage-bid-dock">
    {item.auctionType!=='reverse'&&<button type="button" className="stage-custom" onClick={openCustomSheet} disabled={ended}>
     <Gavel size={17}/>{ar?'مخصص':'Custom'}
    </button>}
    <button className="stage-bid" disabled={ended||bidBusy||claimBusy} onPointerDown={item.auctionType==='reverse'?undefined:bidPointerDown}
     onPointerUp={item.auctionType==='reverse'?undefined:bidPointerUp} onPointerCancel={item.auctionType==='reverse'?undefined:bidPointerCancel}
     onPointerLeave={item.auctionType==='reverse'?undefined:bidPointerCancel} onClick={item.auctionType==='reverse'?()=>void claimDrop():bidClick}
     aria-label={item.auctionType==='reverse'?(ar?'اخطف السعر الآن':'Claim this price now'):(ar?'زايد بلمسة أو اسحب لليمين أو اضغط مطولًا':'Bid by tapping, swiping right, or holding')}>
     {item.auctionType==='reverse'?(ar?'اخطفها الآن ⚡':'Claim this price ⚡'):(ar?'زايد الآن ⚡':'Place bid ⚡')}
     {item.auctionType!=='reverse'&&' · '+money(minimumBid,locale)} <span aria-hidden="true">»</span></button>
   </div>
   {claimMessage&&<p role="status" className="stage-ticker">{claimMessage}</p>}
   <dialog ref={customSheet} className="action-sheet stage-custom-sheet" onClick={e=>{if(e.target===e.currentTarget)customSheet.current?.close();}}>
    <div className="sheet-inner">
     <div className="sheet-header"><strong>{ar?'مزايدة مخصصة':'Custom bid'}</strong>
      <button type="button" className="pill" onClick={()=>customSheet.current?.close()} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
     {item.auctionType==='reverse'?<p className="muted">{ar?'السعر الهابط يُحجز بأول مطالبة صالحة. استخدم زر المطالبة في السوق.':'Reverse-drop deals go to the first valid claim. Use the claim button in the room.'}</p>:<>
      <p className="muted">{ar?'الحد الأدنى الحالي':'Current minimum'} · {money(minimumBid,locale)}</p>
      <div className="custom-bid-stepper" dir="ltr">
       <button type="button" onClick={()=>adjustCustomAmount(-1)} aria-label={ar?'خفض العرض':'Decrease bid'}>−</button>
       <label><span>{ar?'قيمة العرض':'Your bid'}</span><input value={customAmount} inputMode="decimal" type="number" min={minimumBid/100} step="0.01" onChange={e=>setCustomAmount(e.target.value)}/></label>
       <button type="button" onClick={()=>adjustCustomAmount(1)} aria-label={ar?'زيادة العرض':'Increase bid'}>+</button>
      </div>
      <label className="custom-auto-toggle"><input type="checkbox" checked={autoEnabled||autoExpanded} onChange={e=>{if(e.target.checked){setAutoMaximum(customAmount);setAutoExpanded(true);}else if(autoEnabled)void saveAutoMax(false);else setAutoExpanded(false);}}/>
       <span><strong>{ar?'مزايدة تلقائية ذكية':'Smart auto-bid'}</strong><small>{ar?'نزايد عنك بأقل زيادة حتى سقفك الخاص.':'We counter by the minimum increment up to your private ceiling.'}</small></span>
      </label>
      {(autoEnabled||autoExpanded)&&<div className="stage-auto-max-body custom-auto-max-body">
       <input type="number" inputMode="decimal" min={minimumBid/100} step="0.01" value={autoMaximum} onChange={e=>setAutoMaximum(e.target.value)} placeholder={ar?'الحد الأقصى':'Maximum'} aria-label={ar?'سقف المزايدة الخاص':'Private bid ceiling'}/>
       <button type="button" disabled={autoBusy} onClick={()=>void saveAutoMax(true)}>{autoBusy?(ar?'جارٍ الحفظ':'Saving…'):(ar?'حفظ السقف':'Save ceiling')}</button>
      </div>}
      {autoEnabled&&<button type="button" className="stage-auto-disable" disabled={autoBusy} onClick={()=>void saveAutoMax(false)}>{ar?'إيقاف المزايدة التلقائية':'Turn off auto-bid'}</button>}
      {autoMessage&&<p role="status" className="stage-auto-max-status">{autoMessage}</p>}
      <button type="button" className="stage-bid custom-bid-submit" onClick={submitCustomBid}>{ar?'أرسل المزايدة':'Place custom bid'} · {money(Math.round(Number(customAmount||0)*100),locale)}</button>
     </>}
    </div>
   </dialog>
   <div className="stage-trust-host"><FomoShieldBadge ar={ar}/><p className="stage-cohost" aria-live="polite"><Sparkles size={14}/><strong>{ar?'المذيع الذكي':'AI co-host'}</strong>{lastChange?(lastChange.overtime?(ar?' · وقت إضافي +٣٠ ثانية':' · +30s overtime'):(ar?' · مزايدة جديدة':' · new bid')):(ar?' · تعليق سوق مباشر':' · live market commentary')}</p></div>
   {item.live.seller_id&&<SquadDealCard listingId={item.live.listing_id} sellerId={item.live.seller_id} title={item.title} pricePiasters={item.live.start_piasters}/>}
  </div>
 </article>;
}
export function SwipeStage(){
 const ar=useLocale()==='ar',region=useRegion(),scroll=useRef<HTMLElement>(null);
 const [live,setLive]=useState<ArenaAuction[]>([]);
 const [featured,setFeatured]=useState<StockListing[]>([]),[localBoost,setLocalBoost]=useState<{id:string;title:string}|null>(null);
 const [verified,setVerified]=useState<string[]>([]);
 const [stock,setStock]=useState<StockListing[]>([]),[intro,setIntro]=useState(false);
 const [status,setStatus]=useState<'loading'|'ready'>('loading');
 const [offset,setOffset]=useState(0),[index,setIndex]=useState(0);
 const [photos,setPhotos]=useState<Record<string,string[]>>({});
 const photoCache=useRef<Record<string,string[]>>({}),indexRef=useRef(0);
 useEffect(()=>{
  try{if(!sessionStorage.getItem('fomo-stage-intro')){sessionStorage.setItem('fomo-stage-intro','1');queueMicrotask(()=>setIntro(true));}}
  catch{}
  const timer=window.setTimeout(()=>setIntro(false),1250);return ()=>clearTimeout(timer);
 },[]);
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  let active=true;
  async function load(){
   const query=()=>db!.from('listings').select('id,title,city,image_url,price_piasters,video_url')
    .eq('status','active').eq('is_sample',false).or('certified_at.not.is.null,seller_type.eq.merchant')
    .order('created_at',{ascending:false}).limit(60);
   const result=await query();
   if(result.error){const fallback=await db!.from('listings').select('id,title,city,image_url,price_piasters')
    .eq('status','active').eq('is_sample',false).or('certified_at.not.is.null,seller_type.eq.merchant')
    .order('created_at',{ascending:false}).limit(60);
    if(active&&!fallback.error)setStock((fallback.data||[]) as StockListing[]);return;}
   if(active)setStock((result.data||[]) as StockListing[]);
  }
  void load();const refresh=()=>{if(!document.hidden)void load();};
  document.addEventListener('visibilitychange',refresh);
  return ()=>{active=false;document.removeEventListener('visibilitychange',refresh);};
 },[]);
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
  const poll=window.setInterval(()=>{if(!document.hidden)void refresh();},60000);
  const db=getSupabase();
  const channel=db?.channel('swipe-stage-market-updates')
   .on('postgres_changes',{event:'*',schema:'public',table:'live_auction_updates'},()=>{if(!document.hidden)void refresh();})
   .on('postgres_changes',{event:'*',schema:'public',table:'reverse_drop_auctions'},()=>{if(!document.hidden)void refresh();})
   .subscribe();
  const visible=()=>{if(!document.hidden)void refresh();};
  window.addEventListener('tofahat-bid',visible);document.addEventListener('visibilitychange',visible);
  return ()=>{active=false;clearTimeout(first);clearInterval(poll);if(db&&channel)void db.removeChannel(channel);window.removeEventListener('tofahat-bid',visible);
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
 useEffect(()=>{
  let active=true;
  const refresh=()=>{if(document.hidden)return;const city=region?.city||'';
   void fetch('/api/monetization/featured?city='+encodeURIComponent(city),{cache:'no-store'}).then(r=>r.json())
    .then((data:{featured:StockListing[];local:Array<{id:string;title:string}>;verified:string[]})=>{
     if(active){setFeatured(data.featured||[]);setLocalBoost(data.local?.[0]||null);setVerified(data.verified||[]);}
    }).catch(()=>{});
  };
  const db=getSupabase();
  const channel=db?.channel('fomo-boost-updates').on('postgres_changes',{event:'UPDATE',schema:'public',table:'listings'},()=>refresh()).subscribe();
  refresh();document.addEventListener('visibilitychange',refresh);
  window.addEventListener('focus',refresh);
  return ()=>{active=false;document.removeEventListener('visibilitychange',refresh);window.removeEventListener('focus',refresh);if(db&&channel)void db.removeChannel(channel);};
 },[region?.city]);
 const boostIds=new Set(featured.map(x=>x.id));
 const regionLive=live.filter(a=>matchesRegion(a.city,region)).sort((a,b)=>Number(boostIds.has(b.listing_id))-Number(boostIds.has(a.listing_id))||Number(verified.includes(b.seller_id||''))-Number(verified.includes(a.seller_id||'')));
 const items=regionLive.map(toLive);
 const regionalStock=stock.filter(a=>matchesRegion(a.city,region)&&!!a.image_url);
 const unfilteredStock=regionalStock.length?regionalStock:stock.filter(a=>!!a.image_url);
 const extraFeatured=featured.filter(a=>!!a.image_url&&matchesRegion(a.city,region)&&!unfilteredStock.some(s=>s.id===a.id));
 const fallbackStock=[...extraFeatured,...unfilteredStock].sort((a,b)=>Number(boostIds.has(b.id))-Number(boostIds.has(a.id)));
 const featuredStock=items.length?fallbackStock.filter(a=>boostIds.has(a.id)&&!items.some(i=>i.live.listing_id===a.id)):[];
 const shownStock=items.length?featuredStock:fallbackStock;
 const stageCount=items.length+shownStock.length;
 const countRef=useRef(0);
 useEffect(()=>{countRef.current=stageCount;},[stageCount]);
 const go=useCallback((delta:number)=>{
  const el=scroll.current;if(!el)return;
  const next=moveStage(indexRef.current,delta,countRef.current);
  el.scrollTo({top:next*el.clientHeight,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 },[]);
 useEffect(()=>{
  function key(e:KeyboardEvent){
   if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
   if(document.querySelector('dialog[open]')||(e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable]')))return;
   if(!stageCount)return;
   e.preventDefault();go(e.key==='ArrowDown'?1:-1);
  }
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);
 },[go,stageCount]);
 function onScroll(){
  const el=scroll.current;if(!el)return;
  const next=stageIndex(el.scrollTop,el.clientHeight,stageCount);
  if(next!==indexRef.current){indexRef.current=next;setIndex(next);reactMascot('ring');}
 }
 useEffect(()=>{
  const frame=requestAnimationFrame(()=>{
   const el=scroll.current;if(!el)return;
   const next=Math.min(indexRef.current,Math.max(0,stageCount-1));
   if(next!==indexRef.current){indexRef.current=next;setIndex(next);el.scrollTo({top:next*el.clientHeight,behavior:'instant'});}
  });
  return ()=>cancelAnimationFrame(frame);
 },[stageCount]);
 return <>
  <main className="swipe-stage" ref={scroll} onScroll={onScroll} tabIndex={0}
   aria-label={ar?'منصة الأسواق بالتمرير':'Vertical market stage'}>
   <div className="stage-stories-strip"><SellerStories allowAdd={false}/><Link className="stage-market-shortcut" href="/market"><Search size={14} aria-hidden="true"/>{ar?'تصفّح فئات السوق':'Browse market categories'}</Link></div>
   <NearestVenueBanner stage/>
   {localBoost&&<Link className="stage-local-boost" href={'/listing/'+localBoost.id}>⚡ {ar?'عرض مميز قربك':'Featured near you'} · {localBoost.title}</Link>}
   {status==='loading'&&!stageCount&&<div className="stage-placeholder" role="status">
    <FomoBell mode="loading" size={64} label={ar?'جار تجهيز السوق':'Preparing the market'}/><span>{ar?'جار تجهيز السوق القادم…':'Preparing the next market…'}</span>
   </div>}
   {status==='ready'&&!stageCount&&<div className="stage-placeholder stage-empty">
    <NextScheduledDrop ar={ar} previewTitle={items[0]?.title||stock[0]?.title}/>
   </div>}
   {shownStock.map((listing,i)=><StockStage key={listing.id} listing={listing} active={i===index} boosted={boostIds.has(listing.id)}/>)}
   {items.map((item,i)=><StageSlide key={item.id} item={item} active={i+shownStock.length===index} near={Math.abs(i+shownStock.length-index)<=1} offset={offset} boosted={boostIds.has(item.live.listing_id)} verified={verified.includes(item.sellerId||'')}
    photos={photos[item.live.listing_id]||[]}/>)}
  </main>
  {intro&&<div className="stage-intro" aria-hidden="true"><span>3</span><span>2</span><span>1</span><strong>SOLD!</strong></div>}
  {stageCount>1&&<nav className="stage-pagination" aria-label={ar?'التنقل بين الأسواق':'Market navigation'}>
   <button onClick={()=>go(-1)} disabled={index===0} aria-label={ar?'السوق السابق':'Previous market'}><ArrowUp size={19}/></button>
   <span>{index+1}/{stageCount}</span>
   <button onClick={()=>go(1)} disabled={index>=stageCount-1} aria-label={ar?'السوق التالي':'Next market'}><ArrowDown size={19}/></button>
  </nav>}
 </>;
}
