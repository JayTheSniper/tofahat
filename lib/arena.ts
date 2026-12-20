export type ArenaAuction = {
 id:string; listing_id:string; title:string; city:string; category:string;
 starts_at:string; ends_at:string; start_piasters:number; highest_piasters:number|null;
 increment_piasters:number; seller_id?:string; seller_name?:string;
 bidder_count?:number; certified_at?:string|null;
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
 ['iPhone 14 Pro · 128 GB','Giza','phones',29500,6,30],
 ['iPad Air M2','Dubai','computers',31000,9,45],
] as const;
