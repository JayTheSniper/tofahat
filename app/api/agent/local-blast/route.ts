/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';

type Item={title:string;price:number;currency:'EGP'|'SAR'};
type RequestBody={merchantId?:unknown;city?:unknown};
type InventoryRow={title:string;price_piasters:number;currency:'EGP'|'SAR';quantity:number};

function clean(value:unknown,max:number){return typeof value==='string'?value.replace(/[<>\u0000-\u001f]/g,' ').trim().slice(0,max):'';}
function fallback(store:string,city:string,items:Item[]){
 const picks=items.slice(0,4).map(item=>`${item.title} · ${new Intl.NumberFormat('en',{style:'currency',currency:item.currency,maximumFractionDigits:0}).format(item.price)}`);
 return `${store} in ${city}: today’s available local picks — ${picks.join(' | ')}. Message the store to check stock and arrange pickup.`;
}

export async function POST(request:Request){
 const auth=await authenticatedSupabase(request);
 if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const db=serviceSupabase();
 if(!db)return Response.json({error:'Merchant service is not configured.'},{status:503});
 let body:RequestBody;
 try{body=await request.json() as RequestBody;}catch{return Response.json({error:'Invalid JSON.'},{status:400});}
 const merchantId=clean(body.merchantId,80),city=clean(body.city,80);
 if(!merchantId||!city)return Response.json({error:'Store and city are required.'},{status:400});
 const {data:merchant}=await db.from('merchant_accounts').select('id,owner_id,store_name,status').eq('id',merchantId).eq('owner_id',auth.user.id).eq('status','active').maybeSingle();
 if(!merchant||typeof merchant.store_name!=='string')return Response.json({error:'Active merchant store not found.'},{status:403});
 const {data:inventory,error}=await db.from('pos_inventory').select('title,price_piasters,currency,quantity').eq('merchant_id',merchantId).gt('quantity',0).order('updated_at',{ascending:false}).limit(8);
 if(error||!inventory?.length)return Response.json({error:'Add in-stock POS items first.'},{status:400});
 const items=(inventory as InventoryRow[]).flatMap(item=>typeof item.title==='string'&&Number.isFinite(Number(item.price_piasters))&&Number(item.price_piasters)>0&&(item.currency==='EGP'||item.currency==='SAR')?
  [{title:item.title,price:Number(item.price_piasters)/100,currency:item.currency}]:[]);
 if(!items.length)return Response.json({error:'No valid in-stock items were found.'},{status:400});
 const store=clean(merchant.store_name,100),text=fallback(store,city,items),key=process.env.GEMINI_API_KEY?.trim();
 if(!key)return Response.json({copy:text,source:'local-template'},{headers:{'Cache-Control':'no-store'}});
 try{
  const model=process.env.GEMINI_TEXT_MODEL?.trim()||'gemini-2.5-flash-lite';
  const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,{
   method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(5000),
   body:JSON.stringify({contents:[{parts:[{text:`Write one concise, factual local store update for ${store} in ${city}. Use only these available products and prices: ${JSON.stringify(items)}. Do not invent stock, discounts, urgency, or delivery promises. Use the city naturally. No hashtags.`}]}],generationConfig:{temperature:0.25,maxOutputTokens:100}})
  });
  if(!response.ok)return Response.json({copy:text,source:'local-template'},{headers:{'Cache-Control':'no-store'}});
  const data=await response.json() as {candidates?:Array<{content?:{parts?:Array<{text?:string}>}}>};
  const copy=data.candidates?.[0]?.content?.parts?.map(part=>part.text||'').join('').trim();
  return Response.json({copy:copy?.slice(0,800)||text,source:copy?'gemini':'local-template'},{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({copy:text,source:'local-template'},{headers:{'Cache-Control':'no-store'}});}
}
