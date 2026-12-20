import { authenticatedSupabase } from '@/lib/supabase-request';

export async function POST(request: Request) {
  const auth = await authenticatedSupabase(request);
  if (!auth) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  let input: { auctionId?: unknown; bidId?: unknown };
  try { input = await request.json(); } catch { return Response.json({ error: 'Invalid JSON.' }, { status: 400 }); }
  if (typeof input.auctionId !== 'string' || !/^[0-9a-f-]{36}$/i.test(input.auctionId) ||
      typeof input.bidId !== 'string' || !/^[0-9a-f-]{36}$/i.test(input.bidId)) {
    return Response.json({ error: 'Invalid acceptance request.' }, { status: 400 });
  }
  const { data, error } = await auth.db.rpc('accept_live_bid_v1', {
    p_auction: input.auctionId,
    p_bid: input.bidId,
  });
  if (error) return Response.json({ error: 'The seller cannot accept this bid.' }, { status: 409 });
  return Response.json({ accepted: true, offerId: data });
}
