'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect,useMemo,useState } from 'react';
import { BadgeCheck,MapPin,PackageCheck,Star } from 'lucide-react';
import { loadConnectedStore,type ConnectedStore,type ConnectedItem } from '@/lib/marketplace-graph';
import { useLocale } from './site';
import { ShareButton } from './share-button';
import { SaleTagIcon } from './sale-tag-icon';
import { WatchPriceButton } from './price-watchlist';
type Tier='store'|'instant'|'sale';
function format(value:number,currency:string,ar:boolean){return new Intl.NumberFormat(ar?'ar-EG':'en-US',{style:'currency',currency,maximumFractionDigits:0}).format(value/100);}
const tabs:[Tier,string,string][]=[['store','المتجر','Store'],['instant','الماركت الفوري','Instant market'],['sale','SALE','SALE']];
function ProductCard({item,ar}:{item:ConnectedItem;ar:boolean}){
 const itemHref='/item/'+encodeURIComponent(item.id),checkoutHref='/checkout?item='+encodeURIComponent(item.id);
 return <article className="connected-store-product">
  <Link className="connected-store-product-image" href={itemHref} aria-label={ar?'عرض '+item.title:'View '+item.title}>
   {item.image_url?<Image src={item.image_url} alt={item.title} fill sizes="(max-width: 650px) 48vw, 280px" unoptimized/>:<PackageCheck size={52}/>}
   {(item.tier==='sale'||(item.original_price_piasters!==null&&item.original_price_piasters>item.price_piasters))&&<SaleTagIcon className="connected-sale-tag" size={56}/>}{item.boosted&&<span className="connected-boost">مُروَّج ⚡</span>}
  </Link>
  <div><h3><Link href={itemHref}><bdi dir="auto">{item.title}</bdi></Link></h3><strong>{format(item.price_piasters,item.currency,ar)}</strong><p>{item.location||item.city}{item.demo&&<span className="connected-sample-tag"> · {ar?'بيانات توضيحية':'Sample data'}</span>}</p>
   {!item.demo&&<WatchPriceButton item={{id:item.id,title:item.title,price_piasters:item.price_piasters,currency:item.currency,image_url:item.image_url}}/>}
   <div className="connected-store-product-actions"><Link className="secondary" href={itemHref}>{ar?'تفاصيل المنتج':'Details'}</Link><Link className="primary" href={checkoutHref}>{ar?'اطلب الآن':'Order now'}</Link></div>
  </div>
 </article>;
}
function StoreDetails({store,items,ar}:{store:ConnectedStore;items:ConnectedItem[];ar:boolean}){
 const [tier,setTier]=useState<Tier>('store');
 const visible=useMemo(()=>items.filter(item=>tier==='store'?item.tier==='store':tier==='instant'?item.tier==='instant':item.tier==='sale'||(item.original_price_piasters!==null&&item.original_price_piasters>item.price_piasters)),[items,tier]);
 return <main className="connected-page connected-store-page">
  <Link className="connected-breadcrumb" href="/market">{ar?'السوق':'Market'} <span>/</span> {ar?'المتاجر':'Stores'}</Link>
  <header className="connected-store-header"><div className="connected-store-avatar"><PackageCheck size={31}/></div><div className="connected-store-heading"><p className="connected-eyebrow">{ar?'ملف المتجر':'Store profile'}</p><h1>{store.name} {store.verified&&<BadgeCheck size={23} aria-label={ar?'متجر موثق':'Verified store'}/>}</h1><p><MapPin size={15}/>{store.location||store.city|| (ar?'الموقع غير محدد':'Location not set')} · {store.distance_km!==null?(ar?'على بُعد ':'About ')+new Intl.NumberFormat(ar?'ar-EG':'en-US',{maximumFractionDigits:1}).format(store.distance_km)+(ar?' كم':' km')+(store.demo?(ar?' · بيانات توضيحية':' · sample data'):''):(ar?'تُحدَّد المسافة حسب موقع التوصيل':'Distance depends on delivery location')}</p>
   <div className="connected-store-stats"><span><Star size={15} fill="currentColor"/> {store.rating??'—'} <small>{ar?'تقييم المشترين':'buyer rating'}</small></span><span><strong>{store.completed_deliveries}</strong> <small>{ar?'تسليم مكتمل بكود':'verified handovers'}</small></span><span><strong>{store.review_count}</strong> <small>{ar?'تقييماً موثقاً':'verified reviews'}</small></span></div>
  </div>{store.demo&&<span className="connected-demo-pill">{ar?'ملف توضيحي':'Sample profile'}</span>}<ShareButton path={'/store/'+encodeURIComponent(store.slug)} title={store.name} shareText={ar?'شارك صفحة المتجر':'Share store profile'}/></header>
  {store.demo&&<p className="connected-demo-note">{ar?'بيانات المتجر والتقييمات وأعداد التسليم هنا توضيحية وليست بيانات نشاط فعلي.':'Store details, ratings, and handover counts are illustrative and do not represent live activity.'}</p>}
  <nav className="connected-tier-tabs" aria-label={ar?'فئات منتجات المتجر':'Store product tiers'}>{tabs.map(([id,arabic,english])=><button type="button" key={id} className={tier===id?'is-active '+(id==='sale'?'is-sale':''):id==='sale'?'is-sale':''} aria-pressed={tier===id} onClick={()=>setTier(id)}>{ar?arabic:english}</button>)}</nav>
  {visible.length?<div className="connected-store-grid">{visible.map(item=><ProductCard key={item.id} item={item} ar={ar}/>)}</div>:<section className="connected-empty"><h2>{ar?'لا توجد منتجات في هذه الفئة حالياً':'No products in this category yet'}</h2><p>{ar?'اختر فئة أخرى أو عد إلى السوق لاستكشاف المتاجر.':'Choose another category or return to the market to explore stores.'}</p><Link className="secondary" href="/market">{ar?'استكشف السوق':'Explore the market'}</Link></section>}
  <section className="connected-section"><h2>{ar?'تقييمات المشترين الموثقة':'Verified buyer reviews'}</h2>{store.reviews.length?store.reviews.map(review=><article className="connected-review" key={review.id}><div className="connected-review-stars">{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)} <span>{ar?'شراء موثق':'Verified purchase'}</span></div><h3>{review.title}</h3><p>{review.body}</p></article>):<p className="connected-muted">{store.demo?(ar?'لا تتضمن بيانات العرض تقييمات حقيقية.':'Sample data does not include real reviews.'):(ar?'لا توجد تقييمات موثقة منشورة بعد.':'No verified buyer reviews have been published yet.')}</p>}</section>
 </main>;
}
export function ConnectedStorePage({slug}:{slug:string}){
 const ar=useLocale()==='ar';const [data,setData]=useState<{store:ConnectedStore;items:ConnectedItem[]}|null>(null),[loaded,setLoaded]=useState(false);
 useEffect(()=>{let active=true;void loadConnectedStore(slug).then(result=>{if(active){setData(result);setLoaded(true);}}).catch(()=>{if(active)setLoaded(true);});return()=>{active=false;};},[slug]);
 if(!loaded)return <main className="connected-page"><p role="status">{ar?'جار تحميل المتجر…':'Loading store…'}</p></main>;
 if(!data)return <main className="connected-page"><Link href="/market">{ar?'العودة إلى السوق':'Back to market'}</Link><section className="connected-empty"><h1>{ar?'المتجر غير متاح':'Store unavailable'}</h1><p>{ar?'تحقق من الرابط أو استكشف متاجر السوق.':'Check the link or explore stores in the market.'}</p><Link className="primary" href="/market">{ar?'استكشف السوق':'Explore the market'}</Link></section></main>;
 return <StoreDetails store={data.store} items={data.items} ar={ar}/>;
}
