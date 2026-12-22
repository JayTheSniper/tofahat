import { authenticatedSupabase } from '@/lib/supabase-request';

export async function POST(request:Request){
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 let input:unknown;try{input=await request.json();}catch{return Response.json({error:'Invalid JSON.'},{status:400});}
 if(!input||typeof input!=='object')return Response.json({error:'Invalid reply.'},{status:400});
 const value=input as Record<string,unknown>;
 if(typeof value.reviewId!=='string'||!/^[0-9a-f-]{36}$/i.test(value.reviewId)||typeof value.body!=='string'||value.body.trim().length<1||value.body.length>2000)
  return Response.json({error:'Invalid reply.'},{status:400});
 const {data,error}=await auth.db.rpc('reply_to_handover_review_v1',{p_review:value.reviewId,p_body:value.body.trim()});
 if(error)return Response.json({error:'Only the seller on a published, verified review can reply.'},{status:403});
 return Response.json({replyId:data},{status:201,headers:{'Cache-Control':'no-store'}});
}
