'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Activity, BadgeCheck, Headphones, MapPin, PackageCheck, Search, Smartphone, Star, Store } from 'lucide-react';
import { categoryNames, marketCategories, type MarketCategory } from '@/lib/market-categories';
import { getSupabase } from '@/lib/supabase';
import { seedMarketListings, type MarketCurrency, type MarketTier } from '@/lib/seed-market';
import { useLocale } from './site';
import { ShareButton } from './share-button';
import { SaleTagIcon } from './sale-tag-icon';
import { WatchPriceButton } from './price-watchlist';

type MarketItem={
 id:string;owner_id:string;store_slug:string;store_name:string;store_rating:number|null;store_review_count:number;
 store_completed_deliveries:number;store_verified:boolean;title:string;model:string;city:string;district:string;
 location:string;image_url:string;image_urls:string[];market_category:MarketCategory;price_piasters:number;
 original_price_piasters:number|null;currency:MarketCurrency;condition:string;description:string;warranty:string;
 distance_km:number|null;tier:MarketTier;boosted:boolean;demo:boolean;video_url:string|null;quantity:number|null;
};
type Reputation={handle?:string;name?:string;city?:string;rating?:number|null;reviewers?:number;completed_deals?:number;community_verified?:boolean};
const locations=[
 {id:'all',ar:'كل المواقع',en:'All locations'},
 {id:'madinaty',ar:'مدينتي',en:'Madinaty'},
 {id:'bostan',ar:'مول البستان',en:'Al-Bostan Mall'},
 {id:'riyadh',ar:'الرياض',en:'Riyadh'},
 {id:'dubai',ar:'دبي',en:'Dubai'},
] as const;
const sorts=[
 {id:'rating',ar:'الأكثر تقييماً ⭐',en:'Top rated ⭐'},
 {id:'price',ar:'الأقل سعراً 💰',en:'Lowest price 💰'},
 {id:'nearby',ar:'الأقرب موقعاً 📍',en:'Nearest 📍'},
 {id:'sale',ar:'عروض SALE 🔥',en:'SALE deals 🔥'},
] as const;
type SortMode=typeof sorts[number]['id'];
const seedItems:MarketItem[]=seedMarketListings.map(item=>({...item,quantity:null}));
function normalize(value:string){return value.toLocaleLowerCase().normalize('NFKC').replace(/[ً-ٰٟ]/g,'').replace(/أ|إ|آ/g,'ا').replace(/ى/g,'ي').trim();}
function formatPrice(value:number,currency:MarketCurrency,locale:'ar'|'en'){
 return new Intl.NumberFormat(locale==='ar'?'ar-EG':'en-US',{style:'currency',currency,maximumFractionDigits:0}).format(value/100);
}
function locationMatches(item:MarketItem,selected:string){
 if(selected==='all')return true;
 const text=normalize([item.city,item.district,item.location].join(' '));
 const terms:Record<string,string[]>={madinaty:['مدينتي','madinaty'],bostan:['مول البستان','البستان','al-bostan','bostan'],riyadh:['الرياض','riyadh'],dubai:['دبي','dubai']};
 return (terms[selected]||[]).some(term=>text.includes(normalize(term)));
}
function visualFor(category:MarketCategory){
 if(category==='audio')return <Headphones size={64} strokeWidth={1.4}/>;
 if(category==='computers'||category==='gaming')return <PackageCheck size={64} strokeWidth={1.4}/>;
 return <Smartphone size={64} strokeWidth={1.4}/>;
}
function productPhoto(item:MarketItem){
 const title=item.title.toLowerCase();
 const photo=title.includes('airpods')?'photo-1572569511254-d8f925fe2cbb':title.includes('anker')?'photo-1583863788434-e58a36330cf0':title.includes('watch')||title.includes('ساعة')?'photo-1523275335684-37898b6baf30':title.includes('fragrance')||title.includes('عطر')?'photo-1594035910387-fea47794261f':title.includes('macbook')?'photo-1517336714731-489689fd1ca8':item.market_category==='audio'?'photo-1505740420928-5e560c06d30e':item.market_category==='accessories'?'photo-1523275335684-37898b6baf30':'photo-1511707171634-5f897ff02aa9';
 return `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=900&q=82`;
}
function toMarketItem(row:Record<string,unknown>,reputation:Reputation|null):MarketItem|null{
 const id=String(row.id||''),ownerId=String(row.owner_id||'');
 const categoryValue=String(row.market_category||'electronics');
 if(!id||!ownerId||!Number.isFinite(Number(row.price_piasters))||!marketCategories.includes(categoryValue as Exclude<MarketCategory,'appliances'>))return null;
 const tierValue=String(row.listing_tier||'deal'),boosted=tierValue==='fomo_boost'&&Date.parse(String(row.boost_expires_at||''))>Date.now();
 const imageUrls=Array.isArray(row.image_urls)?row.image_urls.filter((value):value is string=>typeof value==='string'&&value.length>0):[];
 const currency=String(row.currency||'EGP').toUpperCase();
 return {id,owner_id:ownerId,store_slug:reputation?.handle||ownerId,
  store_name:reputation?.name||'متجر موثق',store_rating:typeof reputation?.rating==='number'?reputation.rating:null,
  store_review_count:Number(reputation?.reviewers||0),store_completed_deliveries:Number(reputation?.completed_deals||0),
  store_verified:!!row.certified_at||!!reputation?.community_verified,title:String(row.title||row.model||'منتج'),
  model:String(row.model||row.title||''),city:String(row.city||reputation?.city||''),district:'',location:String(row.city||reputation?.city||''),
  image_url:String(row.image_url||imageUrls[0]||''),image_urls:imageUrls,market_category:categoryValue as MarketCategory,
  price_piasters:Number(row.price_piasters),original_price_piasters:Number.isFinite(Number(row.original_price_piasters))&&Number(row.original_price_piasters)>Number(row.price_piasters)?Number(row.original_price_piasters):null,
  currency:(currency==='SAR'?'SAR':currency==='AED'?'AED':'EGP') as MarketCurrency,
  condition:String(row.condition||''),description:String(row.description||''),warranty:'',distance_km:null,
  tier:boosted?'store':tierValue==='fomo_live'?'instant':'instant',boosted,demo:false,video_url:typeof row.video_url==='string'?row.video_url:null,
  quantity:Number.isFinite(Number(row.quantity))?Math.max(0,Number(row.quantity)):null};
}

export function BookingStyleExplorer({initialSort='rating',categoryPage,fomoCash=false}:{initialSort?:SortMode;categoryPage?:string;fomoCash?:boolean}={}){
 const locale=useLocale(),ar=locale==='ar';
 const pathname=usePathname();
 const params=useSearchParams();
 const requestedLocation=params.get('location')||'all';
 const [items,setItems]=useState<MarketItem[]>(seedItems),[query,setQuery]=useState(params.get('q')||''),[location,setLocation]=useState(locations.some(item=>item.id===requestedLocation)?requestedLocation:'all');
 const [category,setCategory]=useState<MarketCategory|'all'>(categoryPage&&marketCategories.includes(categoryPage as Exclude<MarketCategory,'appliances'>)?categoryPage as MarketCategory:'all'),[sort,setSort]=useState<SortMode>(initialSort);
 const [liveCounts,setLiveCounts]=useState<Record<string,number>>({});
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  let active=true;
  async function load(){
   const columns='id,owner_id,title,brand,model,condition,description,image_url,image_urls,city,price_piasters,original_price_piasters,quantity,market_category,currency,listing_tier,boost_expires_at,certified_at,seller_type,video_url';
   const result=await db!.from('listings').select(columns).eq('status','active').eq('is_sample',false)
    .order('created_at',{ascending:false}).limit(80);
   let records=(result.data||[]) as unknown as Array<Record<string,unknown>>;
   if(result.error){
    const fallback=await db!.from('listings').select('id,owner_id,title,model,condition,image_url,city,price_piasters,original_price_piasters,quantity,market_category,certified_at,seller_type')
     .eq('status','active').eq('is_sample',false).order('created_at',{ascending:false}).limit(80);
    records=(fallback.data||[]) as unknown as Array<Record<string,unknown>>;
   }
   if(!active)return;
   if(!records.length){setItems(seedItems);return;}
   const rows=records;
   const owners=[...new Set(rows.map(row=>String(row.owner_id||'')).filter(Boolean))].slice(0,24);
   const profiles=await Promise.all(owners.map(async owner=>{
    const {data}=await db!.rpc('market_reputation_v1',{p_id:owner});
    return [owner,(data||null) as Reputation|null] as const;
   }));
   if(!active)return;
   const profileMap=new Map(profiles);
   const mapped=rows.map(row=>toMarketItem(row,profileMap.get(String(row.owner_id||''))||null)).filter((item):item is MarketItem=>!!item);
   setItems(mapped.length?mapped:seedItems);
  }
  void load().catch(()=>{if(active)setItems(seedItems);});
  return()=>{active=false;};
 },[]);
 useEffect(()=>{
  let active=true;
  void fetch('/api/monetization/featured',{cache:'no-store'}).then(response=>response.json()).then((data:{featured?:Array<{id:string}>})=>{
   if(!active||!Array.isArray(data.featured))return;
   const promoted=new Set(data.featured.map(item=>item.id));
   setItems(current=>current.map(item=>({...item,boosted:item.boosted||promoted.has(item.id)})));
  }).catch(()=>{});
  return()=>{active=false;};
 },[]);
 useEffect(()=>{
  if(!fomoCash)return;
  let active=true;
  async function refreshLive(){
   try{
    const response=await fetch('/api/agent/live-auctions',{cache:'no-store'});
    if(!response.ok)return;
    const data=await response.json() as {auctions?:Array<{listing_id?:string;bidder_count?:number}>};
    if(!active||!Array.isArray(data.auctions))return;
    const counts:Record<string,number>={};
    for(const event of data.auctions){if(event.listing_id&&Number.isFinite(Number(event.bidder_count)))counts[event.listing_id]=Math.max(0,Number(event.bidder_count));}
    setLiveCounts(counts);
   }catch{}
  }
  void refreshLive();
  const timer=window.setInterval(()=>void refreshLive(),20000);
  return()=>{active=false;window.clearInterval(timer);};
 },[fomoCash]);
 const visible=useMemo(()=>{
  const term=normalize(query);
  const filtered=items.filter(item=>locationMatches(item,location)&&
   (categoryPage==='watches'?/watch|ساعة|ساعات/i.test(item.title):categoryPage==='fragrances'?/perfume|fragrance|عطر|عطور/i.test(item.title):categoryPage==='sale'?item.tier==='sale'||item.original_price_piasters!==null:category==='all'||item.market_category===category)&&
   (sort!=='sale'||item.tier==='sale'||item.original_price_piasters!==null)&&
   (!term||normalize([item.title,item.model,item.store_name,item.city,item.district,item.location,categoryNames[item.market_category]?.[locale]||''].join(' ')).includes(term)));
  return filtered.sort((left,right)=>{
   if(left.boosted!==right.boosted)return left.boosted?-1:1;
   if(sort==='price')return left.price_piasters-right.price_piasters;
   if(sort==='nearby')return (left.distance_km??Number.MAX_SAFE_INTEGER)-(right.distance_km??Number.MAX_SAFE_INTEGER);
   if(sort==='sale')return (right.original_price_piasters??0)-(left.original_price_piasters??0);
   return (right.store_rating??0)-(left.store_rating??0);
  });
 },[category,categoryPage,items,locale,location,query,sort]);
 function changeQuery(value:string){
  setQuery(value);const url=new URL(window.location.href);
  if(value.trim())url.searchParams.set('q',value.trim());else url.searchParams.delete('q');
  window.history.replaceState(null,'',url.pathname+url.search);
 }
 const featuredCashItem=fomoCash?visible.find(item=>!item.demo):undefined;
 return <main className={'booking-explorer'+(fomoCash?' booking-explorer-cash':'')}>
  <header className={'booking-intro'+(fomoCash?' booking-cash-intro':'')}><div><span className="booking-kicker"><Store size={15}/>{fomoCash?(ar?'فومو كاش ⚡':'FOMO CASH ⚡'):(ar?'السوق':'Market')}</span>
   <h1>{fomoCash?(ar?'سعر واضح. شراء أسرع.':'Clear prices. Faster checkout.'):(ar?'اكتشف منتجات المتاجر القريبة':'Find products from nearby stores')}</h1>
   <p>{fomoCash?(ar?'عروض متاحة الآن، مع السعر والمخزون والتفاعل المباشر حين تتوفر بياناته.':'Available offers with clear pricing, real stock, and live activity when available.'):(ar?'ابحث، قارن الأسعار، واختر المنتج والمتجر المناسبين.':'Search, compare prices, and choose the right product and store.')}</p>
  </div></header>
  <section className="booking-search-panel" aria-label={ar?'البحث والتصفية':'Search and filters'}>
   <label className="booking-search"><Search size={20} aria-hidden="true"/><input value={query} onChange={event=>changeQuery(event.target.value)} type="search" placeholder={ar?'ابحث عن آيفون، إلكترونيات، أو متاجر قريبة...':'Search phones, electronics, or nearby stores...'} aria-label={ar?'ابحث عن منتج أو متجر':'Search products or stores'}/></label>
   <div className="booking-filter-row"><span className="booking-filter-label"><MapPin size={15}/>{ar?'الموقع':'Location'}</span>
    <div className="booking-pills">{locations.map(item=><button type="button" key={item.id} className={'booking-pill '+(location===item.id?'is-active':'')} aria-pressed={location===item.id} onClick={()=>{setLocation(item.id);const url=new URL(window.location.href);if(item.id==='all')url.searchParams.delete('location');else url.searchParams.set('location',item.id);window.history.replaceState(null,'',url.pathname+url.search);}}>{item[locale]}</button>)}</div>
   </div>
   <div className="booking-filter-row"><span className="booking-filter-label"><Store size={15}/>{ar?'الفئة':'Category'}</span>
    <div className="booking-pills"><button type="button" className={'booking-pill '+(category==='all'?'is-active':'')} aria-pressed={category==='all'} onClick={()=>setCategory('all')}>{ar?'الكل':'All'}</button>
     {marketCategories.map(item=><Link href={'/category/'+item} key={item} className={'booking-pill '+(category===item?'is-active':'')}>{categoryNames[item][locale]}</Link>)}{(['watches','fragrances','sale'] as const).map(item=><Link key={item} href={'/category/'+item} className="booking-pill">{item==='watches'?(ar?'الساعات':'Watches'):item==='fragrances'?(ar?'العطور':'Fragrances'):'SALE'}</Link>)}</div>
   </div>
   <div className="booking-filter-row"><span className="booking-filter-label"><Star size={15}/>{ar?'ترتيب النتائج':'Sort'}</span>
    <div className="booking-pills">{sorts.map(item=><button type="button" key={item.id} className={'booking-pill '+(sort===item.id?'is-active':'')} aria-pressed={sort===item.id} onClick={()=>setSort(item.id)}>{item[locale]}</button>)}</div>
   </div>
  </section>
  <div className="booking-results-heading"><h2>{ar?'منتجات السوق':'Market products'}</h2><span>{visible.length} {ar?'منتج':'products'}</span><ShareButton path={pathname||'/market'} shareText={ar?'اكتشف منتجات السوق على فوموديل':'Explore market products on FomoDeal'}/></div>
  {visible.length?<div className="booking-product-grid">{visible.map(item=>{
   const sale=item.tier==='sale'||(item.original_price_piasters!==null&&item.original_price_piasters>item.price_piasters);
   const storeHref='/store/'+encodeURIComponent(item.store_slug);
   const itemHref='/item/'+encodeURIComponent(item.id);
   const checkoutHref='/checkout?item='+encodeURIComponent(item.id);
   return <article className="booking-product-card" key={item.id}>
    <Link href={itemHref} className="booking-product-media" aria-label={(ar?'عرض ':'View ')+item.title}>
     <Image src={item.image_url||productPhoto(item)} alt={item.title} fill sizes="(max-width: 640px) 50vw, (max-width: 1000px) 33vw, 25vw" unoptimized/>
     {item.boosted&&<span className="booking-boosted">{ar?'مُروَّج ⚡':'Boosted ⚡'}</span>}
     {sale&&<SaleTagIcon className="booking-sale-tag" size={56}/>}
     {item.demo&&<span className="booking-demo">{ar?'منتج تجريبي':'Sample product'}</span>}
     {fomoCash&&!item.demo&&liveCounts[item.id]!==undefined&&<span className="booking-live-now"><Activity size={13}/>{ar?'مباشر · '+liveCounts[item.id]+' مشارك':'Live · '+liveCounts[item.id]+' participants'}</span>}
    </Link>
    <div className="booking-product-copy">
     <div className="booking-product-category"><span>{categoryNames[item.market_category]?.[locale]||item.market_category}</span><span>{item.demo?(ar?'بيانات توضيحية':'Sample data'):item.store_rating!==null?`⭐ ${item.store_rating}${item.store_review_count?` (${item.store_review_count})`:''}`:(ar?'لا توجد تقييمات':'No ratings')}</span></div>
     <h3><Link href={itemHref}><bdi dir="auto">{item.title}</bdi></Link></h3>
     {item.original_price_piasters&&item.original_price_piasters>item.price_piasters&&<span className="booking-old-price">{formatPrice(item.original_price_piasters,item.currency,locale)}</span>}
     <strong className="booking-price">{formatPrice(item.price_piasters,item.currency,locale)}</strong>
     {fomoCash&&item.original_price_piasters&&item.original_price_piasters>item.price_piasters&&<span className="booking-cash-drop">{ar?'السعر انخفض':'Price reduced'} · {formatPrice(item.original_price_piasters-item.price_piasters,item.currency,locale)} {ar?'أقل':'off'}</span>}
     {fomoCash&&!item.demo&&item.quantity!==null&&<span className={'booking-stock'+(item.quantity<=3?' is-low':'')}>{item.quantity>0?(ar?'المتبقي '+item.quantity+' قطع':'Only '+item.quantity+' left'):(ar?'نفد المخزون':'Out of stock')}</span>}
     <Link className="booking-store-link" href={storeHref}><span>{item.store_name}</span>{item.store_verified&&<BadgeCheck size={16} aria-label={ar?'متجر موثق':'Verified store'}/>}</Link>
     {!item.demo&&<WatchPriceButton item={item}/>}
     <span className="booking-location">{item.distance_km!==null?<>{ar?'على بُعد':'About'} {new Intl.NumberFormat(locale==='ar'?'ar-EG':'en-US',{maximumFractionDigits:1}).format(item.distance_km)} {ar?'كم':'km'} · </>:''}{item.location||item.city}</span>
     {item.warranty&&<span className="booking-trust-pill">{item.demo?(ar?'ضمان توضيحي':'Illustrative warranty'):(ar?'ضمان المتجر':'Store warranty')} 🛡️</span>}
     {item.boosted&&<span className="booking-boost-note">{ar?'فوموديل بوست':'FomoDeal Boost'}</span>}
     <Link className="primary booking-buy" href={checkoutHref}>{ar?'تابع الشراء':'Continue to checkout'}</Link>
    </div>
   </article>;
  })}</div>:<section className="booking-no-results"><Search size={24}/><p>{ar?'لا توجد منتجات مطابقة. غيّر البحث أو الفلاتر.':'No matching products. Adjust your search or filters.'}</p><button className="secondary" onClick={()=>{setQuery('');setLocation('all');setCategory('all');setSort('rating');}}> {ar?'عرض كل المنتجات':'Show all products'}</button></section>}
  {featuredCashItem&&<aside className="fomo-cash-sticky" aria-label={ar?'الشراء السريع':'Quick checkout'}><div><small>{ar?'اختيار سريع':'Quick pick'}</small><strong><bdi dir="auto">{featuredCashItem.title}</bdi></strong><span>{formatPrice(featuredCashItem.price_piasters,featuredCashItem.currency,locale)}</span></div><Link href={'/checkout?item='+encodeURIComponent(featuredCashItem.id)}>{ar?'تابع الشراء بضغطة واحدة ⚡':'Continue in one tap ⚡'}</Link></aside>}
 </main>;
}

export function ItemGlyph({category}:{category:MarketCategory}){
 return <span className="booking-product-icon">{visualFor(category)}</span>;
}
