import { authenticatedSupabase } from '@/lib/supabase-request';
import { rows } from '@/lib/commerce-db';
import { checkoutPrice, currencies, type BillingKind, type Currency } from '@/lib/monetization';
import { createPayment, providerNames, providerReady, paymobMethods, type Customer, type Provider, type PaymentRecord } from '@/lib/providers/payments';

export async function POST(request: Request) {
 const auth = await authenticatedSupabase(request);
 if (!auth) return Response.json({ error: 'Sign in to continue.' }, { status: 401 });
 const body = await request.json().catch(() => null) as Record<string,unknown> | null;
 if (!body || !['boost','verified'].includes(String(body.kind)) || !currencies.includes(body.currency as Currency) ||
  !providerNames.includes(body.provider as Provider)) return Response.json({ error: 'Invalid checkout.' }, { status: 400 });
 const kind=body.kind as BillingKind,currency=body.currency as Currency,provider=body.provider as Provider;
 const requestedBudget=Number(body.boostBudgetMinor);
 if(kind==='boost'&&(currency!=='EGP'&&currency!=='SAR'||!Number.isSafeInteger(requestedBudget)||requestedBudget<(currency==='SAR'?1500:5000)||requestedBudget>(currency==='SAR'?10000:30000)||requestedBudget%(currency==='SAR'?500:1000)!==0))
  return Response.json({error:'Choose a daily Boost budget within the available range.'},{status:400});
 const amount=kind==='boost'?requestedBudget:checkoutPrice(kind,currency,process.env);
 if (process.env.FOMO_GATEWAY_LIVE!=='true'||!providerReady(provider)||!amount) return Response.json({ sandbox: true, message: 'Preview only. No payment or benefits were activated.' });
 if(provider==='paymob'&&!Object.keys(paymobMethods(currency)).length&&!(currency==='EGP'&&process.env.PAYMOB_INTEGRATION_IDS))
  return Response.json({error:'Paymob is not configured for this currency.'},{status:400});
 const method=provider==='paymob'&&typeof body.method==='string'&&body.method?body.method:undefined;
 if(method&&!paymobMethods(currency)[method])return Response.json({error:'Payment method unavailable.'},{status:400});
 const raw=body.customer as Record<string,unknown>|undefined;
 const customer:Customer={firstName:String(raw?.firstName||'').trim().slice(0,60),lastName:String(raw?.lastName||'').trim().slice(0,60),
  email:String(auth.user.email||raw?.email||'').trim().slice(0,254),phone:String(raw?.phone||'').trim().slice(0,30),
  city:String(raw?.city||'').trim().slice(0,80),country:String(raw?.country||'').trim().slice(0,2).toUpperCase()};
 if (provider!=='stripe'&&(!customer.firstName||!customer.lastName||!/^\S+@\S+\.\S+$/.test(customer.email)||!customer.city||
  !/^\+\d{1,4} \d{6,14}$/.test(customer.phone)||!['EG','SA','AE','US','GB'].includes(customer.country)))
  return Response.json({ error: 'Complete your billing details.' }, { status: 400 });
 const listingId=typeof body.listingId==='string'?body.listingId:null;
 if(kind==='boost'&&(!listingId||!/^[0-9a-f-]{36}$/i.test(listingId)))return Response.json({error:'Choose a listing.'},{status:400});
 try {
  if(kind==='verified') {
   const active=await rows('select user_id from private.fomo_verified_subscriptions where user_id=$1 and paid_until>now()',[auth.user.id]);
   if(active.length)return Response.json({error:'A subscription is already active.'},{status:409});
  }
  if(kind==='boost') {
   const owned=await rows<{id:string;currency:string}>('select l.id,l.currency from public.listings l where l.id=$1 and l.owner_id=$2 and l.status=\'active\' and l.is_sample=false and exists(select 1 from public.live_bidding_auctions a where a.listing_id=l.id and a.ends_at>now())',[listingId,auth.user.id]);
   if(!owned.length)return Response.json({error:'Listing unavailable.'},{status:404});
   if(owned[0].currency!==currency)return Response.json({error:'Budget currency must match the listing.'},{status:400});
  }
  const id=crypto.randomUUID();
  await rows('insert into private.fomo_billing_sessions(id,user_id,listing_id,kind,provider,currency,amount_minor) values($1,$2,$3,$4,$5,$6,$7)',
   [id,auth.user.id,kind==='boost'?listingId:null,kind,provider,currency,amount]);
  const record:PaymentRecord={id,kind,provider,currency,amount_minor:amount,external_id:null,subscription_id:null};
  const checkout=await createPayment(record,customer,process.env.FOMO_APP_URL||'https://fomodeal.com',method);
  await rows('update private.fomo_billing_sessions set external_id=$2 where id=$1',[id,checkout.externalId]);
  return Response.json({url:checkout.url,session:id});
 } catch { return Response.json({error:'Checkout is temporarily unavailable.'},{status:503}); }
}
