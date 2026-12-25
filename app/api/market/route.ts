import { createClient } from '@supabase/supabase-js';
export async function GET(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return Response.json({auctions:[],items:[],demo:false,server_now:new Date().toISOString()},{headers:{'Cache-Control':'public, s-maxage=10, stale-while-revalidate=59','Access-Control-Allow-Origin':'*'}});
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await db.rpc('market_auction_feed_v2');
 if(error||!data)return Response.json({auctions:[],items:[],demo:false,server_now:new Date().toISOString()},{headers:{'Cache-Control':'public, s-maxage=10, stale-while-revalidate=59','Access-Control-Allow-Origin':'*'}});
 const feed=data as {auctions?:unknown[]};
 return Response.json({...feed,items:[],demo:false,server_now:new Date().toISOString()},{headers:{'Cache-Control':'public, s-maxage=10, stale-while-revalidate=59','Access-Control-Allow-Origin':'*'}});
}
