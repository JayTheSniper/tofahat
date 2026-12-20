-- Market categories and provider-confirmed bid security.
alter table public.listings add column market_category text not null default 'electronics'
 check (market_category in ('phones','accessories','computers','audio','gaming','electronics'));
create index listings_market_category_idx on public.listings(market_category,created_at desc);

create table private.escrow_credits (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id),
 provider_reference text not null unique,
 amount_piasters bigint not null check(amount_piasters > 0),
 held boolean not null default true,
 created_at timestamptz not null default now()
);
create table private.bid_reservations (
 auction_id uuid primary key references public.live_bidding_auctions(id),
 user_id uuid not null references auth.users(id),
 amount_piasters bigint not null check(amount_piasters > 0)
);
alter table private.escrow_credits enable row level security;
alter table private.bid_reservations enable row level security;
revoke all on private.escrow_credits,private.bid_reservations from public,anon,authenticated;

-- Only a trusted payment integration may record a verified, settled hold.
create function public.record_verified_escrow_v1(p_user uuid,p_reference text,p_amount bigint)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_reference is null or length(trim(p_reference)) < 8 or p_amount is null or p_amount <= 0 then
  raise exception 'Invalid verified hold';
 end if;
 perform pg_advisory_xact_lock(742901);
 insert into private.escrow_credits(user_id,provider_reference,amount_piasters)
 values(p_user,p_reference,p_amount) on conflict(provider_reference) do nothing;
 if not exists(select 1 from private.escrow_credits where provider_reference=p_reference and user_id=p_user and amount_piasters=p_amount) then
  raise exception 'Reference mismatch';
 end if;
end $$;
revoke all on function public.record_verified_escrow_v1(uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.record_verified_escrow_v1(uuid,text,bigint) to service_role;

create function public.escrow_availability_v1()
returns bigint language sql stable security definer set search_path='' as $$
 select greatest(0,coalesce((select sum(amount_piasters) from private.escrow_credits where user_id=auth.uid() and held),0)
 -coalesce((select sum(amount_piasters) from private.bid_reservations where user_id=auth.uid()),0))::bigint
$$;
revoke all on function public.escrow_availability_v1() from public,anon;
grant execute on function public.escrow_availability_v1() to authenticated;

create function private.reserve_live_bid() returns trigger
language plpgsql security definer set search_path='' as $$
declare available bigint;
begin
 perform pg_advisory_xact_lock(742901);
 select coalesce(sum(amount_piasters),0) into available from private.escrow_credits where user_id=new.bidder_id and held;
 select available-coalesce(sum(amount_piasters),0) into available from private.bid_reservations
 where user_id=new.bidder_id and auction_id<>new.auction_id;
 if available < new.amount_piasters then
  raise exception 'Verified escrow balance required' using errcode='42501';
 end if;
 insert into private.bid_reservations(auction_id,user_id,amount_piasters)
 values(new.auction_id,new.bidder_id,new.amount_piasters)
 on conflict(auction_id) do update set user_id=excluded.user_id,amount_piasters=excluded.amount_piasters;
 return new;
end $$;
create trigger reserve_live_bid before insert on public.live_bidding_bids
 for each row execute function private.reserve_live_bid();
revoke all on function private.reserve_live_bid() from public,anon,authenticated;

create function public.market_auction_feed_v2()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('server_now',now(),'auctions',coalesce(jsonb_agg(x.data order by x.ends_at),'[]'::jsonb))
 from (
  select a.ends_at,jsonb_build_object('id',a.id,'listing_id',l.id,'title',l.title,
   'category',l.market_category,'city',l.city,'ends_at',a.ends_at,'image_url',l.image_url,
   'start_piasters',a.start_piasters,'increment_piasters',a.increment_piasters,
   'highest_piasters',(select max(b.amount_piasters) from public.live_bidding_bids b where b.auction_id=a.id)
  ) data
  from public.live_bidding_auctions a join public.listings l on l.id=a.listing_id
  where l.status='active' and not l.is_sample and l.certified_at is not null and a.ends_at>now()
  order by a.ends_at limit 100
 ) x
$$;
revoke all on function public.market_auction_feed_v2() from public;
grant execute on function public.market_auction_feed_v2() to anon,authenticated;
