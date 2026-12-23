import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';

export const maxDuration=60;

export async function POST(request:Request){
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const endpoint=process.env.AI_REEL_API_URL,key=process.env.AI_REEL_API_KEY;
 if(!endpoint||!key)return Response.json({error:'AI reel generation is not configured.'},{status:503});
 let body:{listingId?:unknown;imageUrls?:unknown;locale?:unknown};
 try{body=await request.json();}catch{return Response.json({error:'Invalid JSON.'},{status:400});}
 if(typeof body.listingId!=='string'||!Array.isArray(body.imageUrls)||body.imageUrls.length<1||body.imageUrls.length>3||
  body.imageUrls.some(x=>typeof x!=='string'||!/^https:\/\//i.test(x)))
  return Response.json({error:'Provide a listing id and up to three HTTPS product image URLs.'},{status:400});
 const db=serviceSupabase();if(!db)return Response.json({error:'Reel service unavailable.'},{status:503});
 const {data:listing}=await db.from('listings').select('id,owner_id,title,video_url').eq('id',body.listingId).eq('owner_id',auth.user.id).maybeSingle();
 if(!listing)return Response.json({error:'Listing not found.'},{status:404});
 if(listing.video_url)return Response.json({videoUrl:listing.video_url,existing:true});
 let provider:URL;try{provider=new URL(endpoint);}catch{return Response.json({error:'AI reel endpoint is invalid.'},{status:503});}
 if(provider.protocol!=='https:')return Response.json({error:'AI reel endpoint must use HTTPS.'},{status:503});
 try{
  const response=await fetch(provider,{method:'POST',headers:{authorization:'Bearer '+key,'content-type':'application/json'},
   body:JSON.stringify({title:listing.title,image_urls:body.imageUrls,duration_seconds:4,aspect_ratio:'9:16',locale:body.locale==='ar'?'ar':'en'}),
   signal:AbortSignal.timeout(45000)});
  if(!response.ok)return Response.json({error:'AI video provider could not generate a reel.'},{status:502});
  const data=await response.json() as {video_url?:unknown;url?:unknown};
  const raw=typeof data.video_url==='string'?data.video_url:data.url;
  let videoUrl='';try{const u=new URL(String(raw));if(u.protocol!=='https:')throw new Error();videoUrl=u.href;}catch{return Response.json({error:'AI provider returned an invalid video URL.'},{status:502});}
  const {error}=await db.from('listings').update({video_url:videoUrl}).eq('id',body.listingId).eq('owner_id',auth.user.id);
  if(error)return Response.json({error:'Video generated, but listing update failed.'},{status:503});
  return Response.json({videoUrl},{status:201,headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'AI video provider timed out or was unavailable.'},{status:502});}
}
