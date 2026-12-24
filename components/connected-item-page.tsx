'use client';
import Link from 'next/link';
import { useEffect,useState } from 'react';
import { BadgeCheck,MapPin,PackageCheck,ShieldCheck,Star } from 'lucide-react';
import { loadConnectedItem,type ConnectedItem } from '@/lib/marketplace-graph';
import { useLocale } from './site';
import { ShareButton } from './share-button';
import { ProductAngleViewer } from './product-angle-viewer';
import { recordViewedItem } from '@/lib/user-memory';
import { WatchPriceButton } from './price-watchlist';
const categoryLabel:Record<string,{ar:string;en:string}>={phones:{ar:'هواتف',en:'Phones'},audio:{ar:'صوتيات',en:'Audio'},electronics:{ar:'إلكترونيات',en:'Electronics'},computers:{ar:'أجهزة كمبيوتر',en:'Computers'},gaming:{ar:'ألعاب',en:'Gaming'},accessories:{ar:'إكسسوارات',en:'Accessories'},appliances:{ar:'أجهزة منزلية',en:'Home appliances'}};
function price(value:number,currency:string,ar:boolean){return new Intl.NumberFormat(ar?'ar-EG':'en-US',{style:'currency',currency,maximumFractionDigits:0}).format(value/100);}

export function ConnectedItemPage({id}:{id:string}){
 const ar=useLocale()==='ar';const [item,setItem]=useState<ConnectedItem|null>(null),[loaded,setLoaded]=useState(false);
 useEffect(()=>{let active=true;void loadConnectedItem(id).then(value=>{if(active){setItem(value);setLoaded(true);if(value&&!value.demo)recordViewedItem(value.id);}}).catch(()=>{if(active)setLoaded(true);});return()=>{active=false;};},[id]);
 if(!loaded)return <main className="connected-page"><p role="status">{ar?'جار تحميل المنتج…':'Loading product…'}</p></main>;
 if(!item)return <main className="connected-page"><Link href="/market">{ar?'العودة إلى السوق':'Back to market'}</Link><section className="connected-empty"><h1>{ar?'المنتج غير متاح حالياً':'Product unavailable'}</h1><p>{ar?'قد يكون المنتج قد بيع أو أُزيل من السوق.':'This product may have sold or been removed from the market.'}</p><Link className="primary" href="/market">{ar?'استكشف السوق':'Browse the market'}</Link></section></main>;
 const storeHref='/store/'+encodeURIComponent(item.store_slug),checkoutHref='/checkout?item='+encodeURIComponent(item.id),sale=item.original_price_piasters!==null&&item.original_price_piasters>item.price_piasters;
 return <main className="connected-page connected-item-page">
  <nav className="connected-breadcrumb"><Link href="/market">{ar?'السوق':'Market'}</Link><span>/</span><span>{categoryLabel[item.market_category]?.[ar?'ar':'en']||item.market_category}</span></nav>
  <div className="connected-item-layout">
   <div className="connected-item-main">
    <ProductAngleViewer title={item.title} category={item.market_category} images={item.image_urls.length?item.image_urls:item.image_url?[item.image_url]:[]}/>
    {item.demo&&<p className="connected-demo-note">{ar?'بيانات توضيحية للتصميم؛ السعر والمخزون والضمان والتقييمات ليست عروضاً فعلية.':'Design sample only; price, stock, warranty, and ratings are not live offers.'}</p>}
    <section className="connected-section"><div className="connected-title-row"><div><p className="connected-eyebrow">{categoryLabel[item.market_category]?.[ar?'ar':'en']||item.market_category}</p><h1>{item.title}</h1><p className="connected-muted">{[item.brand,item.model,item.condition].filter(Boolean).join(' · ')}</p></div>{sale&&<span className="connected-sale">SALE</span>}</div><ShareButton path={'/item/'+encodeURIComponent(item.id)} title={item.title} shareText={ar?'شارك تفاصيل المنتج':'Share product details'}/>
     <div className="connected-price-line"><strong>{price(item.price_piasters,item.currency,ar)}</strong>{sale&&item.original_price_piasters&&<del>{price(item.original_price_piasters,item.currency,ar)}</del>}{item.boosted&&<span className="connected-boost">مُروَّج ⚡</span>}</div>
     {!item.demo&&<WatchPriceButton item={{id:item.id,title:item.title,price_piasters:item.price_piasters,currency:item.currency,image_url:item.image_url}}/>}
     <p className="connected-description">{item.description|| (ar?'تفاصيل المنتج ومواصفاته متاحة من المتجر.':'Product details and specifications are available from the store.')}</p>
    </section>
    <section className="connected-section"><h2>{ar?'المواصفات':'Specifications'}</h2><dl className="connected-specs">{item.specs.map(spec=><div key={spec.label}><dt>{spec.label}</dt><dd>{spec.value}</dd></div>)}{!item.specs.length&&<p className="connected-muted">{ar?'سيضيف المتجر تفاصيل المنتج.':'The store will add product details.'}</p>}</dl></section>
    <section className="connected-warranty"><ShieldCheck size={24}/><div><h2>{ar?'ضمان فوموديل الذكي':'FomoDeal Smart Warranty'}</h2><p>{item.demo?item.warranty:(item.warranty|| (ar?'راجع تفاصيل الضمان المعروضة من المتجر قبل إتمام الطلب.':'Review the warranty details provided by the store before ordering.'))}</p></div></section>
    <Link className="connected-store-card" href={storeHref}><span className="connected-store-icon"><PackageCheck size={23}/></span><span className="connected-store-copy"><strong>{item.store_name} {item.store_verified&&<BadgeCheck size={16}/>}</strong><small>{item.store_rating!==null?<><Star size={13} fill="currentColor"/> {item.store_rating} · {item.store_review_count} {ar?'تقييماً':'reviews'}</>:ar?'متجر':'Store'} · <MapPin size={13}/> {item.location||item.city}</small><small>{item.store_completed_deliveries} {ar?'عملية تسليم مكتملة':'completed handovers'}</small></span><span className="connected-chevron" aria-hidden="true">‹</span></Link>
    <section className="connected-section"><h2>{ar?'تقييمات المشترين الموثقة':'Verified buyer reviews'}</h2>{item.demo?<p className="connected-muted">{ar?'لا توجد تقييمات حقيقية لهذا المثال التوضيحي.':'This sample has no real buyer reviews.'}</p>:item.reviews.length?item.reviews.map(review=><article className="connected-review" key={review.id}><div className="connected-review-stars" aria-label={`${review.rating} / 5`}>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)} <span>{ar?'شراء موثق':'Verified purchase'}</span></div><h3>{review.title}</h3><p>{review.body}</p></article>):<p className="connected-muted">{ar?'لا توجد تقييمات موثقة منشورة بعد.':'No verified buyer reviews have been published yet.'}</p>}</section>
   </div>
   <aside className="connected-item-aside"><div className="connected-price-card"><strong>{price(item.price_piasters,item.currency,ar)}</strong><p>{ar?'السعر المعروض من المتجر':'Price listed by the store'}</p><Link className="primary" href={checkoutHref}>{ar?'اطلب الآن واستلم بالكود ⚡':'Order now and receive with a code ⚡'}</Link><Link className="connected-store-text-link" href={storeHref}>{ar?'عرض المتجر':'View store'}</Link><span className="connected-safe-copy"><ShieldCheck size={15}/>{ar?'تسليم موثق بكود الاستلام':'Verified handover with a delivery code'}</span></div></aside>
  </div>
  <div className="connected-sticky-buy"><strong>{price(item.price_piasters,item.currency,ar)}</strong><Link className="primary" href={checkoutHref}>{ar?'اطلب الآن واستلم بالكود ⚡':'Order now with handover code ⚡'}</Link></div>
 </main>;
}
