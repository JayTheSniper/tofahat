import { after } from 'next/server';
import { generateListingReel } from '@/lib/silent-reel';
import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';
import { launchItemDetails } from '@/lib/launchpad';
import { imageTypes, maxImageBytes } from '@/lib/appraisal';

export const maxDuration=60;

export async function POST(request:Request){
 const auth=await authenticatedSupabase(request);
 if(!auth)return Response.json({error:'Sign in to publish.'},{status:401});
 const db=serviceSupabase();
 if(!db)return Response.json({error:'Merchant service is unavailable.'},{status:503});
 let form:FormData;try{form=await request.formData();}catch{return Response.json({error:'Invalid product form.'},{status:400});}
 let input:Record<string,unknown>;
 try{input=JSON.parse(String(form.get('details')));if(!input||typeof input!=='object')throw Error();}
 catch{return Response.json({error:'Invalid product details.'},{status:400});}
 const item=launchItemDetails(input),image=form.get('image'),city=typeof input.city==='string'?input.city.trim():'';
 if(!item||city.length<2||city.length>80||!(image instanceof File)||!imageTypes.includes(image.type)||image.size<1||image.size>maxImageBytes)
  return Response.json({error:'Review the product details and image.'},{status:400});
 const {data:merchant}=await db.from('merchant_accounts').select('id,status').eq('owner_id',auth.user.id).maybeSingle();
 if(!merchant||merchant.status!=='active')return Response.json({error:'Complete store setup first.'},{status:409});
 const {data:prior}=await db.from('listings').select('id').eq('merchant_id',String(merchant.id)).eq('merchant_sku',item.sku).maybeSingle();
 let listingId=typeof prior?.id==='string'?prior.id:'';
 if(!listingId){
  const ext=image.type==='image/png'?'png':image.type==='image/webp'?'webp':'jpg';
  const path=auth.user.id+'/'+item.sku+'.'+ext;
  const upload=await db.storage.from('review-media').upload(path,image,{upsert:true,contentType:image.type,cacheControl:'3600'});
  if(upload.error)return Response.json({error:'Product image upload failed.'},{status:503});
  const url=db.storage.from('review-media').getPublicUrl(path).data.publicUrl;
  const id=crypto.randomUUID();
  const listingPayload={id,owner_id:auth.user.id,merchant_id:merchant.id,merchant_sku:item.sku,
   seo_slug:'deal-'+id.replaceAll('-','').slice(0,12),title:item.title,brand:'',model:item.title,market_category:item.category,
   condition:item.condition,quantity:1,price_piasters:item.price,currency:'EGP',city,
   description:item.notes,image_url:url,image_urls:[url],listing_tier:item.mode==='fixed'?'deal':'fomo_live',is_sample:false,seller_type:'merchant',status:'active'};
  let result=await db.from('listings').insert(listingPayload).select('id').single();
  if(result.error&&(result.error.code==='PGRST204'||result.error.code==='42703')){
   const legacyPayload={...listingPayload} as Omit<typeof listingPayload,'listing_tier'> & {listing_tier?:string};
   delete legacyPayload.listing_tier;
   result=await db.from('listings').insert(legacyPayload).select('id').single();
  }
  const {data:listing,error}=result;
  if(error||!listing){
   const retry=await db.from('listings').select('id').eq('merchant_id',String(merchant.id)).eq('merchant_sku',item.sku).maybeSingle();
   if(typeof retry.data?.id!=='string')return Response.json({error:'Product could not be published.'},{status:503});
   listingId=retry.data.id;
  }else listingId=String(listing.id);
 }
 let auctionStarted=false;
 if(item.mode!=='fixed'){
  const previous=await db.from('live_bidding_auctions').select('id').eq('listing_id',listingId).eq('status','live').maybeSingle();
  if(previous.data)auctionStarted=true;
  else{
   const started=await auth.db.rpc('create_live_bidding_v2',{p_listing:listingId,p_start:item.price,p_minutes:5,p_delay:0});
   auctionStarted=!started.error&&!!started.data;
  }
 }
 if(item.mode!=='fixed')after(async()=>{try{await generateListingReel(listingId,auth.user.id);}catch{console.error('Silent reel generation failed',{listingId});}});
 return Response.json({listingId,auctionStarted,videoQueued:item.mode!=='fixed'},{status:201,headers:{'Cache-Control':'no-store'}});
}
