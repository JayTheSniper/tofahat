-- Ascending, non-binding bids. The winner may request an ordinary offer after closing.
create table public.live_bidding_auctions (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null unique references public.listings(id) on delete restrict,
  seller_id uuid not null references auth.users(id),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  start_piasters bigint not null check (start_piasters > 0),
  increment_piasters bigint not null default 10000 check (increment_piasters > 0),
  claimed_offer_id uuid references public.offers(id),
  check (ends_at > starts_at)
);
create table public.live_bidding_bids (
  id uuid primary key default gen_random_uuid(),
  auction_id uuid not null references public.live_bidding_auctions(id),
  bidder_id uuid not null references auth.users(id),
  amount_piasters bigint not null check (amount_piasters > 0),
  request_id uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  unique (bidder_id, request_id),
  unique (auction_id, amount_piasters)
);
create index live_bidding_bids_recent on public.live_bidding_bids(auction_id, created_at desc);
alter table public.live_bidding_auctions enable row level security;
alter table public.live_bidding_bids enable row level security;
revoke all on public.live_bidding_auctions, public.live_bidding_bids from public, anon, authenticated;

create function public.create_live_bidding_v1(p_listing uuid, p_start bigint, p_minutes integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare l public.listings; result uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_start is null or p_start < 100 or p_start > 1000000000 or p_minutes is null or p_minutes not between 5 and 10080 then
    raise exception 'Invalid auction settings';
  end if;
  select * into l from public.listings where id=p_listing for update;
  if not found or l.owner_id is distinct from auth.uid() or l.is_sample or l.status <> 'active' then
    raise exception 'Listing unavailable';
  end if;
  if exists(select 1 from public.descending_auctions where listing_id=p_listing and status in ('scheduled','live')) then
    raise exception 'Listing already has an auction';
  end if;
  insert into public.live_bidding_auctions(listing_id,seller_id,ends_at,start_piasters)
    values(p_listing,auth.uid(),clock_timestamp()+make_interval(mins=>p_minutes),p_start) returning id into result;
  return result;
end $$;

create function public.place_live_bid_v1(p_auction uuid, p_amount bigint, p_request uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.live_bidding_auctions; highest bigint; prior public.live_bidding_bids;
begin
  if auth.uid() is null or p_request is null then raise exception 'Authentication required'; end if;
  select * into a from public.live_bidding_auctions where id=p_auction for update;
  if not found then raise exception 'Auction unavailable'; end if;
  select * into prior from public.live_bidding_bids where bidder_id=auth.uid() and request_id=p_request;
  if found then
    if prior.auction_id=p_auction and prior.amount_piasters=p_amount then return; end if;
    raise exception 'Request already used';
  end if;
  if a.seller_id=auth.uid() or clock_timestamp() >= a.ends_at or
     not exists(select 1 from public.listings where id=a.listing_id and status='active' and not is_sample) then
    raise exception 'Auction unavailable';
  end if;
  select max(amount_piasters) into highest from public.live_bidding_bids where auction_id=a.id;
  if p_amount is null or p_amount > 1000000000 or p_amount < coalesce(highest+a.increment_piasters,a.start_piasters) then
    raise exception 'Bid too low or invalid';
  end if;
  insert into public.live_bidding_bids(auction_id,bidder_id,amount_piasters,request_id)
    values(a.id,auth.uid(),p_amount,p_request);
end $$;

create function public.live_bidding_feed_v1()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('server_now',now(),'auctions',coalesce(jsonb_agg(x.data order by x.ends_at),'[]'::jsonb))
  from (
    select a.ends_at,jsonb_build_object(
      'id',a.id,'listing_id',a.listing_id,'title',l.title,'ends_at',a.ends_at,
      'start_piasters',a.start_piasters,'increment_piasters',a.increment_piasters,
      'highest_piasters',(select max(b.amount_piasters) from public.live_bidding_bids b where b.auction_id=a.id),
      'events',coalesce((select jsonb_agg(e.data order by e.created_at desc) from (
        select b.created_at,jsonb_build_object('amount_piasters',b.amount_piasters,'created_at',b.created_at,
          'alias',upper(substr(md5(b.bidder_id::text || a.id::text),1,8))) data
        from public.live_bidding_bids b where b.auction_id=a.id order by b.created_at desc limit 8
      ) e),'[]'::jsonb)
    ) data from public.live_bidding_auctions a join public.listings l on l.id=a.listing_id
    where l.status='active' and not l.is_sample and a.ends_at > now()-interval '24 hours'
    order by a.ends_at limit 50
  ) x;
$$;

create function public.claim_live_bidding_v1(p_auction uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare a public.live_bidding_auctions; b public.live_bidding_bids; result uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into a from public.live_bidding_auctions where id=p_auction for update;
  if not found or clock_timestamp() < a.ends_at then raise exception 'Auction not closed'; end if;
  select * into b from public.live_bidding_bids where auction_id=a.id order by amount_piasters desc limit 1;
  if not found or b.bidder_id <> auth.uid() then raise exception 'Winner required'; end if;
  if a.claimed_offer_id is not null then return a.claimed_offer_id; end if;
  if not exists(select 1 from public.listings where id=a.listing_id and status='active' and not is_sample) then
    raise exception 'Listing unavailable';
  end if;
  insert into public.offers(listing_id,buyer_id,amount_piasters,message,status)
    values(a.listing_id,auth.uid(),b.amount_piasters,'Auction offer','pending') returning id into result;
  update public.live_bidding_auctions set claimed_offer_id=result where id=a.id;
  return result;
end $$;
revoke all on function public.create_live_bidding_v1(uuid,bigint,integer), public.place_live_bid_v1(uuid,bigint,uuid),
  public.live_bidding_feed_v1(), public.claim_live_bidding_v1(uuid) from public;
grant execute on function public.create_live_bidding_v1(uuid,bigint,integer), public.place_live_bid_v1(uuid,bigint,uuid),
  public.claim_live_bidding_v1(uuid) to authenticated;
grant execute on function public.live_bidding_feed_v1() to anon, authenticated;
