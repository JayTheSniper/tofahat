/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
begin;

-- Proxy bid ceilings are private to their owner. They are never exposed in
-- the public auction feed, realtime table, or API response.
create table if not exists private.auction_auto_bid_limits(
 auction_id uuid not null references public.live_bidding_auctions(id) on delete cascade,
 bidder_id uuid not null references auth.users(id) on delete cascade,
 max_amount_piasters bigint not null check(max_amount_piasters between 100 and 1000000000),
 enabled boolean not null default true,
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 primary key(auction_id,bidder_id)
);
alter table private.auction_auto_bid_limits enable row level security;
revoke all on private.auction_auto_bid_limits from public,anon,authenticated;

-- Preserve the existing row lock, anti-snipe extension, non-sample listing
-- check, idempotency, and verified bidder funds trigger. One eligible proxy
-- bidder counters the manual bid by exactly one increment in the same txn.
create or replace function public.place_live_bid_v2(p_auction uuid,p_amount bigint,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.live_bidding_auctions; highest bigint; prior public.live_bidding_bids;
        extended boolean:=false; bidders integer; auto_bidder uuid; auto_ceiling bigint;
        leading_user uuid; available bigint;
begin
 if auth.uid() is null or p_request is null then raise exception 'Authentication required' using errcode='42501'; end if;
 -- Keep the lock order consistent with the balance reservation trigger so a
 -- bid and an auto-bid cannot race a reservation on another auction.
 perform pg_advisory_xact_lock(742901);
 select * into a from public.live_bidding_auctions where id=p_auction for update;
 if not found then raise exception 'Auction unavailable'; end if;
 select * into prior from public.live_bidding_bids where bidder_id=auth.uid() and request_id=p_request;
 if found then
  if prior.auction_id=p_auction and prior.amount_piasters=p_amount then
   select bidder_id into leading_user from public.live_bidding_bids where auction_id=a.id order by amount_piasters desc limit 1;
   return jsonb_build_object('accepted',true,'highest_piasters',prior.amount_piasters,'ends_at',a.ends_at,'extended',false,'is_leading',leading_user=auth.uid());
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

 -- Auto-counter only when the proxy ceiling and the bidder's currently held
 -- processor balance both cover the next increment. A dormant ceiling never
 -- causes a competing manual bid to fail for lack of funds.
 select m.bidder_id,m.max_amount_piasters into auto_bidder,auto_ceiling
  from private.auction_auto_bid_limits m
  where m.auction_id=a.id and m.enabled and m.bidder_id<>auth.uid()
   and m.max_amount_piasters>=p_amount+a.increment_piasters
   and (coalesce((select sum(c.amount_piasters) from private.escrow_credits c
      where c.user_id=m.bidder_id and c.held),0)
     -coalesce((select sum(r.amount_piasters) from private.bid_reservations r
      where r.user_id=m.bidder_id and r.auction_id<>a.id),0))>=p_amount+a.increment_piasters
  order by m.max_amount_piasters desc,m.created_at asc limit 1;
 if found then
  highest:=p_amount+a.increment_piasters;
  insert into public.live_bidding_bids(auction_id,bidder_id,amount_piasters,request_id)
   values(a.id,auto_bidder,highest,gen_random_uuid());
  p_amount:=highest;
  leading_user:=auto_bidder;
 else leading_user:=auth.uid();
 end if;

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
  'ends_at',a.ends_at,'extended',extended,'is_leading',leading_user=auth.uid());
end $$;
revoke all on function public.place_live_bid_v2(uuid,bigint,uuid) from public,anon;
grant execute on function public.place_live_bid_v2(uuid,bigint,uuid) to authenticated;

-- Resolve a one-tap minimum bid on the server, including the reserve price.
create or replace function public.place_live_bid_minimum_v1(p_auction uuid,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.live_bidding_auctions; highest bigint; minimum bigint;
begin
 if auth.uid() is null or p_request is null then raise exception 'Authentication required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(742901);
 select * into a from public.live_bidding_auctions where id=p_auction for update;
 if not found then raise exception 'Auction unavailable'; end if;
 select max(amount_piasters) into highest from public.live_bidding_bids where auction_id=a.id;
 minimum:=greatest(coalesce(highest+a.increment_piasters,a.start_piasters),coalesce(a.reserve_price_piasters,a.start_piasters));
 return public.place_live_bid_v2(a.id,minimum,p_request);
end $$;
revoke all on function public.place_live_bid_minimum_v1(uuid,uuid) from public,anon;
grant execute on function public.place_live_bid_minimum_v1(uuid,uuid) to authenticated;

-- Enabling a ceiling immediately places the current minimum bid when the
-- viewer is behind and available verified funds cover it. Disabling it never
-- removes bids already placed.
create or replace function public.set_live_auto_bid_v1(p_auction uuid,p_max bigint,p_enabled boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.live_bidding_auctions; highest bigint; minimum bigint; leader uuid;
        available bigint; result jsonb; funds_ready boolean:=false;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(742901);
 select * into a from public.live_bidding_auctions where id=p_auction for update;
 if not found or a.status<>'live' or a.seller_id=auth.uid() or a.starts_at>clock_timestamp() or a.ends_at<=clock_timestamp()
  or not exists(select 1 from public.listings where id=a.listing_id and status='active' and not is_sample) then
  raise exception 'Auction unavailable';
 end if;
 if p_enabled and (p_max is null or p_max not between 100 and 1000000000) then raise exception 'Invalid maximum'; end if;
 if p_enabled then
  select max(amount_piasters) into highest from public.live_bidding_bids where auction_id=a.id;
  minimum:=greatest(coalesce(highest+a.increment_piasters,a.start_piasters),coalesce(a.reserve_price_piasters,a.start_piasters));
  if p_max<minimum then raise exception 'Maximum must cover the next bid'; end if;
  insert into private.auction_auto_bid_limits(auction_id,bidder_id,max_amount_piasters,enabled,updated_at)
   values(a.id,auth.uid(),p_max,true,clock_timestamp())
   on conflict(auction_id,bidder_id) do update set max_amount_piasters=excluded.max_amount_piasters,enabled=true,updated_at=clock_timestamp();
 else
  update private.auction_auto_bid_limits set enabled=false,updated_at=clock_timestamp()
   where auction_id=a.id and bidder_id=auth.uid();
 end if;
 select bidder_id into leader from public.live_bidding_bids where auction_id=a.id order by amount_piasters desc limit 1;
 if p_enabled then
  select coalesce(sum(c.amount_piasters),0) into available from private.escrow_credits c where c.user_id=auth.uid() and c.held;
  select available-coalesce(sum(r.amount_piasters),0) into available
   from private.bid_reservations r where r.user_id=auth.uid() and r.auction_id<>a.id;
  funds_ready:=leader=auth.uid() or available>=minimum;
 end if;
 if p_enabled and leader is distinct from auth.uid() and available>=minimum then
   result:=public.place_live_bid_v2(a.id,minimum,gen_random_uuid());
   return result||jsonb_build_object('enabled',true,'bid_placed',true,'funds_ready',true);
 end if;
 return jsonb_build_object('enabled',p_enabled,'bid_placed',false,'is_leading',leader=auth.uid(),
  'highest_piasters',highest,'ends_at',a.ends_at,'funds_ready',funds_ready);
end $$;
revoke all on function public.set_live_auto_bid_v1(uuid,bigint,boolean) from public,anon;
grant execute on function public.set_live_auto_bid_v1(uuid,bigint,boolean) to authenticated;

create or replace function public.get_live_auto_bid_state_v1(p_auction uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 return jsonb_build_object('enabled',coalesce((select enabled from private.auction_auto_bid_limits
  where auction_id=p_auction and bidder_id=auth.uid()),false));
end $$;
revoke all on function public.get_live_auto_bid_state_v1(uuid) from public,anon;
grant execute on function public.get_live_auto_bid_state_v1(uuid) to authenticated;

-- Return only a nearby venue's public card details. Raw coordinates are used
-- for the distance calculation but are neither persisted nor returned.
create or replace function public.ambient_nearest_venue_card_v1(p_lat double precision,p_lng double precision)
returns table(id uuid,name text,category text,city text,distance_m integer)
language plpgsql stable security definer set search_path='' as $$
begin
 if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
  raise exception 'Invalid location' using errcode='22023';
 end if;
 return query
 select v.id,v.name,v.category,v.city,
  round(6371000*2*asin(sqrt(least(1,
   power(sin(radians(p_lat-v.latitude)/2),2)+
   cos(radians(v.latitude))*cos(radians(p_lat))*power(sin(radians(p_lng-v.longitude)/2),2)))))::integer
 from public.ambient_venues v join public.merchant_accounts m on m.id=v.merchant_id
 where v.active and m.status='active'
  and 6371000*2*asin(sqrt(least(1,
   power(sin(radians(p_lat-v.latitude)/2),2)+
   cos(radians(v.latitude))*cos(radians(p_lat))*power(sin(radians(p_lng-v.longitude)/2),2))))<=300
 order by 5 asc limit 1;
end $$;
revoke all on function public.ambient_nearest_venue_card_v1(double precision,double precision) from public;
grant execute on function public.ambient_nearest_venue_card_v1(double precision,double precision) to anon,authenticated;

commit;
