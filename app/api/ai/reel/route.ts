import { after } from 'next/server';
import { authenticatedSupabase } from '@/lib/supabase-request';
import { generateListingReel } from '@/lib/silent-reel';
export const maxDuration=60;
export async function POST(request:Request) {
 const auth=await authenticatedSupabase(request);if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const body=await request.json().catch(()=>null) as {listingId?:unknown}|null;
 if(typeof body?.listingId!=='string'||!/^[0-9a-f-]{36}$/i.test(body.listingId))
  return Response.json({error:'Invalid listing.'},{status:400});
 after(async()=>{try{await generateListingReel(body.listingId as string,auth.user.id);}catch{console.error('Silent reel generation failed', { listingId: body.listingId });}});
 return Response.json({status:'queued'},{status:202,headers:{'Cache-Control':'no-store'}});
}
