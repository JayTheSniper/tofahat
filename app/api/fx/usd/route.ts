/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
type ExchangePayload={result?:string;rates?:Record<string,number>;time_last_update_utc?:string};
export async function GET(){
 try{
  const response=await fetch('https://open.er-api.com/v6/latest/USD',{signal:AbortSignal.timeout(5000)});
  if(!response.ok)return Response.json({error:'FX rates unavailable'},{status:503,headers:{'Cache-Control':'public, max-age=60'}});
  const payload=await response.json() as ExchangePayload;
  const rates={EGP:payload.rates?.EGP,SAR:payload.rates?.SAR};
  if(payload.result!=='success'||!Number.isFinite(rates.EGP)||!Number.isFinite(rates.SAR)||!payload.time_last_update_utc){
   return Response.json({error:'FX rates unavailable'},{status:503,headers:{'Cache-Control':'public, max-age=60'}});
  }
  return Response.json({base:'USD',rates,updatedAt:payload.time_last_update_utc,source:'open.er-api.com'},
   {headers:{'Cache-Control':'public, s-maxage=300, stale-while-revalidate=900'}});
 }catch{
  return Response.json({error:'FX rates unavailable'},{status:503,headers:{'Cache-Control':'public, max-age=60'}});
 }
}
