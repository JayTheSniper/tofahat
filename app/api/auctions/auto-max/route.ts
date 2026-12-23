/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
import { authenticatedSupabase } from '@/lib/supabase-request';

export async function GET(request:Request){
 const auth=await authenticatedSupabase(request);
 if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const auctionId=new URL(request.url).searchParams.get('auctionId')||'';
 if(!/^[0-9a-f-]{36}$/i.test(auctionId))return Response.json({error:'Invalid auction.'},{status:400});
 const {data,error}=await auth.db.rpc('get_live_auto_bid_state_v1',{p_auction:auctionId});
 if(error)return Response.json({error:'Automatic bidding state is unavailable.'},{status:error.code==='42883'?503:409});
 const result=data as {enabled?:boolean}|null;
 return Response.json({enabled:result?.enabled===true});
}

export async function POST(request:Request){
 const auth=await authenticatedSupabase(request);
 if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 let input:{auctionId?:unknown;enabled?:unknown;maxAmountPiasters?:unknown};
 try{input=await request.json() as typeof input;}catch{return Response.json({error:'Invalid JSON.'},{status:400});}
 if(typeof input.auctionId!=='string'||!/^[0-9a-f-]{36}$/i.test(input.auctionId)||typeof input.enabled!=='boolean'||
  (input.enabled&&(!Number.isSafeInteger(input.maxAmountPiasters)||Number(input.maxAmountPiasters)<100||Number(input.maxAmountPiasters)>1_000_000_000))){
  return Response.json({error:'Invalid automatic bid settings.'},{status:400});
 }
 const {data,error}=await auth.db.rpc('set_live_auto_bid_v1',{
  p_auction:input.auctionId,p_max:input.enabled?Number(input.maxAmountPiasters):null,p_enabled:input.enabled,
 });
 if(error){
  const missing=error.code==='42883'||/set_live_auto_bid_v1|schema cache/i.test(error.message||'');
  return Response.json({error:missing?'Automatic bidding needs the auction migration applied.':'Could not save automatic bidding.'},{status:missing?503:409});
 }
 const result=data as {is_leading?:boolean;highest_piasters?:number;ends_at?:string;bid_placed?:boolean;funds_ready?:boolean}|null;
 return Response.json({accepted:true,enabled:input.enabled,isLeading:result?.is_leading===true,
  highestPiasters:result?.highest_piasters??null,endsAt:result?.ends_at??null,bidPlaced:result?.bid_placed===true,
  fundsReady:result?.funds_ready!==false});
}
