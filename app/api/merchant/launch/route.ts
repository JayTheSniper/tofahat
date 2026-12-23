import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';
import { launchAgreementVersion, launchStoreDetails } from '@/lib/launchpad';

export async function POST(request:Request){
 const auth=await authenticatedSupabase(request);
 if(!auth)return Response.json({error:'Sign in to launch a store.'},{status:401});
 const db=serviceSupabase();
 if(!db)return Response.json({error:'Merchant service is unavailable.'},{status:503});
 let input:Record<string,unknown>;
 try{input=await request.json() as Record<string,unknown>;}catch{return Response.json({error:'Invalid store details.'},{status:400});}
 if(!input||typeof input!=='object')return Response.json({error:'Invalid store details.'},{status:400});
 const store=launchStoreDetails(input);
 if(!store)return Response.json({error:'Enter a store name, city, phone and accept the agreement.'},{status:400});
 const avatar=typeof input.avatarUrl==='string'&&input.avatarUrl.startsWith('https://')?input.avatarUrl:null;
 const {data:existing,error:lookupError}=await db.from('merchant_accounts').select('id,status').eq('owner_id',auth.user.id).maybeSingle();
 if(lookupError)return Response.json({error:'Store setup is unavailable.'},{status:503});
 if(existing&&existing.status!=='active')return Response.json({error:'This store is not active.'},{status:409});
 let promo='';
 if(store.promo){
  const {data:code}=await db.from('promo_codes').select('code,status,sponsor_budget_minor,starts_at,ends_at').eq('code',store.promo).maybeSingle();
  const now=Date.now();
  if(code?.status==='active'&&Number(code.sponsor_budget_minor)>0&&(!code.starts_at||Date.parse(String(code.starts_at))<=now)&&(!code.ends_at||Date.parse(String(code.ends_at))>now))promo=store.promo;
 }
 const details={store_name:store.name,contact_phone:store.phone,launch_promo_code:promo||null,
  launch_agreement_version:launchAgreementVersion,launch_agreed_at:new Date().toISOString()};
 const result=existing?
  await db.from('merchant_accounts').update(details).eq('id',String(existing.id)).select('id').single():
  await db.from('merchant_accounts').insert({...details,owner_id:auth.user.id,platform:'custom',status:'active'}).select('id').single();
 if(result.error||!result.data)return Response.json({error:'Store setup needs the launchpad database migration.'},{status:503});
 const profile=await db.from('profiles').upsert({id:auth.user.id,display_name:store.name,city:store.city,...(avatar?{avatar_url:avatar}:{})}).select('handle').single();
 if(profile.error)return Response.json({error:'Store saved, but the public profile could not be updated. Please retry.'},{status:503});
 const consent=await db.from('user_consents').upsert({user_id:auth.user.id,terms_version:launchAgreementVersion,
  privacy_version:'fomodeal-terms-privacy-refunds-v1',refund_version:'fomodeal-terms-privacy-refunds-v1'},
  {onConflict:'user_id,terms_version,privacy_version,refund_version',ignoreDuplicates:true});
 if(consent.error)return Response.json({error:'The merchant agreement could not be recorded. Please retry.'},{status:503});
 return Response.json({merchantId:result.data.id,profilePath:'/profile/'+auth.user.id,promoApplied:promo||null},{status:201,headers:{'Cache-Control':'no-store'}});
}
