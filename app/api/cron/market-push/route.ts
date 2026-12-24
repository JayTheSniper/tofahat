import { serviceSupabase } from '@/lib/supabase-request';
import { sendWebPush } from '@/lib/web-push';
import { marketCategories } from '@/lib/market-categories';

type Auction={id:string;listing_id?:string;title:string;city?:string;category?:string;starts_at:string;ends_at?:string};
type Subscription={id:string;endpoint:string;subscription:{endpoint:string;keys:{p256dh:string;auth:string}};preferences:{alerts?:boolean;categories?:string[];keywords?:string;cities?:string[];signals?:Array<{category:string;term:string;at:number}>}};
const norm=(value:string)=>value.toLowerCase().normalize('NFKC').replace(/[ً-ٰٟ]/g,'').replace(/أ|إ|آ/g,'ا').trim();
function interested(sub:Subscription,auction:Auction){
 const p=sub.preferences||{};if(!p.alerts)return false;
 const category=typeof auction.category==='string'&&marketCategories.includes(auction.category as typeof marketCategories[number]);
 const cats=(p.categories||[]).filter(value=>marketCategories.includes(value as typeof marketCategories[number]));
 const words=(p.keywords||'').split(/[,،]/).map(norm).filter(Boolean);
 const signals=(p.signals||[]).filter(signal=>Date.now()-signal.at<45*86400000);
 const learned=signals.some(signal=>signal.category===auction.category||norm(auction.title).includes(norm(signal.term)));
 const cityOkay=!(p.cities||[]).length||!auction.city||(p.cities||[]).some(value=>norm(value)===norm(auction.city||''));
 return cityOkay&&(cats.length===0||category&&cats.includes(auction.category||'')||learned)&&(!words.length||words.some(word=>norm(auction.title).includes(word))||learned);
}
export async function GET(request:Request){
 const secret=process.env.FOMO_MARKET_PUSH_CRON_SECRET;
 if(!secret||request.headers.get('authorization')!=='Bearer '+secret)return Response.json({error:'Unauthorized'},{status:401});
 if(!process.env.FOMO_VAPID_PUBLIC_KEY||!process.env.FOMO_VAPID_PRIVATE_KEY)return Response.json({error:'Web Push keys are not configured.'},{status:503});
 const db=serviceSupabase();if(!db)return Response.json({error:'Push service unavailable.'},{status:503});
 const now=Date.now(),{data,error}=await db.rpc('market_auction_feed_v2');
 if(error||!data)return Response.json({error:'Market feed unavailable.'},{status:503});
 const auctions=((data as {auctions?:Auction[]}).auctions||[]).filter(item=>{
  const start=Date.parse(item.starts_at);return Number.isFinite(start)&&start>now-75_000&&start<=now+5_000;
 });
 if(!auctions.length)return Response.json({sent:0,reason:'no newly started markets'});
 const subscriptions=await db.from('market_push_subscriptions').select('id,endpoint,subscription,preferences').eq('active',true).limit(5000);
 if(subscriptions.error)return Response.json({error:'Subscriptions unavailable.'},{status:503});
 let sent=0,skipped=0,failed=0;
 const targets=((subscriptions.data||[]) as Subscription[]).flatMap(raw=>auctions.filter(item=>interested(raw,item)).map(item=>({raw,item})));
 for(let offset=0;offset<targets.length;offset+=20){
  const batch=targets.slice(offset,offset+20);
  const results=await Promise.all(batch.map(async({raw,item})=>{
  const receipt=await db.from('market_push_deliveries').insert({subscription_id:raw.id,auction_id:item.id}).select('id').maybeSingle();
  if(receipt.error||!receipt.data)return 'skipped';
  try{const response=await sendWebPush(raw.subscription,JSON.stringify({title:'بدأ سوق يهمك',body:item.title,url:item.listing_id?'/listing/'+item.listing_id:'/',tag:'market-start-'+item.id,icon:'/brand/app-icon-yellow.png'}));
   if(response.ok)return 'sent';if(response.status===404||response.status===410)await db.from('market_push_subscriptions').update({active:false}).eq('id',raw.id);return 'failed';
  }catch{return 'failed';}
  }));
  sent+=results.filter(result=>result==='sent').length;skipped+=results.filter(result=>result==='skipped').length;failed+=results.filter(result=>result==='failed').length;
 }
 return Response.json({sent,skipped,failed,markets:auctions.length});
}
