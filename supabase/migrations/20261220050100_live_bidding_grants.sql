-- Supabase projects may grant function execution to anon by default.
revoke all on function public.create_live_bidding_v1(uuid,bigint,integer),
  public.place_live_bid_v1(uuid,bigint,uuid),public.claim_live_bidding_v1(uuid)
  from public, anon, authenticated;
grant execute on function public.create_live_bidding_v1(uuid,bigint,integer),
  public.place_live_bid_v1(uuid,bigint,uuid),public.claim_live_bidding_v1(uuid) to authenticated;
