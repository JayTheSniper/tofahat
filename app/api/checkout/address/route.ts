import { authenticatedSupabase } from '@/lib/supabase-request';
import { rows, transaction } from '@/lib/commerce-db';
import { parseShippingAddress, shippingQuote } from '@/lib/checkout-shipping';
import { configuredParcel, shippingReady } from '@/lib/providers/shipping';
export async function GET(request:Request) {
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 try{const [saved]=await rows<{address:unknown}>('select address from private.fomo_checkout_addresses where user_id=$1',[auth.user.id]);
  const orderId=new URL(request.url).searchParams.get('orderId');
  const [order]=orderId&&/^[0-9a-f-]{36}$/i.test(orderId)?await rows<{address:unknown;quoted_minor:string;currency:string}>(
   'select s.address,s.quoted_minor,s.currency from private.fomo_order_shipping s join public.orders o on o.id=s.order_id where s.order_id=$1 and o.buyer_id=$2',[orderId,auth.user.id]):[];
  return Response.json({address:order?.address||saved?.address||null,orderQuote:order?{amountMinor:Number(order.quoted_minor),currency:order.currency}:null,
   available:!!configuredParcel()&&(shippingReady('bosta')||shippingReady('oto')),email:auth.user.email||'',phone:auth.user.phone||'',
   name:String(auth.user.user_metadata?.full_name||auth.user.user_metadata?.name||'')},{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Address service unavailable.'},{status:503});}
}
export async function POST(request:Request) {
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const body=await request.json().catch(()=>null) as {orderId?:string;address?:unknown;remember?:boolean;expectedMinor?:number}|null;
 const address=parseShippingAddress(body?.address);
 if(!body?.orderId||!/^[0-9a-f-]{36}$/i.test(body.orderId)||!address)return Response.json({error:'Complete the delivery address.'},{status:400});
 try{
  const [order]=await rows<{listing_id:string;buyer_id:string;order_status:string;fomo_shield_state:string}>(
   'select listing_id,buyer_id,order_status,fomo_shield_state from public.orders where id=$1',[body.orderId]);
  if(!order||order.buyer_id!==auth.user.id||order.order_status!=='awaiting_payment'||order.fomo_shield_state!=='not_started')
   return Response.json({error:'Order cannot be updated.'},{status:409});
  const [listing]=await rows<{city:string;currency:string}>('select city,currency from public.listings where id=$1',[order.listing_id]);
  const quote=await shippingQuote(listing.city,listing.currency||'EGP',address);
  if(!quote)return Response.json({error:'No shipping quote is available for this address.'},{status:503});
  if(body.expectedMinor!==quote.amountMinor)return Response.json({error:'Shipping price changed. Request a new quote.'},{status:409});
  const ok=await transaction(async client=>{
   const locked=await client.query<{buyer_id:string;order_status:string;fomo_shield_state:string}>(
    'select buyer_id,order_status,fomo_shield_state from public.orders where id=$1 for update',[body.orderId]);
   const current=locked.rows[0];
   if(!current||current.buyer_id!==auth.user.id||current.order_status!=='awaiting_payment'||current.fomo_shield_state!=='not_started')return false;
   const previous=await client.query<{quoted_minor:string}>('select quoted_minor from private.fomo_order_shipping where order_id=$1',[body.orderId]);
   const before=Number(previous.rows[0]?.quoted_minor||0);
   await client.query('update public.orders set buyer_total_due_piasters=buyer_total_due_piasters-$2+$3 where id=$1',[body.orderId,before,quote.amountMinor]);
   await client.query(`insert into private.fomo_order_shipping(order_id,address,parcel,provider,quoted_minor,currency) values($1,$2,$3,$4,$5,$6)
    on conflict(order_id) do update set address=excluded.address,parcel=excluded.parcel,provider=excluded.provider,
    quoted_minor=excluded.quoted_minor,currency=excluded.currency,updated_at=now()`,
    [body.orderId,JSON.stringify(address),JSON.stringify(quote.parcel),quote.provider,quote.amountMinor,quote.currency]);
   if(body.remember===true)await client.query('insert into private.fomo_checkout_addresses(user_id,address) values($1,$2) on conflict(user_id) do update set address=excluded.address,updated_at=now()',
    [auth.user.id,JSON.stringify(address)]);
   return true;
  });
  return Response.json(ok?{quote}:{error:'Order cannot be updated.'},{status:ok?200:409});
 }catch{return Response.json({error:'Delivery address could not be saved.'},{status:503});}
}
