import { authenticatedSupabase } from '@/lib/supabase-request';
import { rateLimit } from '@/lib/rate-limit';

export async function POST(request:Request){
 const auth=await authenticatedSupabase(request);
 if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const gate=await rateLimit('request:'+auth.user.id,8,60*60*1000);
 if(!gate.allowed)return Response.json({error:'You have reached the request limit. Try again later.'},{status:429,headers:{'Retry-After':String(Math.ceil(gate.retryAfter/1000))}});
 let input:{title?:unknown;city?:unknown;budget?:unknown;currency?:unknown};
 try{input=await request.json();}catch{return Response.json({error:'Invalid JSON.'},{status:400});}
 if(typeof input.title!=='string'||input.title.trim().length<3||input.title.trim().length>160||typeof input.city!=='string'||input.city.trim().length<2||input.city.trim().length>100||typeof input.budget!=='number'||!Number.isFinite(input.budget)||input.budget<1||input.budget>1_000_000_000||(input.currency!=='EGP'&&input.currency!=='SAR'))
  return Response.json({error:'Invalid request.'},{status:400});
 const {data,error}=await auth.db.rpc('create_buyer_request_v1',{p_title:input.title.trim(),p_category:'phones',p_city:input.city.trim(),p_max_price_piasters:Math.round(input.budget*100),p_currency:input.currency});
 if(error)return Response.json({error:'Could not publish the request.'},{status:409});
 return Response.json({created:true,id:typeof data==='string'?data:undefined});
}
