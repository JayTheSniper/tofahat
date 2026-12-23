import { serviceSupabase } from '@/lib/supabase-request';
import { marketCategories } from '@/lib/market-categories';
export async function POST(request:Request){
 const db=serviceSupabase();if(!db||!process.env.FOMO_VAPID_PUBLIC_KEY)return Response.json({error:'Push notifications are not configured.'},{status:503});
 const body=await request.json().catch(()=>null) as {subscription?:unknown;preferences?:unknown}|null;
 const subscription=body?.subscription as {endpoint?:unknown;keys?:{p256dh?:unknown;auth?:unknown}}|undefined;
 if(typeof subscription?.endpoint!=='string'||subscription.endpoint.length>2048||!subscription.endpoint.startsWith('https://')||
  typeof subscription.keys?.p256dh!=='string'||typeof subscription.keys?.auth!=='string')return Response.json({error:'Invalid subscription.'},{status:400});
 const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)return Response.json({error:'Invalid origin.'},{status:403});
 const pref=body?.preferences&&typeof body.preferences==='object'?body.preferences as Record<string,unknown>:{};
 const preferences={alerts:pref.alerts===true,categories:Array.isArray(pref.categories)?pref.categories.filter((value):value is string=>typeof value==='string'&&marketCategories.includes(value as typeof marketCategories[number])).slice(0,8):[],keywords:typeof pref.keywords==='string'?pref.keywords.slice(0,200):'',cities:Array.isArray(pref.cities)?pref.cities.filter((value):value is string=>typeof value==='string').slice(0,8):[],signals:Array.isArray(pref.signals)?pref.signals.filter((value):value is {term:string;category:string;at:number}=>!!value&&typeof value==='object'&&typeof (value as {term?:unknown}).term==='string'&&typeof (value as {category?:unknown}).category==='string'&&Number.isFinite((value as {at?:unknown}).at)).slice(0,30):[]};
 let userId:string|null=null;const bearer=(request.headers.get('authorization')||'').replace(/^Bearer\s+/i,'').trim();
 if(bearer){const {data}=await db.auth.getUser(bearer).catch(()=>({data:{user:null}}));userId=data.user?.id||null;}
 const {error}=await db.from('market_push_subscriptions').upsert({endpoint:subscription.endpoint,subscription,preferences,user_id:userId,active:true,updated_at:new Date().toISOString()},{onConflict:'endpoint'});
 if(error)return Response.json({error:'Could not save notification preferences.'},{status:503});
 return Response.json({saved:true});
}
export async function DELETE(request:Request){
 const db=serviceSupabase();if(!db)return Response.json({error:'Push service is unavailable.'},{status:503});
 const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)return Response.json({error:'Invalid origin.'},{status:403});
 const body=await request.json().catch(()=>null) as {endpoint?:unknown}|null;
 if(typeof body?.endpoint!=='string'||!body.endpoint.startsWith('https://'))return Response.json({error:'Invalid endpoint.'},{status:400});
 const {error}=await db.from('market_push_subscriptions').update({active:false,updated_at:new Date().toISOString()}).eq('endpoint',body.endpoint);
 return error?Response.json({error:'Could not remove subscription.'},{status:503}):Response.json({removed:true});
}
