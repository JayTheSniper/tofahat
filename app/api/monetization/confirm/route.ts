import { authenticatedSupabase } from '@/lib/supabase-request';
import { reconcileBilling } from '@/lib/commerce-revenue';
export async function POST(request:Request) {
 const auth=await authenticatedSupabase(request);
 if(!auth)return Response.json({error:'Sign in to continue.'},{status:401});
 const body=await request.json().catch(()=>null) as {session?:unknown}|null;
 if(typeof body?.session!=='string'||!/^[0-9a-f-]{36}$/i.test(body.session))return Response.json({error:'Invalid session.'},{status:400});
 try { return Response.json(await reconcileBilling(body.session,auth.user.id),{headers:{'Cache-Control':'no-store'}}); }
 catch { return Response.json({error:'Payment confirmation is temporarily unavailable.'},{status:503}); }
}
