import { authenticatedSupabase } from '@/lib/supabase-request';
import { rateLimit } from '@/lib/rate-limit';
import { sendTransactionalEmail, type TransactionalNotice } from '@/lib/notifications';
export async function POST(request:Request){
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const gate=await rateLimit('notify:'+auth.user.id,8,60_000);if(!gate.allowed)return Response.json({error:'Try again shortly.'},{status:429});
 const body=await request.json().catch(()=>null) as {kind?:unknown;subject?:unknown;message?:unknown}|null;
 if(!body||!['welcome','bid-win','receipt'].includes(String(body.kind))||typeof body.subject!=='string'||typeof body.message!=='string'||body.subject.length>120||body.message.length>2000)return Response.json({error:'Invalid notification.'},{status:400});
 if(!auth.user.email)return Response.json({error:'No email is linked to this account.'},{status:409});
 const notice:TransactionalNotice={kind:body.kind as TransactionalNotice['kind'],subject:body.subject,html:`<main style="font-family:Arial,sans-serif;line-height:1.7"><header style="display:flex;align-items:center;gap:12px"><img src="https://sboba.com/brand/app-icon-yellow.png" width="52" height="52" alt="سبوبة"/><h2>سبوبة | SBOBA</h2></header><p>${body.message.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]||char))}</p><a href="https://sboba.com/download">تابع السوق في التطبيق</a></main>`};
 try{return Response.json(await sendTransactionalEmail(auth.user.email,notice));}catch{return Response.json({error:'Email delivery is unavailable.'},{status:503});}
}
