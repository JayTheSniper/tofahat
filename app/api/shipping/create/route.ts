import { authenticatedSupabase } from '@/lib/supabase-request';
import { rows, transaction } from '@/lib/commerce-db';
import { shippingAdapter, shippingReady, type ShippingProvider, type ShippingAddress, type Parcel } from '@/lib/providers/shipping';
export async function POST(request:Request) {
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const body=await request.json().catch(()=>null) as {orderId?:string}|null;
 if(!body?.orderId||!/^[0-9a-f-]{36}$/i.test(body.orderId))return Response.json({error:'Invalid order.'},{status:400});
 try{
  const [order]=await rows<{seller_id:string;fomo_shield_state:string;device_price_piasters:string;title:string}>(
   'select o.seller_id,o.fomo_shield_state,o.device_price_piasters,l.title from public.orders o join public.listings l on l.id=o.listing_id where o.id=$1',[body.orderId]);
  if(!order||order.seller_id!==auth.user.id||order.fomo_shield_state!=='shipment_verified')return Response.json({error:'Shipment is not eligible.'},{status:409});
  type Shipment={address:ShippingAddress;parcel:Parcel;provider:ShippingProvider;currency:string;shipment_status:string;carrier_reference:string|null};
  const [s]=await rows<Shipment>('select * from private.fomo_order_shipping where order_id=$1',[body.orderId]);
  if(!s||!shippingReady(s.provider))return Response.json({error:'Shipping is not configured.'},{status:503});
  if(s.shipment_status==='created')return Response.json({reference:s.carrier_reference});
  const claimed=await transaction(async client=>{
   const result=await client.query("update private.fomo_order_shipping set shipment_status='processing',updated_at=now() where order_id=$1 and shipment_status='quoted' returning order_id",[body.orderId]);
   return !!result.rows.length;
  });
  if(!claimed)return Response.json({error:'Shipment is being processed or needs review.'},{status:409});
  try{
   const result=await shippingAdapter(s.provider).create({id:body.orderId,title:order.title,amountMinor:Number(order.device_price_piasters),
    currency:s.currency,address:s.address,parcel:s.parcel});
   await rows("update private.fomo_order_shipping set shipment_status='created',carrier_reference=$2,tracking_number=$3,updated_at=now() where order_id=$1",
    [body.orderId,result.reference,result.tracking]);
   return Response.json(result,{status:201});
  }catch{
   await rows("update private.fomo_order_shipping set shipment_status='review',updated_at=now() where order_id=$1",[body.orderId]);
   return Response.json({error:'Carrier response needs review before retrying.'},{status:502});
  }
 }catch{return Response.json({error:'Shipment service unavailable.'},{status:503});}
}
export async function GET(request:Request) {
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({available:false},{status:401});
 const id=new URL(request.url).searchParams.get('orderId')||'';
 if(!/^[0-9a-f-]{36}$/i.test(id))return Response.json({available:false},{status:400});
 try{
  const [s]=await rows<{provider:ShippingProvider;shipment_status:string}>(
   'select s.provider,s.shipment_status from private.fomo_order_shipping s join public.orders o on o.id=s.order_id where s.order_id=$1 and o.seller_id=$2',[id,auth.user.id]);
  return Response.json({available:!!s&&shippingReady(s.provider)&&s.shipment_status==='quoted'},{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({available:false});}
}
