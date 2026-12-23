import { authenticatedSupabase } from '@/lib/supabase-request';
import { rateLimit } from '@/lib/rate-limit';

export async function POST(request: Request) {
  const auth = await authenticatedSupabase(request);
  if (!auth) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  const gate=await rateLimit('bid:'+auth.user.id,20,60_000);
  if(!gate.allowed)return Response.json({error:'Too many bids. Please wait a moment.'},{status:429,headers:{'Retry-After':String(Math.ceil(gate.retryAfter/1000))}});
  let input: { auctionId?: unknown; amountPiasters?: unknown; requestId?: unknown };
  try { input = await request.json(); } catch { return Response.json({ error: 'Invalid JSON.' }, { status: 400 }); }
  if (typeof input.auctionId !== 'string' || !/^[0-9a-f-]{36}$/i.test(input.auctionId) ||
      (input.amountPiasters!==undefined&&(!Number.isSafeInteger(input.amountPiasters)||Number(input.amountPiasters)<1)) ||
      typeof input.requestId !== 'string' || !/^[0-9a-f-]{36}$/i.test(input.requestId)) {
    return Response.json({ error: 'Invalid bid request.' }, { status: 400 });
  }
  const { data, error } = input.amountPiasters===undefined
    ?await auth.db.rpc('place_live_bid_minimum_v1',{p_auction:input.auctionId,p_request:input.requestId})
    :await auth.db.rpc('place_live_bid_v2',{
      p_auction:input.auctionId,
      p_amount:input.amountPiasters as number,
      p_request:input.requestId,
    });
  if (error) return Response.json({ error: 'Bid unavailable. Refresh the auction and try again.' }, { status: 409 });
  const result=data as {ends_at?:string;extended?:boolean;highest_piasters?:number;bidder_count?:number;is_leading?:boolean}|null;
  return Response.json({accepted:true,endsAt:result?.ends_at??null,extended:result?.extended===true,
    highestPiasters:result?.highest_piasters??input.amountPiasters??null,bidderCount:result?.bidder_count??null,
    isLeading:result?.is_leading!==false});
}
