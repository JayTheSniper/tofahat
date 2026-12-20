import { createClient } from '@supabase/supabase-js';

export async function GET() {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!url||!key)return Response.json({error:'Feed unavailable'},{status:503});
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await db.rpc('reverse_drop_feed_v1');
  if(error)return Response.json({error:'Feed unavailable'},{status:503});
  return Response.json({server_now:new Date().toISOString(),auctions:data||[]},
    {headers:{'Cache-Control':'public, s-maxage=3, stale-while-revalidate=5'}});
}
