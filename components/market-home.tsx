'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Bell, SlidersHorizontal, Store } from 'lucide-react';
import { CharacterArt } from './brand-art';
import { ShareButton } from './share-button';
import { HomeBid } from './home-bid';
import { useCharacterPose } from './use-character-pose';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/market';
import { categoryNames, defaultPreferences, marketCategories, readPreferences, roleNames, roles,
 type MarketCategory, type MarketPreferences, type MarketRole } from '@/lib/market-categories';

type Auction={seller_id:string;seller_name:string;increment_piasters:number;id:string;listing_id:string;title:string;category:MarketCategory;city:string;image_url:string;ends_at:string;start_piasters:number;highest_piasters:number|null};
type Listing={id:string;title:string;city:string;image_url:string;market_category:MarketCategory;price_piasters:number};
export function MarketHome(){
 const locale=useLocale(),ar=locale==='ar';
 const {pose,changePose}=useCharacterPose('market-home');
 const [prefs,setPrefs]=useState<MarketPreferences>(defaultPreferences),[loaded,setLoaded]=useState(false);
 const [settings,setSettings]=useState(false),[tab,setTab]=useState<'live'|'fixed'>('live');
 const [auctions,setAuctions]=useState<Auction[]>([]),[listings,setListings]=useState<Listing[]>([]);
 const [filter,setFilter]=useState<MarketCategory|'all'>('all');
 const [now,setNow]=useState(0),[error,setError]=useState(false),[busy,setBusy]=useState(true),[notice,setNotice]=useState('');
 const seen=useRef<Set<string>|null>(null);
 useEffect(()=>{queueMicrotask(()=>{const p=readPreferences();setPrefs(p);setLoaded(true);setSettings(false);});},[]);
 function save(next:MarketPreferences){
  setPrefs(next);try{localStorage.setItem('tofahat-market-preferences',JSON.stringify(next));}catch{}
 }
 async function alerts(){
  if(prefs.alerts){save({...prefs,alerts:false});return;}
  if(!('Notification' in window)){setNotice(ar?'المتصفح لا يدعم التنبيهات.':'Notifications are unavailable in this browser.');return;}
  const permission=await Notification.requestPermission();
  if(permission==='granted'){seen.current=null;save({...prefs,alerts:true});setNotice(ar?'التنبيهات مفعلة أثناء فتح السوق.':'Alerts enabled while the market is open.');}
  else setNotice(ar?'لم يُسمح بالتنبيهات.':'Notification permission was not granted.');
 }
 useEffect(()=>{
  if(!loaded)return;
  const db=getSupabase();if(!db){queueMicrotask(()=>{setError(true);setBusy(false);});return;}
  let active=true;
  async function refresh(){
   if(document.hidden)return;
   const {data,error:err}=await db!.rpc('market_auction_feed_v2');
   if(!active)return;
   setBusy(false);setError(!!err);
   if(err||!data)return;
   const rows=data.auctions as Auction[];
   if(prefs.alerts&&seen.current&&'Notification' in window&&Notification.permission==='granted'){
    const fresh=rows.find(a=>!seen.current!.has(a.id)&&(!prefs.categories.length||prefs.categories.includes(a.category)));
    if(fresh){try{new Notification(ar?'مزاد جديد في تفاحات':'New Tofahat auction',{body:fresh.title});}catch{}}
   }
   seen.current=new Set(rows.map(a=>a.id));setAuctions(rows);setNow(Date.now());
  }
  void refresh();const timer=window.setInterval(()=>void refresh(),15000);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('tofahat-bid',refresh);
  return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('tofahat-bid',refresh);};
 },[loaded,prefs.alerts,prefs.categories,ar]);
 useEffect(()=>{
  if(tab!=='fixed')return;
  const db=getSupabase();if(!db)return;
  let active=true;
  void db.from('listings').select('id,title,city,image_url,market_category,price_piasters')
   .eq('status','active').eq('is_sample',false).not('certified_at','is',null).order('created_at',{ascending:false}).limit(60)
   .then(({data,error:err})=>{if(active){setError(!!err);setListings((data||[]) as Listing[]);}});
  return ()=>{active=false;};
 },[tab]);
 const matches=(category:MarketCategory,title:string)=>
  (filter==='all'||category===filter)&&(!prefs.categories.length||prefs.categories.includes(category))&&!!title;
 const live=auctions.filter(a=>Date.parse(a.ends_at)>now&&matches(a.category,a.title));
 const fixed=listings.filter(a=>matches(a.market_category,a.title));
 return <main className="market-home">
  <div className="market-compact-tools">
   <button className="market-character" onClick={changePose} aria-label={ar?'حرّك تفاحة':'Animate Tofaha'}><CharacterArt pose={pose}/></button>
   <div className="market-tabs">
    <button className={'pill '+(tab==='fixed'?'selected':'')} onClick={()=>setTab(tab==='fixed'?'live':'fixed')}><Store size={17}/> {ar?'السوق الثابت':'Fixed listings'}</button>
    <button className="pill" onClick={()=>setSettings(!settings)} aria-label={ar?'التفضيلات':'Preferences'}><SlidersHorizontal size={17}/></button>
    <Link className="pill" href="/account">{ar?'حسابي':'Account'}</Link>
   </div>
  </div>
  {settings&&<section className="market-setup">
   <div className="header"><strong>{ar?'التفضيلات':'Preferences'}</strong><button className="pill" onClick={()=>setSettings(false)}>{ar?'تم':'Done'}</button></div>
   <div className="market-chips">{roles.map((r:MarketRole)=><button key={r} className={'pill '+(prefs.role===r?'selected':'')} onClick={()=>save({...prefs,role:r})}>{roleNames[r][locale]}</button>)}</div>
   <div className="market-chips">{marketCategories.map(c=><button key={c} className={'pill '+(prefs.categories.includes(c)?'selected':'')} onClick={()=>{setFilter('all');save({...prefs,categories:prefs.categories.includes(c)?prefs.categories.filter(x=>x!==c):[...prefs.categories,c]});}}>{categoryNames[c][locale]}</button>)}</div>
   <button className="pill" onClick={()=>void alerts()}><Bell size={16}/> {prefs.alerts?(ar?'إيقاف التنبيهات':'Disable alerts'):(ar?'تفعيل التنبيهات':'Enable alerts')}</button>
   {notice&&<p role="status">{notice}</p>}
  </section>}
  {tab==='fixed'&&<div className="market-chips"><button className="pill" onClick={()=>setTab('live')}>{ar?'العودة للمزادات':'Back to auctions'}</button>
   {marketCategories.map(c=><button key={c} className={'pill '+(filter===c?'selected':'')} onClick={()=>setFilter(filter===c?'all':c)}>{categoryNames[c][locale]}</button>)}
  </div>}
  {error&&<p role="status" className="panel">{ar?'تعذر تحديث السوق حالياً.':'Market updates are unavailable right now.'}</p>}
  {tab==='live'&&busy&&<p role="status">{ar?'جار التحميل…':'Loading…'}</p>}
  {tab==='live'&&!busy&&!error&&!live.length&&<section className="market-empty"><CharacterArt pose={pose}/><div>
   <strong>{ar?'لا توجد مزايدات نشطة الآن':'No active auctions right now'}</strong>
   <p>{ar?'ستظهر الفرص الجديدة هنا عند نشرها.':'New auctions appear here when published.'}</p>
   <Link className="pill" href="/sell">{ar?'اعرض للبيع':'Sell an item'}</Link></div></section>}
  {tab==='fixed'&&!fixed.length&&<p className="panel">{ar?'لا توجد عروض ثابتة مطابقة الآن.':'No matching fixed listings.'}</p>}
  <div className="market-cards">
   {tab==='live'&&live.map(a=><article className="market-tile" key={a.id}>
    <div className="tile-meta"><span className="live-dot"/> {categoryNames[a.category]?.[locale]} · {a.city}</div>
    <h2 dir="auto">{a.title}</h2>
    {a.seller_id&&<Link className="seller-link" href={'/profile/'+a.seller_id}>{a.seller_name|| (ar?'البائع':'Seller')}</Link>}
    <strong className="price">{money(a.highest_piasters??a.start_piasters,locale)}</strong>
    <p className="muted">{ar?'ينتهي':'Ends'} {new Date(a.ends_at).toLocaleTimeString(ar?'ar-EG':'en-EG',{hour:'2-digit',minute:'2-digit'})}</p>
    <HomeBid id={a.id} minimum={a.highest_piasters===null?a.start_piasters:a.highest_piasters+a.increment_piasters} onBid={()=>window.dispatchEvent(new Event('tofahat-bid'))}/>
    <ShareButton path={'/listing/'+a.listing_id} title={a.title}/>
   </article>)}
   {tab==='fixed'&&fixed.map(a=><article className="market-tile" key={a.id}><div className="tile-meta">{categoryNames[a.market_category]?.[locale]} · {a.city}</div>
    <h2 dir="auto">{a.title}</h2><strong className="price">{money(a.price_piasters,locale)}</strong>
    <Link className="primary" href={'/listing/'+a.id}>{ar?'التفاصيل':'Details'}</Link><ShareButton path={'/listing/'+a.id} title={a.title}/>
   </article>)}
  </div>
 </main>;
}
