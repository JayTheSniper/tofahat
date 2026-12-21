'use client';
import Link from 'next/link';
import { MascotStage } from './brand-art';
import { reactMascot } from '@/lib/mascot-events';
import { ShareButton } from './share-button';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, BellRing, Volume2, VolumeX } from 'lucide-react';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/market';
import { auctionCadenceLabel, auctionCadencePhase, auctionCadenceVoice, type AuctionCadencePhase } from '@/lib/auction-cadence';

type Event={amount_piasters:number;created_at:string;alias:string};
type Auction={id:string;listing_id:string;title:string;ends_at:string;start_piasters:number;increment_piasters:number;highest_piasters:number|null;events:Event[]};
type Feed={server_now:string;auctions:Auction[]};
export function remaining(seconds:number){
 const s=Math.max(0,Math.ceil(seconds));
 const h=Math.floor(s/3600),m=Math.floor(s%3600/60);
 return (h?String(h).padStart(2,'0')+':':'')+String(m).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}
function say(text:string,ar:boolean){
 if(!('speechSynthesis' in window))return;
 window.speechSynthesis.cancel();
 const voice=new SpeechSynthesisUtterance(text);
 voice.lang=ar?'ar-EG':'en-US';voice.rate=.95;
 window.speechSynthesis.speak(voice);
}
function ring(){
 try{
  const ctx=new AudioContext(),now=ctx.currentTime;
  for(const [offset,freq] of [[0,880],[.13,1174]]){
   const osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.type='sine';osc.frequency.value=freq;gain.gain.setValueAtTime(.0001,now+offset);
   gain.gain.exponentialRampToValueAtTime(.13,now+offset+.015);
   gain.gain.exponentialRampToValueAtTime(.0001,now+offset+.35);
   osc.connect(gain);gain.connect(ctx.destination);osc.start(now+offset);osc.stop(now+offset+.36);
  }
  window.setTimeout(()=>void ctx.close(),800);
 }catch{/* Audio is optional. */}
}
export function AuctionStage(){
 const locale=useLocale(),ar=locale==='ar';
 const [feed,setFeed]=useState<Feed|null>(null),[now,setNow]=useState(0),[offset,setOffset]=useState(0);
 const [error,setError]=useState(false),[sound,setSound]=useState(false),[message,setMessage]=useState('');
 const [shared,setShared]=useState<{lot:Auction;won:boolean}|null>(null);
 const [busy,setBusy]=useState(''),[amounts,setAmounts]=useState<Record<string,string>>({});
 const [escrow,setEscrow]=useState<number|null>(null);
 const known=useRef<Record<string,number|null>>({}),soundRef=useRef(false),active=useRef(true);
 const cadenceRef=useRef<{auctionId:string;phase:AuctionCadencePhase}>({auctionId:'',phase:'active'});
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  let active=true;
  async function check(){
   const {data:{user}}=await db!.auth.getUser();
   if(!user||!active)return;
   const r=await db!.rpc('escrow_availability_v1');
   if(active&&!r.error)setEscrow(Number(r.data));
  }
  void check();return ()=>{active=false;};
 },[]);
 const load=useCallback(async()=>{
  const db=getSupabase();if(!db){setError(true);return;}
  const {data,error}=await db.rpc('live_bidding_feed_v1');
  if(!active.current)return;
  if(error||!data){setError(true);return;}
  const f=data as Feed;
  for(const a of f.auctions){
   const old=known.current[a.id];
   if(old!==undefined && a.highest_piasters!==null && a.highest_piasters!==old && soundRef.current){
    reactMascot('bid');
    const alias=a.events[0]?.alias||'';
    say(ar?'جرس فومو! مزايد '+alias+' قدّم '+money(a.highest_piasters,locale):'FomoDeal bell! Bidder '+alias+' offered '+money(a.highest_piasters,locale),ar);
   }
   known.current[a.id]=a.highest_piasters;
  }
  const time=Date.now();setNow(time);setOffset(Date.parse(f.server_now)-time);setFeed(f);setError(false);
 },[ar,locale]);
 useEffect(()=>{
  if(!feed||!now)return;
  const next=feed.auctions.map(a=>({auction:a,seconds:(Date.parse(a.ends_at)-now-offset)/1000}))
   .filter(item=>item.seconds>0).sort((a,b)=>a.seconds-b.seconds)[0];
  if(!next)return;
  const phase=auctionCadencePhase(next.seconds),previous=cadenceRef.current;
  const rank:Record<AuctionCadencePhase,number>={active:0,once:1,twice:2,ended:3};
  if(previous.auctionId===next.auction.id&&rank[phase]>rank[previous.phase]&&(phase==='once'||phase==='twice')&&soundRef.current){
   ring();say(auctionCadenceVoice(phase,locale),ar);
  }
  cadenceRef.current={auctionId:next.auction.id,phase};
 },[feed,now,offset,locale,ar]);
 useEffect(()=>{
  active.current=true;known.current={};
  const refresh=()=>{if(!document.hidden)void load();};
  refresh();
  const poll=window.setInterval(refresh,10000),tick=window.setInterval(()=>setNow(Date.now()),1000);
  const db=getSupabase();
  const channel=db?.channel('auction-room-live-updates').on('postgres_changes',
   {event:'*',schema:'public',table:'live_auction_updates'},refresh).subscribe();
  document.addEventListener('visibilitychange',refresh);
  return ()=>{active.current=false;clearInterval(poll);clearInterval(tick);if(db&&channel)void db.removeChannel(channel);document.removeEventListener('visibilitychange',refresh);};
 },[load]);
 useEffect(()=>()=>{if('speechSynthesis' in window)window.speechSynthesis.cancel();},[]);
 function toggleSound(){
  const next=!sound;setSound(next);soundRef.current=next;
  if(next){ring();say(ar?'أهلاً بكم في مزاد فومو!':'Welcome to the FomoDeal auction!',ar);}
  else if('speechSynthesis' in window)window.speechSynthesis.cancel();
 }
 async function bid(a:Auction,claim=false){
  const db=getSupabase();if(!db)return;
  const {data:{user}}=await db.auth.getUser();
  if(!user){setMessage(ar?'سجل الدخول للمشاركة.':'Sign in to participate.');return;}
  const next=a.highest_piasters===null?a.start_piasters:a.highest_piasters+a.increment_piasters;
  const value=amounts[a.id]?Math.round(Number(amounts[a.id])*100):next;
  if(!claim&&(!Number.isSafeInteger(value)||value<next||value>1000000000)){setMessage(ar?'قيمة العرض أقل من الحد المطلوب أو غير صالحة.':'Enter a valid bid at or above the minimum.');return;}
  setBusy(a.id);setMessage('');
  try{
   const response=claim?null:await db.auth.getSession();
   const bidResponse=claim?null:await fetch('/api/auctions/bid',{method:'POST',headers:{'Content-Type':'application/json',
    Authorization:'Bearer '+(response?.data.session?.access_token||'')},
    body:JSON.stringify({auctionId:a.id,amountPiasters:value,requestId:crypto.randomUUID()})});
   const r=claim?await db.rpc('claim_live_bidding_v1',{p_auction:a.id}):{error:bidResponse?.ok?null:new Error('Bid unavailable')};
   setMessage(r.error?(r.error.message.includes('Verified escrow')
     ?(ar?'يلزم رصيد تأمين مؤكد ومتاح قبل المزايدة.':'A verified available escrow balance is required to bid.')
     :(ar?'تعذر التنفيذ. حدّث المزاد وتحقق من الوقت والسعر.':'Unable to submit. Check the current price and time.')):
     claim?(ar?'تم إنشاء العرض. تابع من صفحة العروض.':'Offer created. Continue on the Offers page.'):(ar?'تم تسجيل المزايدة.':'Bid recorded.'));
   if(!r.error){setAmounts(v=>({...v,[a.id]:''}));setShared({lot:a,won:claim});reactMascot(claim?'win':'bid');}
   await load();
  }finally{setBusy('');}
 }
 return <main className="auction-stage">
  <section className="panel auction-intro">
   <MascotStage className="auction-mascot-stage" base="glass"/>
   <div><span className="hero-label">{ar?'استوديو فومو':'FomoDeal Studio'}</span>
    <h1>{ar?'ساحة المزادات':'Auction stage'}</h1>
    <p>{ar?'تابع المزايدات مع شخصية فومو وجرس المزاد.':'Follow bids with the FomoDeal character and auction bell.'}</p>
    <p className="muted">{escrow===null
      ?(ar?'المزايدة تتطلب رصيد تأمين مؤكداً.':'Bidding requires verified escrow.')
      :(ar?'التأمين المتاح · ':'Available escrow · ')+money(escrow,locale)}</p>
    <button className="secondary" onClick={toggleSound} aria-pressed={sound}>{sound?<Volume2 size={17}/>:<VolumeX size={17}/>} {sound?(ar?'إيقاف الصوت':'Mute voice'):(ar?'تشغيل الصوت':'Enable voice')}</button>
    <button className="pill" onClick={()=>{ring();if(sound)say(ar?'الجرس جاهز!':'Bell ready!',ar);}}><BellRing size={17}/> {ar?'جرّب الجرس':'Test bell'}</button>
   </div>
  </section>
  {message&&<p role="status" className="panel">{message} <Link href="/account">{ar?'حسابي':'Account'}</Link> · <Link href="/offers">{ar?'العروض':'Offers'}</Link></p>}
  {shared&&<section className="panel share-celebration"><h2>{shared.won?(ar?'تم تسجيل عرض الفوز ⚡':'Winning offer created ⚡'):(ar?'تم تسجيل مزايدتك ⚡':'Your bid was recorded ⚡')}</h2>
   <ShareButton path={'/listing/'+shared.lot.listing_id} title={shared.lot.title} endsAt={shared.lot.ends_at} celebration={shared.won} bar/></section>}
  {error&&<p role="status" className="panel">{ar?'تعذر تحديث المزادات حالياً.':'Auction updates are currently unavailable.'} <button className="secondary" onClick={()=>void load()}>{ar?'إعادة المحاولة':'Retry'}</button></p>}
  {!feed&&!error&&<p role="status">{ar?'جار تحميل المزادات…':'Loading auctions…'}</p>}
  {feed&&!feed.auctions.length&&<section className="panel"><Bell size={24}/><h2>{ar?'الجرس ينتظر أول مزاد':'The bell is waiting for the first auction'}</h2>
   <p>{ar?'لا توجد مزادات منشورة الآن. يمكنك بدء مزاد من صفحة إعلانك.':'There are no published auctions yet. Start one from your listing page.'}</p>
   <Link className="secondary" href="/">{ar?'تصفح السوق':'Browse market'}</Link></section>}
  {feed?.auctions.map(a=>{
   const seconds=(Date.parse(a.ends_at)-now-offset)/1000,ended=seconds<=0;
   const cadence=auctionCadencePhase(seconds);
   const next=a.highest_piasters===null?a.start_piasters:a.highest_piasters+a.increment_piasters;
   return <article className="panel auction-card" id={'auction-'+a.id} key={a.id}>
    <div className="header"><Link href={'/listing/'+a.listing_id}><h2>{a.title}</h2></Link>
     <span className="auction-clock">{ended?(ar?'انتهى':'Ended'):remaining(seconds)}</span></div>
    <p className={'auction-cadence auction-cadence-'+cadence} aria-live="polite">{auctionCadenceLabel(cadence,locale)}</p>
    <p className="price">{money(a.highest_piasters??a.start_piasters,locale)}</p>
    <p className="muted">{a.highest_piasters===null?(ar?'سعر البداية':'Starting price'):(ar?'أعلى مزايدة':'Highest bid')}</p>
    <div className="auction-events" aria-label={ar?'آخر المزايدات':'Recent bids'}>
     {a.events.length?a.events.map((e,i)=><p key={e.created_at+i}><Bell size={14}/> {ar?'المزايد':'Bidder'} <b dir="ltr">{e.alias}</b> · {money(e.amount_piasters,locale)}</p>):
       <p className="muted">{ar?'لم تُسجل مزايدات بعد.':'No bids recorded yet.'}</p>}
    </div>
    {!ended?<div className="actions">
     <input className="field" type="number" min={next/100} step=".01" value={amounts[a.id]||''} placeholder={String(next/100)} aria-label={ar?'قيمة المزايدة':'Bid amount'} onChange={e=>setAmounts({...amounts,[a.id]:e.target.value})}/>
     <button className="primary" disabled={!!busy||error} onClick={()=>void bid(a)}>{ar?'تسجيل مزايدة':'Place bid'}</button>
    </div>:a.highest_piasters!==null&&<button className="secondary" disabled={!!busy||error} onClick={()=>void bid(a,true)}>{ar?'طلب عرض الفائز':'Claim winning offer'}</button>}
    <p className="muted">{ar?'المزايدة طلب عرض غير ملزم. يخضع الشراء لقبول البائع.':'Bids are non-binding offer requests. Purchase requires seller acceptance.'}</p>
   </article>;
  })}
 </main>;
}
