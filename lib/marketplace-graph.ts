import { getSupabase } from '@/lib/supabase';
import { getSeedMarketListing, getSeedMarketStore, getSeedListingsForStore, type MarketCurrency, type MarketTier, type SeedMarketListing } from '@/lib/seed-market';
import { marketCategories, type MarketCategory } from '@/lib/market-categories';

export type ConnectedReview={id:string;rating:number;title:string;body:string;verified:boolean};
export type ConnectedItem={
 id:string;owner_id:string;store_slug:string;store_name:string;store_rating:number|null;store_review_count:number;
 store_completed_deliveries:number;store_verified:boolean;title:string;brand:string;model:string;city:string;district:string;
 location:string;image_url:string;image_urls:string[];market_category:MarketCategory;price_piasters:number;original_price_piasters:number|null;
 currency:MarketCurrency;condition:string;description:string;warranty:string;specs:Array<{label:string;value:string}>;reviews:ConnectedReview[];
 distance_km:number|null;tier:MarketTier;boosted:boolean;demo:boolean;video_url:string|null;seller_type:string;
};
export type ConnectedStore={slug:string;owner_id:string;name:string;city:string;district:string;location:string;distance_km:number|null;rating:number|null;review_count:number;completed_deliveries:number;verified:boolean;demo:boolean;reviews:ConnectedReview[]};
type Reputation={id:string;handle?:string;name?:string;city?:string;rating?:number|null;reviewers?:number;completed_deals?:number;community_verified?:boolean;reviews?:Array<{id:string;rating:number;title:string;body:string;is_verified_qr_purchase?:boolean}>};

function fromSeed(item:SeedMarketListing):ConnectedItem{return {...item,seller_type:'sample',specs:item.specs,reviews:item.reviews.map((review,index)=>({id:`${item.id}-review-${index}`,rating:review.rating,title:review.title,body:review.body,verified:review.verified}))};}
function fromRow(row:Record<string,unknown>,profile:Reputation|null):ConnectedItem|null{
 const id=String(row.id||''),ownerId=String(row.owner_id||''),category=String(row.market_category||'electronics');
 if(!id||!ownerId||!Number.isFinite(Number(row.price_piasters))||!marketCategories.includes(category as Exclude<MarketCategory,'appliances'>))return null;
 const images=Array.isArray(row.image_urls)?row.image_urls.filter((value):value is string=>typeof value==='string'&&!!value):[];
 const tier=String(row.listing_tier||''),boosted=tier==='fomo_boost'&&Date.parse(String(row.boost_expires_at||''))>Date.now();
 const original=Number(row.original_price_piasters);
 const currency=String(row.currency||'EGP').toUpperCase();
 return {id,owner_id:ownerId,store_slug:profile?.handle||ownerId,store_name:profile?.name||'متجر',store_rating:typeof profile?.rating==='number'?profile.rating:null,
  store_review_count:Number(profile?.reviewers||0),store_completed_deliveries:Number(profile?.completed_deals||0),store_verified:!!row.certified_at||!!profile?.community_verified,
  title:String(row.title||row.model||'منتج'),brand:String(row.brand||''),model:String(row.model||row.title||''),city:String(row.city||profile?.city||''),district:'',location:String(row.city||profile?.city||''),
  image_url:String(row.image_url||images[0]||''),image_urls:images,market_category:category as MarketCategory,price_piasters:Number(row.price_piasters),
  original_price_piasters:Number.isFinite(original)&&original>Number(row.price_piasters)?original:null,currency:(currency==='SAR'?'SAR':currency==='AED'?'AED':'EGP') as MarketCurrency,
  condition:String(row.condition||''),description:String(row.description||''),warranty:String(row.warranty||''),specs:[String(row.brand||'')&&{label:'العلامة التجارية',value:String(row.brand)},String(row.model||'')&&{label:'الموديل',value:String(row.model)},String(row.condition||'')&&{label:'الحالة',value:String(row.condition)},String(row.city||'')&&{label:'الموقع',value:String(row.city)}].filter((value):value is {label:string;value:string}=>!!value),
  reviews:(profile?.reviews||[]).filter(review=>review.is_verified_qr_purchase).slice(0,6).map(review=>({id:review.id,rating:review.rating,title:review.title,body:review.body,verified:true})),
  distance_km:null,tier:boosted?'store':tier==='fomo_live'?'instant':'instant',boosted,demo:false,video_url:typeof row.video_url==='string'?row.video_url:null,seller_type:String(row.seller_type||'c2c')};
}
async function reputationFor(db:NonNullable<ReturnType<typeof getSupabase>>,ownerId:string):Promise<Reputation|null>{
 const {data}=await db.rpc('market_reputation_v1',{p_id:ownerId});return (data||null) as Reputation|null;
}
export async function loadConnectedItem(id:string):Promise<ConnectedItem|null>{
 const seed=getSeedMarketListing(id);if(seed)return fromSeed(seed);
 if(!/^[0-9a-f-]{36}$/i.test(id))return null;
 const db=getSupabase();if(!db)return null;
 const columns='id,owner_id,title,brand,model,condition,description,image_url,image_urls,city,price_piasters,market_category,currency,listing_tier,boost_expires_at,certified_at,seller_type,video_url,warranty,original_price_piasters';
 let result=await db.from('listings').select(columns).eq('id',id).eq('status','active').eq('is_sample',false).maybeSingle();
 if(result.error)result=await db.from('listings').select('id,owner_id,title,brand,model,condition,description,image_url,image_urls,city,price_piasters,market_category,certified_at,seller_type').eq('id',id).eq('status','active').eq('is_sample',false).maybeSingle();
 if(!result.data)return null;
 const profile=await reputationFor(db,String(result.data.owner_id));return fromRow(result.data as unknown as Record<string,unknown>,profile);
}
export async function loadConnectedStore(slug:string):Promise<{store:ConnectedStore;items:ConnectedItem[]}|null>{
 const demo=getSeedMarketStore(slug);
 if(demo){return {store:{slug:demo.slug,owner_id:demo.owner_id,name:demo.name,city:demo.city,district:demo.district,location:demo.location,distance_km:demo.distance_km,rating:demo.rating,review_count:demo.review_count,completed_deliveries:demo.completed_deliveries,verified:true,demo:true,reviews:[]},items:getSeedListingsForStore(slug).map(fromSeed)};}
 const db=getSupabase();if(!db)return null;
 const isId=/^[0-9a-f-]{36}$/i.test(slug);
 const {data:repData}=await (isId?db.rpc('market_reputation_v1',{p_id:slug}):db.rpc('market_reputation_by_handle_v1',{p_handle:slug}));
 const profile=(repData||null) as Reputation|null;if(!profile?.id)return null;
 const rows=await db.from('listings').select('id,owner_id,title,brand,model,condition,description,image_url,image_urls,city,price_piasters,market_category,currency,listing_tier,boost_expires_at,certified_at,seller_type,video_url,warranty,original_price_piasters').eq('owner_id',profile.id).eq('status','active').eq('is_sample',false).order('created_at',{ascending:false}).limit(80);
 let records=(rows.data||[]) as unknown as Array<Record<string,unknown>>;
 if(rows.error){const fallback=await db.from('listings').select('id,owner_id,title,brand,model,condition,description,image_url,city,price_piasters,market_category,certified_at,seller_type').eq('owner_id',profile.id).eq('status','active').eq('is_sample',false).order('created_at',{ascending:false}).limit(80);records=(fallback.data||[]) as unknown as Array<Record<string,unknown>>;}
 const storeReviews=(profile.reviews||[]).filter(review=>review.is_verified_qr_purchase).slice(0,8).map(review=>({id:review.id,rating:review.rating,title:review.title,body:review.body,verified:true}));
 const store:ConnectedStore={slug:profile.handle||profile.id,owner_id:profile.id,name:profile.name||'متجر',city:profile.city||'',district:'',location:profile.city||'',distance_km:null,rating:typeof profile.rating==='number'?profile.rating:null,review_count:Number(profile.reviewers||0),completed_deliveries:Number(profile.completed_deals||0),verified:!!profile.community_verified,demo:false,reviews:storeReviews};
 const items=records.map(row=>fromRow(row,profile)).filter((item):item is ConnectedItem=>!!item);
 return {store,items};
}
