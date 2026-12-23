import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';
import { rateLimit } from '@/lib/rate-limit';

export async function POST(request:Request){
 const auth=await authenticatedSupabase(request);
 if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const gate=await rateLimit('delete:'+auth.user.id,3,60*60*1000);
 if(!gate.allowed)return Response.json({error:'Please try again later.'},{status:429,headers:{'Retry-After':String(Math.ceil(gate.retryAfter/1000))}});
 const service=serviceSupabase();
 if(!service)return Response.json({error:'Account deletion is temporarily unavailable. Please contact support.'},{status:503});
 const {error}=await service.auth.admin.deleteUser(auth.user.id);
 if(error)return Response.json({error:'We could not remove this account yet. Please contact support so we can review linked orders and legal records.'},{status:409});
 return Response.json({deleted:true});
}
