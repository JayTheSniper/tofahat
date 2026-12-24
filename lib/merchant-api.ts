import { createHash, randomBytes } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import https from 'node:https';
import { serviceSupabase } from '@/lib/supabase-request';

export const sha256=(value:string)=>createHash('sha256').update(value).digest('hex');
export function newMerchantKey(){const raw='fd_live_'+randomBytes(32).toString('base64url');return {raw,prefix:raw.slice(0,16),hash:sha256(raw)};}
type MerchantAccount={id:string;owner_id:string;store_name:string;platform:string;status:string};
export async function merchantForRequest(request:Request):Promise<{db:NonNullable<ReturnType<typeof serviceSupabase>>;merchant:MerchantAccount}|null>{
 const token=request.headers.get('authorization')?.match(/^Bearer (fd_live_[A-Za-z0-9_-]{40,})$/)?.[1];
 const db=serviceSupabase();if(!token||!db)return null;
 const {data:key}=await db.from('merchant_api_keys').select('id,merchant_id').eq('key_hash',sha256(token)).is('revoked_at',null).maybeSingle();
 if(!key||typeof key.id!=='string'||typeof key.merchant_id!=='string')return null;
 const {data:merchant}=await db.from('merchant_accounts').select('id,owner_id,store_name,platform,status').eq('id',key.merchant_id).maybeSingle();
 if(!merchant||typeof merchant.id!=='string'||typeof merchant.owner_id!=='string'||typeof merchant.store_name!=='string'||
  typeof merchant.platform!=='string'||merchant.status!=='active')return null;
 await db.from('merchant_api_keys').update({last_used_at:new Date().toISOString()}).eq('id',key.id);
 return {db,merchant:{id:merchant.id,owner_id:merchant.owner_id,store_name:merchant.store_name,platform:merchant.platform,status:merchant.status}};
}
function isPrivateIp(ip:string){
 if(isIP(ip)===4){const p=ip.split('.').map(Number);return p[0]===0||p[0]===10||p[0]===127||p[0]>=224||
  (p[0]===169&&p[1]===254)||(p[0]===172&&p[1]>=16&&p[1]<=31)||(p[0]===192&&p[1]===168)||
  (p[0]===100&&p[1]>=64&&p[1]<=127)||(p[0]===198&&(p[1]===18||p[1]===19));}
 if(isIP(ip)===6){const x=ip.toLowerCase();return x==='::1'||x==='::'||x.startsWith('fc')||x.startsWith('fd')||x.startsWith('fe8')||x.startsWith('fe9')||x.startsWith('fea')||x.startsWith('feb')||x.startsWith('::ffff:127.')||x.startsWith('2001:db8:');}
 return true;
}
export async function fetchPublicFeed(raw:string):Promise<string>{
 const u=new URL(raw);
 if(u.protocol!=='https:'||u.username||u.password||u.port&&u.port!=='443'||u.hostname==='localhost'||u.hostname.endsWith('.local'))throw new Error('Use a public HTTPS feed URL.');
 const host=u.hostname.replace(/^\[|\]$/g,'');
 const answers=await lookup(host,{all:true,verbatim:true});
 if(!answers.length||answers.some(a=>isPrivateIp(a.address)))throw new Error('Feed host is not a public address.');
 const answer=answers[0];
 return await new Promise((resolve,reject)=>{
  const req=https.get(u,{servername:host,lookup:(_hostname,_options,cb)=>cb(null,answer.address,answer.family),headers:{accept:'application/json,text/csv;q=0.9','user-agent':'FomoDeal-MerchantFeed/1.0'},timeout:8000},res=>{
   if(res.statusCode!==200){res.resume();reject(new Error('Feed returned HTTP '+res.statusCode));return;}
   const type=String(res.headers['content-type']||'');
   if(!/json|csv|text\/plain/i.test(type)){res.resume();reject(new Error('Feed must be JSON or CSV.'));return;}
   let body='',size=0;res.setEncoding('utf8');
   res.on('data',chunk=>{size+=Buffer.byteLength(chunk);if(size>3*1024*1024){req.destroy(new Error('Feed exceeds 3 MB.'));return;}body+=chunk;});
   res.on('end',()=>resolve(body));res.on('error',reject);
  });
  req.on('timeout',()=>req.destroy(new Error('Feed timed out.')));req.on('error',reject);
 });
}
export function feedRows(body:string,contentType:string):Record<string,unknown>[]{
 if(/json/i.test(contentType)||body.trim().startsWith('{')||body.trim().startsWith('[')){
  const parsed=JSON.parse(body),rows=Array.isArray(parsed)?parsed:parsed.products||parsed.items;
  if(!Array.isArray(rows))throw new Error('JSON feed must contain an items or products array.');
  return rows.filter((x):x is Record<string,unknown>=>!!x&&typeof x==='object').slice(0,100);
 }
 const lines=body.split(/\r?\n/).filter(Boolean);if(lines.length<2)return [];
 const split=(line:string)=>line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(v=>v.trim().replace(/^"|"$/g,'').replace(/""/g,'"'));
 const heads=split(lines[0]).map(x=>x.toLowerCase());
 return lines.slice(1,101).map(line=>Object.fromEntries(split(line).map((v,i)=>[heads[i],v])));
}
export function normalizeMerchantItem(row:Record<string,unknown>){
 const pick=(...keys:string[])=>keys.map(k=>row[k]).find(v=>v!==undefined&&v!==null);
 const title=String(pick('title','name','product_title')||'').trim().slice(0,120);
 const category=String(pick('category','market_category')||'electronics');
 const condition=String(pick('condition')||'good');
 const city=String(pick('city')||'Cairo').trim().slice(0,80);
 const images=pick('images','image_urls','image_url','image');
 const imageList=Array.isArray(images)?images.map(String):[String(images||'')];
 const retail=Number(pick('retail_price','price'));
 const start=Number(pick('starting_bid','start_price','auction_price'));
 const floor=pick('floor_price','reserve_price');
 const minutes=Number(pick('duration_minutes','duration')||5);
 const sku=String(pick('sku','id','handle')||'').trim().slice(0,100);
 const allowed=['phones','accessories','computers','audio','gaming','electronics'];
 if(floor!==undefined&&(!Number.isFinite(Number(floor))||Number(floor)<start||Number(floor)>retail))throw new Error('Floor price must be between the starting bid and retail price.');
 if(!title||!allowed.includes(category)||!['new','open_box','like_new','good','fair','parts'].includes(condition)||
  !Number.isFinite(retail)||retail<1||retail>10000000||!Number.isFinite(start)||start<1||start>retail||
  ![5,15].includes(minutes)||imageList.length<1||imageList.length>8||
  imageList.some(x=>{try{return new URL(x).protocol!=='https:';}catch{return true;}}))
  throw new Error('Invalid item: include title, supported category/condition, EGP prices, 5 or 15 minute duration, and HTTPS image URLs.');
 return {title,category,condition,city,images:imageList,retail,start,floor:floor===undefined?null:Number(floor),minutes,sku};
}
export async function publishMerchantItem(merchant:{id:string;owner_id:string;store_name:string},row:Record<string,unknown>){
 const item=normalizeMerchantItem(row),id=crypto.randomUUID(),slug='deal-'+id.replaceAll('-','').slice(0,12);
 const db=serviceSupabase();if(!db)throw new Error('Merchant service is not configured.');
 const {data:listing,error}=await db.from('listings').insert({
  id,owner_id:merchant.owner_id,merchant_id:merchant.id,title:item.title,brand:'',market_category:item.category,quantity:1,
  model:item.title,condition:item.condition,price_piasters:Math.round(item.retail*100),city:item.city,
  description:'Merchant clearance listing · SKU '+item.sku,image_url:item.images[0],image_urls:item.images,
  is_sample:false,seller_type:'merchant',status:'active',seo_slug:slug
 }).select('id').single();
 if(error||!listing||typeof listing.id!=='string')throw new Error('Could not create listing.');
 const listingId=listing.id;
 const end=new Date(Date.now()+item.minutes*60000).toISOString();
 const {data:auction,error:auctionError}=await db.from('live_bidding_auctions').insert({
  listing_id:listingId,seller_id:merchant.owner_id,starts_at:new Date().toISOString(),ends_at:end,
  start_piasters:Math.round(item.start*100),reserve_price_piasters:item.floor===null?null:Math.round(item.floor*100),
  increment_piasters:10000,rush_mode:item.minutes+'m',status:'live'
 }).select('id').single();
 if(auctionError||!auction||typeof auction.id!=='string'){await db.from('listings').delete().eq('id',listingId);throw new Error('Could not start auction.');}
 return {listingId,auctionId:auction.id,slug,endAt:end};
}
