import { connection } from 'next/server';
import { getSupabase } from '@/lib/supabase';
import { offerJsonLd, type PublicAuction } from '@/lib/arena';

export async function GET() {
 await connection();
 const db=getSupabase();
 if(!db)return Response.json({error:'Market unavailable'},{status:503});
 const {data,error}=await db.rpc('market_auction_feed_v2');
 if(error||!data||!Array.isArray(data.auctions))return Response.json({error:'Market unavailable'},{status:503});
 const now=Date.now();
 const auctions=(data.auctions as PublicAuction[])
  .filter(a=>Date.parse(a.starts_at)<=now&&Date.parse(a.ends_at)>now)
  .map(a=>({id:a.id,listing_id:a.listing_id,title:a.title,category:a.category,city:a.city,
   image_url:a.image_url,starts_at:a.starts_at,ends_at:a.ends_at,
   start_piasters:a.start_piasters,highest_piasters:a.highest_piasters}));
 return Response.json({updated_at:new Date(now).toISOString(),auctions,
  structured_data:{'@context':'https://schema.org','@type':'ItemList',
   itemListElement:auctions.map((a,i)=>({'@type':'ListItem',position:i+1,item:offerJsonLd(a)}))}},
  {headers:{'Cache-Control':'no-store'}});
}
