import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';

const UUID=/^[0-9a-f-]{36}$/i;
export async function POST(request:Request){
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const role=await auth.db.rpc('current_user_is_admin');if(role.error||role.data!==true)return Response.json({error:'Forbidden.'},{status:403});
 let input:unknown;try{input=await request.json();}catch{return Response.json({error:'Invalid JSON.'},{status:400});}
 if(!input||typeof input!=='object')return Response.json({error:'Invalid team member.'},{status:400});
 const value=input as Record<string,unknown>,memberCode=typeof value.memberCode==='string'?value.memberCode.trim().toLowerCase():'';
 if(typeof value.userId!=='string'||!UUID.test(value.userId)||!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(memberCode))
  return Response.json({error:'Provide a valid user ID and member code.'},{status:400});
 const service=serviceSupabase();if(!service)return Response.json({error:'Team service is not configured.'},{status:503});
 const result=await service.from('field_team_members').upsert({user_id:value.userId,member_code:memberCode,active:value.active!==false},{onConflict:'user_id'});
 if(result.error)return Response.json({error:'Could not provision this team member.'},{status:409});
 return Response.json({ok:true,memberCode},{status:201,headers:{'Cache-Control':'no-store'}});
}
