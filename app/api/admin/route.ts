import { createClient } from '@supabase/supabase-js';
async function authorize(request:Request) {
  const token=request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!token || !url || !key) return null;
  const db=createClient(url,key,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error}=await db.auth.getUser(token);
  if(error||!user) return null;
  const role=await db.rpc('current_user_is_admin');
  return !role.error && role.data===true ? db : null;
}
export async function GET(request:Request) {
  const db=await authorize(request);
  if(!db)return Response.json({error:'Forbidden'},{status:403});
  const {data,error}=await db.from('listings').select('id,title,status,is_sample,certified_at').eq('status','active').order('created_at',{ascending:false}).limit(50);
  if(error)return Response.json({error:'Unable to load listings'},{status:500});
  return Response.json({listings:data},{headers:{'Cache-Control':'no-store'}});
}
export async function POST(request:Request) {
  const db=await authorize(request);
  if(!db)return Response.json({error:'Forbidden'},{status:403});
  const body:unknown=await request.json().catch(()=>null);
  if(body && typeof body==='object' && 'action' in body && body.action==='certify' &&
     'id' in body && typeof body.id==='string' && /^[0-9a-f-]{36}$/i.test(body.id) &&
     'checks' in body && body.checks && typeof body.checks==='object') {
    const result=await db.rpc('certify_listing_v1',{p_listing:body.id,p_checks:body.checks});
    return Response.json({ok:!result.error},{status:result.error?400:200});
  }
  if(!body||typeof body!=='object'||!('id' in body)||typeof body.id!=='string'||
     !/^[0-9a-f-]{36}$/i.test(body.id)||!('status' in body)||body.status!=='archived')
    return Response.json({error:'Invalid request'},{status:400});
  const result=await db.rpc('admin_update_listing_status',{p_listing_id:body.id,p_status:'archived'});
  return Response.json({ok:!result.error},{status:result.error?400:200});
}
