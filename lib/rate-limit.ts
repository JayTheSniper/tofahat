type Entry={count:number;resetAt:number};
const globalRateLimit=globalThis as typeof globalThis&{__fomoRateLimit?:Map<string,Entry>};
const memory=globalRateLimit.__fomoRateLimit??(globalRateLimit.__fomoRateLimit=new Map());
const redisScript="local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('PEXPIRE',KEYS[1],ARGV[1]); end; return n";

export async function rateLimit(key:string,limit:number,windowMs:number):Promise<{allowed:boolean;retryAfter:number}> {
 const url=process.env.UPSTASH_REDIS_REST_URL?.replace(/\/$/,'');
 const token=process.env.UPSTASH_REDIS_REST_TOKEN;
 if(url&&token){
  try{
   const response=await fetch(url+'/pipeline',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify([['EVAL',redisScript,1,'fomo:rate:'+key,String(windowMs)]])});
   const result=await response.json() as Array<{result:number}>;
   const count=Number(result[0]?.result);
   if(response.ok&&Number.isFinite(count))return {allowed:count<=limit,retryAfter:windowMs};
  }catch{}
 }
 const now=Date.now(),current=memory.get(key);
 if(!current||current.resetAt<=now){memory.set(key,{count:1,resetAt:now+windowMs});return {allowed:true,retryAfter:windowMs};}
 current.count++;
 if(memory.size>5000)for(const [entry,value] of memory)if(value.resetAt<=now)memory.delete(entry);
 return {allowed:current.count<=limit,retryAfter:Math.max(1,current.resetAt-now)};
}
