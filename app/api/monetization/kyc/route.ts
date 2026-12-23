import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';
import { rows } from '@/lib/commerce-db';
export async function GET(request:Request) {
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in to continue.'},{status:401});
 try {
  const [application]=await rows('select id,status,created_at from private.fomo_kyc_applications where user_id=$1 order by created_at desc limit 1',[auth.user.id]);
  return Response.json({application:application||null,uploadAvailable:!!process.env.FOMO_KYC_BUCKET},{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Verification unavailable.'},{status:503});}
}
export async function POST(request:Request) {
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in to continue.'},{status:401});
 const db=serviceSupabase(),bucket=process.env.FOMO_KYC_BUCKET;
 if(!db||!bucket)return Response.json({error:'Document upload is not configured.'},{status:503});
 const form=await request.formData().catch(()=>null),file=form?.get('document'),type=String(form?.get('type')||'');
 if(!(file instanceof File)||!['image/jpeg','image/png'].includes(file.type)||file.size<1||file.size>5*1024*1024||!['identity','business'].includes(type))
  return Response.json({error:'Choose an ID or business license image up to 5 MB.'},{status:400});
 const id=crypto.randomUUID(),path=auth.user.id+'/'+id+(file.type==='image/png'?'.png':'.jpg');
 try{
  const upload=await db.storage.from(bucket).upload(path,file,{contentType:file.type,upsert:false});
  if(upload.error)return Response.json({error:'Document upload failed.'},{status:503});
  try{await rows('insert into private.fomo_kyc_applications(id,user_id,document_path,document_type) values($1,$2,$3,$4)',[id,auth.user.id,path,type]);}
  catch{await db.storage.from(bucket).remove([path]);throw new Error('Document record unavailable');}
  return Response.json({id,status:'pending'},{status:201});
 }catch{return Response.json({error:'Verification application could not be saved.'},{status:503});}
}
