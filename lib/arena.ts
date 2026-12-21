/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
export type ArenaAuction = {
 id:string; listing_id:string; title:string; city:string; category:string;
 starts_at:string; ends_at:string; start_piasters:number; highest_piasters:number|null;
 increment_piasters:number; auction_type?:'ascending'|'reverse'; floor_price_piasters?:number; drop_piasters_per_second?:number; seller_id?:string; seller_name?:string;
 bidder_count?:number; certified_at?:string|null; image_url?:string|null; video_url?:string|null;
};
export type StageDemoAuction = ArenaAuction & {
 demo:true; demo_started_at:number; demo_duration_ms:number; demo_floor_price_piasters:number;
 demo_drop_piasters_per_second:number; demo_bids:number; demo_claimed?:boolean;
};
export type ArenaMode = 'rush'|'standard'|'offpeak';
export const modeMinutes:Record<ArenaMode,number>={rush:5,standard:15,offpeak:45};
export function auctionMode(start:string,end:string):ArenaMode {
 const minutes=(Date.parse(end)-Date.parse(start))/60000;
 return minutes<=5?'rush':minutes<=15?'standard':'offpeak';
}
// A display recommendation from observable activity, never a change to a server deadline.
export function recommendMode(activeCount:number,hour:number):ArenaMode {
 return activeCount>=8||(activeCount>=4&&hour>=18&&hour<=22)?'rush':activeCount>=3?'standard':'offpeak';
}
export function countdown(end:string,now:number):string {
 const seconds=Math.max(0,Math.ceil((Date.parse(end)-now)/1000));
 if(!Number.isFinite(seconds))return '—';
 const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;
 return (h?String(h).padStart(2,'0')+':':'')+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}
export function normalizeQuery(s:string):string {
 return s.toLowerCase().replace(/[ً-ٰٟ]/g,'').replace(/أ|إ|آ/g,'ا').replace(/ى/g,'ي')
  .replace(/آيفون|ايفون|آي فون/g,'iphone').replace(/القاهرة|القاهره/g,'cairo')
  .replace(/الجيزة|الجيزه/g,'giza').replace(/الاسكندرية|الإسكندرية/g,'alexandria')
  .replace(/الرياض/g,'riyadh').replace(/جدة|جده/g,'jeddah').replace(/دبي/g,'dubai')
  .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
}
export function scoutAuctions(rows:ArenaAuction[],query:string,now:number):ArenaAuction[] {
 const stop=new Set(['ايه','ارخص','لقطة','شغالة','دلوقتي','في','على','عن','سعر','the','in','cheapest','live','find','a','an','for','what','is']);
 const tokens=normalizeQuery(query).replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(x=>x&&!stop.has(x));
 return rows.filter(a=>Date.parse(a.starts_at)<=now&&Date.parse(a.ends_at)>now)
  .filter(a=>tokens.every(t=>normalizeQuery(a.title+' '+a.city+' '+a.category).includes(t)))
  .sort((a,b)=>(a.highest_piasters??a.start_piasters)-(b.highest_piasters??b.start_piasters));
}
export const demoLots = [
 ['iPhone 16 Pro Max · 256 GB','Cairo','phones',46500,19,5],
 ['Mercedes C180','Giza','cars',1450000,12,15],
 ['AirPods Pro 2','Alexandria','audio',8200,8,15],
 ['iPhone 15 Pro · 256 GB','Cairo','phones',38000,14,5],
 ['MacBook Pro M3','Riyadh','computers',78500,7,45],
 ['PlayStation 5','Jeddah','gaming',21500,10,15],
 ['iPad Pro M4 · 11-inch','Dubai','computers',51000,9,45],
 ['Apple Watch Ultra 2','Cairo','wearables',24500,6,30],
] as const;

export function createStageDemoAuctions(now:number,cities?:readonly string[]):StageDemoAuction[]{
 return demoLots.map(([title,defaultCity,category,price,,minutes],i)=>{
  const start=price*100,reverse=i===5||i===6,duration=Math.max(5,minutes)*60_000;
  const drop=Math.max(100,Math.round(start*.0005/100)*100);
  return {id:'stage-demo-'+i,listing_id:'stage-demo-listing-'+i,title,
   city:cities?.length?cities[i%cities.length]:defaultCity,category,starts_at:new Date(now).toISOString(),
   ends_at:new Date(now+duration).toISOString(),start_piasters:start,highest_piasters:reverse?start:null,
   increment_piasters:Math.max(10_000,Math.round(start*.01/100)*100),auction_type:reverse?'reverse':'ascending',
   floor_price_piasters:Math.round(start*.65),drop_piasters_per_second:drop,bidder_count:0,
   demo:true,demo_started_at:now,demo_duration_ms:duration,demo_floor_price_piasters:Math.round(start*.65),
   demo_drop_piasters_per_second:drop,demo_bids:0};
 });
}
export function stageDemoPrice(auction:StageDemoAuction,now:number):number{
 if(auction.auction_type!=='reverse')return auction.highest_piasters??auction.start_piasters;
 const elapsed=Math.max(0,Math.floor((now-auction.demo_started_at)/1000));
 return Math.max(auction.demo_floor_price_piasters,auction.start_piasters-elapsed*auction.demo_drop_piasters_per_second);
}
export function bidOnStageDemo(auction:StageDemoAuction,now:number):StageDemoAuction{
 if(auction.auction_type==='reverse'||Date.parse(auction.ends_at)<=now)return auction;
 const price=(auction.highest_piasters??auction.start_piasters)+auction.increment_piasters;
 const remaining=Date.parse(auction.ends_at)-now,extended=remaining>0&&remaining<=30_000;
 return {...auction,highest_piasters:price,bidder_count:(auction.bidder_count||0)+1,demo_bids:auction.demo_bids+1,
  ends_at:new Date(Date.parse(auction.ends_at)+(extended?30_000:0)).toISOString()};
}
export function claimStageDemo(auction:StageDemoAuction,now:number):StageDemoAuction{
 if(auction.auction_type!=='reverse'||auction.demo_claimed||Date.parse(auction.ends_at)<=now)return auction;
 return {...auction,highest_piasters:stageDemoPrice(auction,now),ends_at:new Date(now).toISOString(),
  bidder_count:(auction.bidder_count||0)+1,demo_bids:auction.demo_bids+1,demo_claimed:true};
}
export function resetStageDemo(auction:StageDemoAuction,now:number):StageDemoAuction{
 return {...auction,starts_at:new Date(now).toISOString(),ends_at:new Date(now+auction.demo_duration_ms).toISOString(),
  highest_piasters:auction.auction_type==='reverse'?auction.start_piasters:null,bidder_count:0,demo_bids:0,
  demo_started_at:now,demo_claimed:false};
}


export type DemoActor='you'|'other';
export type DemoPhase='open'|'won'|'lost'|'ended'|'handed-over'|'reviewed';
export type DemoLot={
 id:string;title:string;city:string;category:string;minutes:number;
 price:number;increment:number;bidCount:number;leader:DemoActor|null;
 endsAt:number;clockOffset:number;stage:'open'|'closed'|'handed-over'|'reviewed';
 overtime:number;rating?:number;comment?:string;
};
export const demoTime=(lot:DemoLot,now:number)=>now+lot.clockOffset;
export function createDemoLots(now:number):DemoLot[]{
 return demoLots.map(([title,city,category,price,count,minutes],i)=>({
  id:'demo-'+i,title,city,category,minutes,price:price*100,
  increment:Math.max(10000,Math.round(price*100*.01/100)*100),
  bidCount:count,leader:null,endsAt:now+minutes*60000,clockOffset:0,stage:'open',overtime:0
 }));
}
export function demoPhase(lot:DemoLot,now:number):DemoPhase {
 if(lot.stage==='reviewed'||lot.stage==='handed-over')return lot.stage;
 if(lot.stage==='closed'||demoTime(lot,now)>=lot.endsAt)
  return lot.leader==='you'?'won':lot.leader==='other'?'lost':'ended';
 return 'open';
}
export function demoMinimum(lot:DemoLot){return lot.leader?lot.price+lot.increment:lot.price;}
export function placeDemoBid(lot:DemoLot,actor:DemoActor,price:number,now:number):
 {lot:DemoLot;extended:boolean;error?:'closed'|'amount'} {
 if(demoPhase(lot,now)!=='open')return {lot,extended:false,error:'closed'};
 if(!Number.isSafeInteger(price)||price<demoMinimum(lot)||price>100000000000)
  return {lot,extended:false,error:'amount'};
 const remaining=lot.endsAt-demoTime(lot,now),extended=remaining>0&&remaining<=3000;
 return {lot:{...lot,price,leader:actor,bidCount:lot.bidCount+1,
  endsAt:lot.endsAt+(extended?5000:0),overtime:lot.overtime+(extended?1:0)},extended};
}
export function jumpDemo(lot:DemoLot,now:number,remaining:number):DemoLot {
 if(demoPhase(lot,now)!=='open')return lot;
 return {...lot,clockOffset:lot.clockOffset+Math.max(0,lot.endsAt-demoTime(lot,now)-remaining)};
}
export function closeDemo(lot:DemoLot,now:number):DemoLot {
 if(demoPhase(lot,now)!=='open')return lot;
 return {...lot,stage:'closed'};
}
export function handoverDemo(lot:DemoLot,now:number):DemoLot {
 return demoPhase(lot,now)==='won'?{...lot,stage:'handed-over'}:lot;
}
export function reviewDemo(lot:DemoLot,now:number,rating:number,comment:string):DemoLot {
 if(demoPhase(lot,now)!=='handed-over'||!Number.isInteger(rating)||rating<1||rating>5)return lot;
 return {...lot,stage:'reviewed',rating,comment:comment.trim().slice(0,500)};
}

export function localComparablePrice(query:string):number|null {
 const tokens=normalizeQuery(query).trim().split(/\s+/).filter(Boolean);
 if(!tokens.length)return null;
 const prices=demoLots.filter(([title])=>tokens.every(t=>normalizeQuery(title).includes(t)))
  .map(([, , ,price])=>price*100).sort((a,b)=>a-b);
 if(!prices.length)return null;
 return Math.round((prices[Math.floor((prices.length-1)/2)]+prices[Math.ceil((prices.length-1)/2)])/2);
}
