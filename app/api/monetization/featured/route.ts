import { rows } from '@/lib/commerce-db';
export async function GET(request:Request) {
 const city=(new URL(request.url).searchParams.get('city')||'').trim().slice(0,80);
 try {
  const featured=await rows<{id:string;title:string;city:string;image_url:string;video_url:string|null;price_piasters:number;boost_expires_at:string;boost_budget_minor:number;boost_budget_currency:string}>(
   "select id,title,city,image_url,video_url,price_piasters,boost_expires_at,boost_budget_minor,boost_budget_currency from public.listings where status='active' and not is_sample and listing_tier='fomo_boost' and boost_expires_at>now() order by boost_budget_minor desc,boost_expires_at desc limit 100");
  const verified=await rows<{user_id:string}>(
   "select distinct s.user_id from private.fomo_verified_subscriptions s join private.fomo_kyc_applications k on k.user_id=s.user_id where s.paid_until>now() and k.status='approved' limit 2000");
  const local=city?featured.filter(x=>x.city.trim().toLowerCase()===city.toLowerCase()):[];
  return Response.json({featured,local,verified:verified.map(v=>v.user_id)},{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({featured:[],local:[],verified:[]},{headers:{'Cache-Control':'no-store'}});}
}
