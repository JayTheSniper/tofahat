-- Keep the public discovery feed complete for the live marketplace UI.
-- Product video URLs are clips attached to listings; this does not imply a live stream.
create or replace function public.market_auction_feed_v2()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('server_now',now(),'auctions',coalesce(jsonb_agg(x.data order by x.ends_at),'[]'::jsonb))
 from (
  select a.ends_at,jsonb_build_object(
   'id',a.id,
   'listing_id',l.id,
   'title',l.title,
   'category',l.market_category,
   'city',l.city,
   'starts_at',a.starts_at,
   'ends_at',a.ends_at,
   'image_url',l.image_url,
   'video_url',l.video_url,
   'quantity',l.quantity,
   'seller_id',a.seller_id,
   'seller_name',p.display_name,
   'start_piasters',a.start_piasters,
   'increment_piasters',a.increment_piasters,
   'highest_piasters',(select max(b.amount_piasters) from public.live_bidding_bids b where b.auction_id=a.id),
   'bidder_count',(select count(distinct b.bidder_id)::integer from public.live_bidding_bids b where b.auction_id=a.id),
   'certified_at',l.certified_at
  ) data
  from public.live_bidding_auctions a
  join public.listings l on l.id=a.listing_id
  left join public.profiles p on p.id=a.seller_id
  where l.status='active' and not l.is_sample and a.ends_at>now()
   and (l.certified_at is not null or l.seller_type='merchant')
  order by a.ends_at limit 100
 ) x
$$;
revoke all on function public.market_auction_feed_v2() from public;
grant execute on function public.market_auction_feed_v2() to anon,authenticated;

-- Replace the branded placeholder created for new profiles, leaving custom names intact.
create or replace function private.ensure_market_profile() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name) values(new.id,'FomoDeal '||substr(new.id::text,1,8))
 on conflict(id) do nothing;
 return new;
end $$;
revoke all on function private.ensure_market_profile() from public,anon,authenticated;
update public.profiles set display_name='FomoDeal '||substr(id::text,1,8)
 where display_name like 'Tofahat %';

-- Retain the existing draft offer while applying the approved visible promo name.
update public.promo_codes legacy set code='FOMO50'
 where legacy.code='TOFAHAT50'
  and not exists(select 1 from public.promo_codes current where current.code='FOMO50');

-- Publish only non-identifying auction state for realtime clients.
create table if not exists public.live_auction_updates(
 auction_id uuid primary key references public.live_bidding_auctions(id) on delete cascade,
 highest_piasters bigint not null check(highest_piasters>0),
 bidder_count integer not null check(bidder_count>=0),
 ends_at timestamptz not null,
 updated_at timestamptz not null default clock_timestamp()
);
alter table public.live_auction_updates enable row level security;
drop policy if exists live_auction_updates_public_read on public.live_auction_updates;
create policy live_auction_updates_public_read on public.live_auction_updates for select to anon,authenticated
 using(exists(
  select 1 from public.live_bidding_auctions a join public.listings l on l.id=a.listing_id
  where a.id=live_auction_updates.auction_id and l.status='active' and not l.is_sample
   and (l.certified_at is not null or l.seller_type='merchant')
 ));
revoke all on public.live_auction_updates from public;
grant select on public.live_auction_updates to anon,authenticated;

do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime')
  and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='live_auction_updates') then
  execute 'alter publication supabase_realtime add table public.live_auction_updates';
 end if;
end $$;

-- The row lock makes this bid, sudden-death extension and public update atomic.
-- The bidder identity is never placed in the realtime table or accepted as input.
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
 update public.live_bidding_auctions set ends_at=ends_at+interval '5 seconds'
  where id=a.id and ends_at-clock_timestamp()<=interval '3 seconds'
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

-- Keep the established RPC name working while delegating to the new atomic path.
create or replace function public.place_live_bid_v1(p_auction uuid,p_amount bigint,p_request uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform public.place_live_bid_v2(p_auction,p_amount,p_request);
end $$;
revoke all on function public.place_live_bid_v1(uuid,bigint,uuid) from public,anon;
grant execute on function public.place_live_bid_v1(uuid,bigint,uuid) to authenticated;
