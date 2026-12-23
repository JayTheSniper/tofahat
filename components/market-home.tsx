'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Clock3, Search, Store, Video } from 'lucide-react';
import { CharacterArt } from './brand-art';
import { ShareButton } from './share-button';
import { HomeBid } from './home-bid';
import { SellerStories } from './seller-stories';
import { useCharacterPose } from './use-character-pose';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/market';
import { normalizeQuery } from '@/lib/arena';
import { countdown } from '@/lib/arena';
import { categoryNames, defaultPreferences, isMarketQuickFilter, matchesInterests, matchesMarketQuickFilter,
 marketQuickFilterNames, marketQuickFilters, readPreferences, type MarketCategory, type MarketPreferences, type MarketQuickFilter } from '@/lib/market-categories';

type Auction={starts_at:string;quantity:number;seller_id:string;seller_name:string;increment_piasters:number;id:string;listing_id:string;title:string;category:MarketCategory;city:string;image_url:string;video_url?:string|null;ends_at:string;start_piasters:number;highest_piasters:number|null;bidder_count?:number};
type Listing={id:string;owner_id?:string;title:string;city:string;image_url:string;market_category:MarketCategory;price_piasters:number;video_url?:string|null};
export function MarketHome(){
 const locale=useLocale(),ar=locale==='ar';
 const {pose}=useCharacterPose('market-home');
 const [prefs,setPrefs]=useState<MarketPreferences>(defaultPreferences),[loaded,setLoaded]=useState(false);
 const [tab,setTab]=useState<'live'|'fixed'|'videos'>('live');
 const [query,setQuery]=useState('');
 const [auctions,setAuctions]=useState<Auction[]>([]),[listings,setListings]=useState<Listing[]>([]);
 const [filter,setFilter]=useState<MarketQuickFilter>('all');
 const [promotions,setPromotions]=useState<string[]>([]),[verified,setVerified]=useState<string[]>([]);
 useEffect(()=>{let active=true;void fetch('/api/monetization/featured',{cache:'no-store'}).then(r=>r.json())
  .then((data:{featured:Array<{id:string}>;verified:string[]})=>{if(active){setPromotions(data.featured.map(x=>x.id));setVerified(data.verified||[]);}}).catch(()=>{});return ()=>{active=false;};},[]);
 const [now,setNow]=useState(0),[error,setError]=useState(false),[busy,setBusy]=useState(true);

 useEffect(()=>{queueMicrotask(()=>{const params=new URLSearchParams(window.location.search),requested=params.get('category');setPrefs(readPreferences());setQuery(params.get('q')||'');setLoaded(true);if(requested&&isMarketQuickFilter(requested))setFilter(requested);});},[]);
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
   setAuctions(rows);setNow(Date.now());
  }
  void refresh();const timer=window.setInterval(()=>void refresh(),15000);
  const clock=window.setInterval(()=>setNow(Date.now()),1000);
  const channel=db.channel('market-live-market-updates').on('postgres_changes',
   {event:'*',schema:'public',table:'live_auction_updates'},()=>void refresh()).subscribe();
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('tofahat-bid',refresh);
  return ()=>{active=false;clearInterval(timer);clearInterval(clock);void db.removeChannel(channel);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('tofahat-bid',refresh);};
 },[loaded,prefs.alerts,prefs.categories,ar]);
 useEffect(()=>{
  if(tab==='live')return;
  const db=getSupabase();if(!db)return;
  let active=true;
  async function load(){
   const result=await db!.from('listings').select('id,owner_id,title,city,image_url,market_category,price_piasters,video_url')
    .eq('status','active').eq('is_sample',false).or('certified_at.not.is.null,seller_type.eq.merchant').order('created_at',{ascending:false}).limit(80);
   if(!active)return;
   if(!result.error){setListings((result.data||[]) as Listing[]);setError(false);return;}
   // Product browsing remains available before the optional video migration is applied.
   const fallback=await db!.from('listings').select('id,title,city,image_url,market_category,price_piasters')
    .eq('status','active').eq('is_sample',false).or('certified_at.not.is.null,seller_type.eq.merchant').order('created_at',{ascending:false}).limit(80);
   if(active){setError(!!fallback.error);setListings((fallback.data||[]) as Listing[]);}
  }
  void load();return ()=>{active=false;};
 },[tab]);
 const matches=(category:MarketCategory,title:string,city:string)=>
  matchesMarketQuickFilter(filter,category,title)&&matchesInterests(category,title,prefs,city);
 const term=normalizeQuery(query);
 const matchesSearch=(title:string,city:string,category:string)=>!term||normalizeQuery(title+' '+city+' '+category).includes(term);
 const live=auctions.filter(a=>Date.parse(a.ends_at)>now&&matches(a.category,a.title,a.city)&&matchesSearch(a.title,a.city,a.category)).sort((a,b)=>Number(promotions.includes(b.listing_id))-Number(promotions.includes(a.listing_id))||Number(verified.includes(b.seller_id))-Number(verified.includes(a.seller_id)));
 const fixed=listings.filter(a=>matches(a.market_category,a.title,a.city)&&matchesSearch(a.title,a.city,a.market_category)).sort((a,b)=>Number(promotions.includes(b.id))-Number(promotions.includes(a.id))||Number(verified.includes(b.owner_id||''))-Number(verified.includes(a.owner_id||'')));
 const videos=fixed.filter(a=>!!a.video_url);
 return <main className="market-home">
  <div className="market-welcome market-welcome-compact">
   <div><span className="market-kicker"><span className="live-dot"/> {ar?'أسواق وتسوق مباشر':'Live market and shopping'}</span>
    <h1>{ar?'أسواق مباشرة وعروض من البائعين':'Live market and seller offers'}</h1>
    <p>{ar?'شاهد المنتجات، تابع البائعين، وشارك في السوق عند جاهزيتك.':'Watch product clips, follow sellers, and join an market when you are ready.'}</p>
   </div>
   <Link className="primary" href="/sell">{ar?'اعرض منتجك':'List an item'}</Link>
  </div>
  <div className="market-discovery-head">
   <label className="market-search"><Search size={19} aria-hidden="true"/>
    <input type="search" value={query} onChange={e=>{const value=e.target.value;setQuery(value);const url=new URL(window.location.href);if(value.trim())url.searchParams.set('q',value.trim());else url.searchParams.delete('q');window.history.replaceState(null,'',url.pathname+url.search);}} placeholder={ar?'ابحث عن منتج أو سوق أو مدينة':'Search products, markets, or cities'} aria-label={ar?'ابحث في السوق':'Search the market'}/>
   </label>
   <div className="market-tabs" role="tablist" aria-label={ar?'نوع المحتوى':'Content type'}>
    <button role="tab" aria-selected={tab==='live'} className={'pill '+(tab==='live'?'selected':'')} onClick={()=>setTab('live')}>{ar?'أسواق لايف':'Live market'}</button>
    <button role="tab" aria-selected={tab==='fixed'} className={'pill '+(tab==='fixed'?'selected':'')} onClick={()=>setTab('fixed')}><Store size={16}/>{ar?'متاح دائماً':'In stock'}</button>
    <button role="tab" aria-selected={tab==='videos'} className={'pill '+(tab==='videos'?'selected':'')} onClick={()=>setTab('videos')}><Video size={16}/>{ar?'فيديوهات البائعين':'Seller videos'}</button>
    <Link className="primary" href="/auctions">{ar?'ساحة السوق':'Market room'}</Link>
   </div>
  </div>
  <SellerStories/>
  <div className="market-chips" role="group" aria-label={ar?'تصفية حسب الفئة':'Filter by category'}>
   {marketQuickFilters.map(c=><button key={c} type="button" aria-pressed={filter===c} className={'pill '+(filter===c?'selected':'')} onClick={()=>setFilter(c)}>{marketQuickFilterNames[c][locale]}</button>)}
  </div>
  {error&&<p role="status" className="panel">{ar?'تعذر تحديث السوق حالياً.':'Market updates are unavailable right now.'}</p>}
  {tab==='live'&&busy&&<p role="status">{ar?'جار التحميل…':'Loading…'}</p>}
  {tab==='live'&&!busy&&!error&&!live.length&&<section className="market-empty"><CharacterArt pose={pose}/><div>
   <strong>{ar?'لا توجد مزايدات نشطة الآن':'No active markets right now'}</strong>
   <p>{ar?'ستظهر الفرص الجديدة هنا عند نشرها.':'New markets appear here when published.'}</p>
   <Link className="pill" href="/sell">{ar?'اعرض للبيع':'Sell an item'}</Link></div></section>}
  {tab==='fixed'&&!fixed.length&&<p className="panel">{ar?'لا توجد منتجات متاحة مطابقة الآن.':'No matching in-stock products.'}</p>}
  {tab==='videos'&&!videos.length&&<p className="panel">{ar?'لا توجد فيديوهات بائعين مطابقة بعد.':'No matching seller videos yet.'}</p>}
  <div className="market-cards">
  {tab==='live'&&live.map(a=><article className="market-tile market-live-tile" id={'market-'+a.id} key={a.id}>
    <div className="market-live-media">
     {a.video_url?<video src={a.video_url} poster={a.image_url||undefined} muted playsInline controls preload="none" aria-label={ar?'فيديو المنتج':'Product video'}/>:a.image_url?<Image src={a.image_url} alt="" fill sizes="(max-width: 600px) 48vw, (max-width: 1000px) 31vw, 24vw" unoptimized/>:<CharacterArt pose={pose}/>}
     {promotions.includes(a.listing_id)&&<span className="stage-boost-chip">⚡ FomoDeal Boost</span>}
     <span className="market-live-tag"><span className="live-dot"/> {ar?'سوق مباشر':'Live market'}</span>
     <span className="market-live-clock" dir="ltr"><Clock3 size={14}/>{countdown(a.ends_at,now)}</span>
    </div>
    <div className="tile-meta">{categoryNames[a.category]?.[locale]} · {a.city}</div>
    <h2 dir="auto"><Link href={'/listing/'+a.listing_id}>{a.title}</Link></h2>
    {verified.includes(a.seller_id)&&<span className="fomo-verified-badge">✓ FomoDeal Verified</span>}
    {a.seller_id&&<Link className="seller-link" href={'/profile/'+a.seller_id}>{a.seller_name|| (ar?'البائع':'Seller')}</Link>}
    <strong className="price">{money(a.highest_piasters??a.start_piasters,locale)}</strong>
    <p className="muted">{a.bidder_count??0} {ar?'مزايد':'bidders'} · {ar?'الكمية':'Quantity'} {a.quantity}</p>
    {Date.parse(a.starts_at)>now?<p>{ar?'يبدأ':'Starts'} {new Date(a.starts_at).toLocaleTimeString(locale==='ar'?'ar-EG':'en-EG',{hour:'2-digit',minute:'2-digit'})}</p>:<HomeBid id={a.id} minimum={a.highest_piasters===null?a.start_piasters:a.highest_piasters+a.increment_piasters} listingId={a.listing_id} title={a.title} endsAt={a.ends_at} onBid={()=>window.dispatchEvent(new Event('tofahat-bid'))}/>}
    <ShareButton path={'/listing/'+a.listing_id} title={a.title} endsAt={a.ends_at} bar/>
   </article>)}
   {(tab==='fixed'?fixed:videos).map(a=><article className={'market-tile '+(tab==='videos'?'market-video-tile':'')} id={'listing-'+a.id} key={a.id}>
    {promotions.includes(a.id)&&<span className="stage-boost-chip">⚡ FomoDeal Boost</span>}
    {verified.includes(a.owner_id||'')&&<span className="fomo-verified-badge">✓ FomoDeal Verified</span>}
    {tab==='videos'&&a.video_url&&<video className="market-seller-video" src={a.video_url} poster={a.image_url||undefined} controls muted playsInline preload="none" aria-label={ar?'فيديو المنتج من البائع':'Seller product video'}/>}
    <div className="tile-meta">{categoryNames[a.market_category]?.[locale]} · {a.city}{tab==='videos'&&<span className="seller-video-label">{ar?'فيديو البائع':'Seller video'}</span>}</div>
    <h2 dir="auto">{a.title}</h2><strong className="price">{money(a.price_piasters,locale)}</strong>
    <Link className="primary" href={'/listing/'+a.id}>{ar?'التفاصيل':'Details'}</Link><ShareButton path={'/listing/'+a.id} title={a.title}/>
   </article>)}
  </div>
 </main>;
}
