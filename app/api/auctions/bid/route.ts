import { authenticatedSupabase } from '@/lib/supabase-request';

export async function POST(request: Request) {
  const auth = await authenticatedSupabase(request);
  if (!auth) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  let input: { auctionId?: unknown; amountPiasters?: unknown; requestId?: unknown };
  try { input = await request.json(); } catch { return Response.json({ error: 'Invalid JSON.' }, { status: 400 }); }
  if (typeof input.auctionId !== 'string' || !/^[0-9a-f-]{36}$/i.test(input.auctionId) ||
      !Number.isSafeInteger(input.amountPiasters) || Number(input.amountPiasters) < 1 ||
      typeof input.requestId !== 'string' || !/^[0-9a-f-]{36}$/i.test(input.requestId)) {
    return Response.json({ error: 'Invalid bid request.' }, { status: 400 });
  }
  const { data, error } = await auth.db.rpc('place_live_bid_v1', {
    p_auction: input.auctionId,
    p_amount: input.amountPiasters as number,
    p_request: input.requestId,
  });
  if (error) return Response.json({ error: 'Bid unavailable. Refresh the auction and try again.' }, { status: 409 });
  return Response.json({ accepted: true, result: data });
}
