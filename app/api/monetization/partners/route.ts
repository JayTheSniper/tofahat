import { authenticatedSupabase } from '@/lib/supabase-request';
import { partnerRevenue, requestCashout } from '@/lib/commerce-revenue';
import { currencies, type Currency } from '@/lib/monetization';
export async function GET(request:Request) {
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in to continue.'},{status:401});
 try{return Response.json(await partnerRevenue(auth.user.id),{headers:{'Cache-Control':'no-store'}});}
 catch{return Response.json({error:'Partner revenue is unavailable.'},{status:503});}
}
export async function POST(request:Request) {
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in to continue.'},{status:401});
 const body=await request.json().catch(()=>null) as {currency?:Currency;amount?:number}|null;
 if(!body?.currency||!currencies.includes(body.currency)||!Number.isSafeInteger(body.amount)||Number(body.amount)<1)
  return Response.json({error:'Invalid amount.'},{status:400});
 try {const ok=await requestCashout(auth.user.id,body.currency,Number(body.amount));return Response.json({ok},{status:ok?201:409});}
 catch{return Response.json({error:'Cash-out requests are unavailable.'},{status:503});}
}
