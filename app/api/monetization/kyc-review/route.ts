import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';
import { rows } from '@/lib/commerce-db';
async function admin(request:Request) {
 const auth=await authenticatedSupabase(request);if(!auth)return false;
 const result=await auth.db.rpc('current_user_is_admin');return !result.error&&result.data===true;
}
export async function GET(request:Request) {
 if(!await admin(request))return Response.json({error:'Forbidden.'},{status:403});
 try{
  const id=new URL(request.url).searchParams.get('document');
  if(!id)return Response.json({applications:await rows("select id,user_id,document_type,created_at from private.fomo_kyc_applications where status='pending' order by created_at limit 100")});
  if(!/^[0-9a-f-]{36}$/i.test(id))return Response.json({error:'Invalid application.'},{status:400});
  const [application]=await rows<{document_path:string}>('select document_path from private.fomo_kyc_applications where id=$1',[id]);
  const db=serviceSupabase(),bucket=process.env.FOMO_KYC_BUCKET;
  if(!application||!db||!bucket)return Response.json({error:'Document unavailable.'},{status:404});
  const {data,error}=await db.storage.from(bucket).download(application.document_path);
  if(error||!data)return Response.json({error:'Document unavailable.'},{status:404});
  return new Response(data,{headers:{'Content-Type':data.type||'application/octet-stream','Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Review service unavailable.'},{status:503});}
}
export async function POST(request:Request) {
 if(!await admin(request))return Response.json({error:'Forbidden.'},{status:403});
 const body=await request.json().catch(()=>null) as {id?:string;status?:string}|null;
 if(!body?.id||!/^[0-9a-f-]{36}$/i.test(body.id)||!['approved','rejected'].includes(body.status||''))
  return Response.json({error:'Invalid review.'},{status:400});
 try{const result=await rows('update private.fomo_kyc_applications set status=$2,reviewed_at=now() where id=$1 and status=\'pending\' returning id',[body.id,body.status]);
  return Response.json({ok:!!result.length},{status:result.length?200:409});
 }catch{return Response.json({error:'Review could not be saved.'},{status:503});}
}
