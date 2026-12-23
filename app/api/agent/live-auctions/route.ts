import { GET as marketFeed } from '../../market/route';
import type { ArenaAuction } from '@/lib/arena';

export async function GET(){
 const response=await marketFeed();
 if(!response.ok)return Response.json({error:'Live auctions unavailable'},{status:503});
 const data=await response.json() as {auctions?:ArenaAuction[]};
 const now=Date.now();
 const auctions=(Array.isArray(data.auctions)?data.auctions:[])
  .filter(a=>Date.parse(a.starts_at)<=now&&Date.parse(a.ends_at)>now)
  .map(a=>({id:a.id,listing_id:a.listing_id,title:a.title,city:a.city,category:a.category,
   starts_at:a.starts_at,ends_at:a.ends_at,start_piasters:a.start_piasters,
   highest_piasters:a.highest_piasters,increment_piasters:a.increment_piasters,
   bidder_count:a.bidder_count,certified_at:a.certified_at,seller_id:a.seller_id,seller_name:a.seller_name,
   image_url:a.image_url,video_url:a.video_url}));
 const jsonld={'@context':'https://schema.org','@type':'ItemList',itemListElement:auctions.map((a,i)=>({
  '@type':'ListItem',position:i+1,item:{'@type':'Offer',name:a.title,
   price:(a.highest_piasters??a.start_piasters)/100,priceCurrency:'EGP',
   url:'https://fomodeal.com/listing/'+encodeURIComponent(a.listing_id),
   availability:'https://schema.org/InStock',validThrough:a.ends_at}
 }))};
 return Response.json({server_now:new Date(now).toISOString(),auctions,jsonld},
  {headers:{'Cache-Control':'public, s-maxage=10, stale-while-revalidate=59'}});
}
