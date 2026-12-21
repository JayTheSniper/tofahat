/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
-- Live bids need an authenticated account, but no payment hold is required to
-- place a bid. Keep bid insertion, the deadline extension and public state
-- update in the same auction-row transaction.
create or replace function public.place_live_bid_v2(p_auction uuid,p_amount bigint,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.live_bidding_auctions; highest bigint; prior public.live_bidding_bids;
        extended boolean:=false; bidders integer;
begin
 if auth.uid() is null or p_request is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into a from public.live_bidding_auctions where id=p_auction for update;
 if not found then raise exception 'Auction unavailable'; end if;
 select * into prior from public.live_bidding_bids where bidder_id=auth.uid() and request_id=p_request;
 if found then
  if prior.auction_id=p_auction and prior.amount_piasters=p_amount then
   return jsonb_build_object('accepted',true,'highest_piasters',prior.amount_piasters,'ends_at',a.ends_at,'extended',false);
  end if;
  raise exception 'Request already used';
 end if;
 if a.status<>'live' or a.seller_id=auth.uid() or a.starts_at>clock_timestamp() or a.ends_at<=clock_timestamp()
  or not exists(select 1 from public.listings where id=a.listing_id and status='active' and not is_sample) then
  raise exception 'Auction unavailable';
 end if;
 select max(amount_piasters) into highest from public.live_bidding_bids where auction_id=a.id;
 if p_amount is null or p_amount>1000000000 or p_amount<greatest(
   coalesce(highest+a.increment_piasters,a.start_piasters),coalesce(a.reserve_price_piasters,a.start_piasters)) then
  raise exception 'Bid too low or invalid';
 end if;
 insert into public.live_bidding_bids(auction_id,bidder_id,amount_piasters,request_id)
  values(a.id,auth.uid(),p_amount,p_request);
 update public.live_bidding_auctions set ends_at=ends_at+interval '30 seconds'
  where id=a.id and ends_at-clock_timestamp()<=interval '30 seconds'
  returning live_bidding_auctions.ends_at into a.ends_at;
 extended:=found;
 if not extended then select ends_at into a.ends_at from public.live_bidding_auctions where id=a.id; end if;
 select count(distinct bidder_id)::integer into bidders from public.live_bidding_bids where auction_id=a.id;
 insert into public.live_auction_updates(auction_id,highest_piasters,bidder_count,ends_at,updated_at)
  values(a.id,p_amount,bidders,a.ends_at,clock_timestamp())
  on conflict(auction_id) do update set highest_piasters=excluded.highest_piasters,
   bidder_count=excluded.bidder_count,ends_at=excluded.ends_at,updated_at=excluded.updated_at;
 return jsonb_build_object('accepted',true,'highest_piasters',p_amount,'bidder_count',bidders,
  'ends_at',a.ends_at,'extended',extended);
end $$;
revoke all on function public.place_live_bid_v2(uuid,bigint,uuid) from public,anon;
grant execute on function public.place_live_bid_v2(uuid,bigint,uuid) to authenticated;
