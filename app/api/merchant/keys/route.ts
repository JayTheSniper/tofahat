import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';
import { newMerchantKey } from '@/lib/merchant-api';

export async function GET(request:Request){
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const db=serviceSupabase();if(!db)return Response.json({error:'Merchant service is not configured.'},{status:503});
 const {data:merchant}=await db.from('merchant_accounts').select('id,store_name,platform,status').eq('owner_id',auth.user.id).maybeSingle();
 if(!merchant||typeof merchant.id!=='string')return Response.json({merchant:null,keys:[]});
 const {data:keys}=await db.from('merchant_api_keys').select('id,label,key_prefix,revoked_at,last_used_at,created_at').eq('merchant_id',merchant.id).order('created_at',{ascending:false}).limit(10);
 return Response.json({merchant,keys:keys||[]},{headers:{'Cache-Control':'no-store'}});
}
export async function POST(request:Request){
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const db=serviceSupabase();if(!db)return Response.json({error:'Merchant service is not configured.'},{status:503});
 let body:{storeName?:unknown;platform?:unknown};try{body=await request.json();}catch{return Response.json({error:'Invalid JSON.'},{status:400});}
 const storeName=typeof body.storeName==='string'?body.storeName.trim().slice(0,100):'';
 const platforms=['shopify','woocommerce','salla','zid','expandcart','custom'];
 const platform=typeof body.platform==='string'&&platforms.includes(body.platform)?body.platform:'custom';
 if(storeName.length<2)return Response.json({error:'Enter a store name.'},{status:400});
 const {data:existing}=await db.from('merchant_accounts').select('id').eq('owner_id',auth.user.id).maybeSingle();
 let merchantId=typeof existing?.id==='string'?existing.id:'';
 if(!merchantId){
  const {data:merchant,error}=await db.from('merchant_accounts').insert({owner_id:auth.user.id,store_name:storeName,platform,status:'active'}).select('id').single();
  if(error||!merchant||typeof merchant.id!=='string')return Response.json({error:'Could not create merchant account.'},{status:503});
  merchantId=merchant.id;
 }else{
  await db.from('merchant_accounts').update({store_name:storeName,platform}).eq('id',merchantId).eq('owner_id',auth.user.id);
 }
 const key=newMerchantKey();
 const {error}=await db.from('merchant_api_keys').insert({merchant_id:merchantId,label:'Store connector',key_prefix:key.prefix,key_hash:key.hash});
 if(error)return Response.json({error:'Could not create API key.'},{status:503});
 return Response.json({key:key.raw,prefix:key.prefix,message:'Copy this key now. It cannot be shown again.'},{status:201,headers:{'Cache-Control':'no-store'}});
}
