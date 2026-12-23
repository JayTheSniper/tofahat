import { createClient } from '@supabase/supabase-js';
import { seedMarketListings } from '@/lib/seed-market';
export async function GET(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return Response.json({auctions:[],items:seedMarketListings,demo:true,server_now:new Date().toISOString()},{headers:{'Cache-Control':'public, s-maxage=10, stale-while-revalidate=59','Access-Control-Allow-Origin':'*'}});
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await db.rpc('market_auction_feed_v2');
 if(error||!data)return Response.json({auctions:[],items:seedMarketListings,demo:true,server_now:new Date().toISOString()},{headers:{'Cache-Control':'public, s-maxage=10, stale-while-revalidate=59','Access-Control-Allow-Origin':'*'}});
 const feed=data as {auctions?:unknown[]};
 return Response.json({...feed,items:feed.auctions?.length?[]:seedMarketListings,demo:!feed.auctions?.length,server_now:new Date().toISOString()},{headers:{'Cache-Control':'public, s-maxage=10, stale-while-revalidate=59','Access-Control-Allow-Origin':'*'}});
}
