import { authenticatedSupabase } from '@/lib/supabase-request';
import { parseShippingAddress, shippingQuote } from '@/lib/checkout-shipping';
export async function POST(request:Request) {
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const body=await request.json().catch(()=>null) as {listingId?:string;address?:unknown;code?:string;care?:boolean}|null;
 const address=parseShippingAddress(body?.address);
 if(!body?.listingId||!/^[0-9a-f-]{36}$/i.test(body.listingId)||!address)return Response.json({error:'Invalid checkout details.'},{status:400});
 const {data:listing}=await auth.db.from('listings').select('city,currency').eq('id',body.listingId).eq('status','active').maybeSingle();
 if(!listing)return Response.json({error:'Listing unavailable.'},{status:404});
 const base=await auth.db.rpc('quote_checkout_v4',{p_listing_id:body.listingId,p_code:String(body.code||''),p_care_kit:body.care===true});
 if(base.error||!base.data)return Response.json({error:'Checkout quote unavailable.'},{status:409});
 const quote=await shippingQuote(String(listing.city),String(listing.currency||'EGP').toUpperCase(),address);
 return Response.json({base:base.data,shipping:quote},{headers:{'Cache-Control':'no-store'}});
}
