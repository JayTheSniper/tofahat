begin;

-- Evolve the live bidding tables already used by the application. Keeping one
-- auction ledger avoids split-brain between old and new bid records.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'FomoDeal member',
  city text,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists kyc_status text not null default 'unverified';
alter table public.profiles add column if not exists fomo_streak integer not null default 0;
alter table public.profiles add column if not exists rating_avg numeric(3,2);
alter table public.profiles add column if not exists completed_deals integer not null default 0;
alter table public.profiles add column if not exists social_links jsonb not null default '{}'::jsonb;
alter table public.profiles add column if not exists referral_code text;
do $$ begin
 if not exists(select 1 from pg_constraint where conname='profiles_kyc_status_check') then
  alter table public.profiles add constraint profiles_kyc_status_check check(kyc_status in ('unverified','pending','verified'));
 end if;
 if not exists(select 1 from pg_constraint where conname='profiles_social_links_object_check') then
  alter table public.profiles add constraint profiles_social_links_object_check check(jsonb_typeof(social_links)='object');
 end if;
 if not exists(select 1 from pg_constraint where conname='profiles_social_links_allowlist_check') then
  alter table public.profiles add constraint profiles_social_links_allowlist_check check(
   social_links - array['whatsapp','instagram','tiktok','snapchat','x','facebook','youtube'] = '{}'::jsonb);
 end if;
 if not exists(select 1 from pg_constraint where conname='profiles_fomo_streak_nonnegative') then
  alter table public.profiles add constraint profiles_fomo_streak_nonnegative check(fomo_streak>=0);
 end if;
 if not exists(select 1 from pg_constraint where conname='profiles_completed_deals_nonnegative') then
  alter table public.profiles add constraint profiles_completed_deals_nonnegative check(completed_deals>=0);
 end if;
end $$;
create unique index if not exists profiles_referral_code_unique on public.profiles(referral_code) where referral_code is not null;
alter table public.profiles enable row level security;
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_owner_update') then
  create policy profiles_owner_update on public.profiles for update to authenticated
   using(id=auth.uid()) with check(id=auth.uid());
 end if;
end $$;

alter table public.live_bidding_auctions add column if not exists reserve_price_piasters bigint;
alter table public.live_bidding_auctions add column if not exists rush_mode text not null default '5m';
alter table public.live_bidding_auctions add column if not exists status text not null default 'live';
do $$ begin
 if not exists(select 1 from pg_constraint where conname='live_bidding_rush_mode_check') then
  alter table public.live_bidding_auctions add constraint live_bidding_rush_mode_check check(rush_mode in ('5m','15m','30m'));
 end if;
 if not exists(select 1 from pg_constraint where conname='live_bidding_status_check') then
  alter table public.live_bidding_auctions add constraint live_bidding_status_check check(status in ('live','accepted','completed'));
 end if;
 if not exists(select 1 from pg_constraint where conname='live_bidding_reserve_check') then
  alter table public.live_bidding_auctions add constraint live_bidding_reserve_check check(reserve_price_piasters is null or reserve_price_piasters>0);
 end if;
end $$;
update public.live_bidding_auctions set status='completed' where ends_at<=clock_timestamp() and status='live';

-- A bid and the extension happen while the auction row is locked. The caller
-- cannot supply or shorten the deadline.
create or replace function public.place_live_bid_v1(p_auction uuid,p_amount bigint,p_request uuid)
returns void language plpgsql security definer set search_path='' as $$
declare a public.live_bidding_auctions; highest bigint; prior public.live_bidding_bids;
begin
 if auth.uid() is null or p_request is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into a from public.live_bidding_auctions where id=p_auction for update;
 if not found then raise exception 'Auction unavailable'; end if;
 select * into prior from public.live_bidding_bids where bidder_id=auth.uid() and request_id=p_request;
 if found then
  if prior.auction_id=p_auction and prior.amount_piasters=p_amount then return; end if;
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
  where id=a.id and ends_at-clock_timestamp()<=interval '30 seconds';
end $$;
revoke all on function public.place_live_bid_v1(uuid,bigint,uuid) from public,anon;
grant execute on function public.place_live_bid_v1(uuid,bigint,uuid) to authenticated;

create or replace function public.accept_live_bid_v1(p_auction uuid,p_bid uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.live_bidding_auctions; b public.live_bidding_bids; result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into a from public.live_bidding_auctions where id=p_auction for update;
 if not found or a.seller_id<>auth.uid() or a.status<>'live' then raise exception 'Auction unavailable'; end if;
 select * into b from public.live_bidding_bids where id=p_bid and auction_id=a.id;
 if not found then raise exception 'Bid unavailable'; end if;
 if a.claimed_offer_id is not null then return a.claimed_offer_id; end if;
 insert into public.offers(listing_id,buyer_id,amount_piasters,message,status)
  values(a.listing_id,b.bidder_id,b.amount_piasters,'Seller accepted live bid','pending') returning id into result;
 update public.live_bidding_auctions set claimed_offer_id=result,status='accepted' where id=a.id;
 return result;
end $$;
revoke all on function public.accept_live_bid_v1(uuid,uuid) from public,anon;
grant execute on function public.accept_live_bid_v1(uuid,uuid) to authenticated;

create table if not exists private.escrow_holds (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 provider text not null check(provider in ('stripe','paymob')),
 provider_reference text,
 idempotency_key uuid not null,
 amount_minor bigint not null check(amount_minor>0),
 currency text not null check(currency in ('EGP','USD')),
 status text not null default 'pending' check(status in ('pending','authorized','captured','released','refunded','failed')),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 unique(user_id,idempotency_key), unique(provider,provider_reference)
);
create table if not exists private.payment_webhook_events (
 provider text not null check(provider in ('stripe','paymob')),
 event_id text not null,
 received_at timestamptz not null default clock_timestamp(),
 primary key(provider,event_id)
);
alter table private.escrow_holds enable row level security;
alter table private.payment_webhook_events enable row level security;
revoke all on private.escrow_holds,private.payment_webhook_events from public,anon,authenticated;
grant select on private.escrow_holds to service_role;

alter table public.orders add column if not exists qr_secret_hash text;
alter table public.orders add column if not exists security_bag_code text;
alter table public.orders add column if not exists handover_recorded_at timestamptz;
create unique index if not exists orders_security_bag_code_unique on public.orders(security_bag_code) where security_bag_code is not null;

create or replace function private.issue_order_handover_qr_v1(p_order uuid,p_user uuid,p_hash text,p_bag text)
returns boolean language plpgsql security definer set search_path='' as $$
declare o public.orders;
begin
 if current_setting('request.jwt.claim.role',true)<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 if p_hash !~ '^[0-9a-f]{64}$' or p_bag !~ '^#FD-[A-Z0-9]{4}$' then raise exception 'Invalid handover token'; end if;
 select * into o from public.orders where id=p_order for update;
 if not found or p_user not in (o.buyer_id,o.seller_id) or o.payment_status<>'paid' or o.order_status<>'handover_pending' then
  raise exception 'Order is not ready for handover';
 end if;
 if o.qr_secret_hash is not null then raise exception 'Handover QR already issued'; end if;
 update public.orders set qr_secret_hash=p_hash,security_bag_code=p_bag,updated_at=clock_timestamp() where id=p_order;
 return true;
end $$;
create or replace function private.verify_order_handover_qr_v1(p_order uuid,p_user uuid,p_hash text,p_bag text)
returns boolean language plpgsql security definer set search_path='' as $$
declare o public.orders;
begin
 if current_setting('request.jwt.claim.role',true)<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 select * into o from public.orders where id=p_order for update;
 if not found or p_user not in (o.buyer_id,o.seller_id) or o.qr_secret_hash is distinct from p_hash or o.security_bag_code is distinct from p_bag then
  raise exception 'Handover code invalid';
 end if;
 if o.handover_recorded_at is not null then return true; end if;
 if o.payment_status<>'paid' or o.order_status<>'handover_pending' then raise exception 'Order is not ready for handover'; end if;
 update public.orders set handover_recorded_at=clock_timestamp(),order_status='completed',updated_at=clock_timestamp() where id=p_order;
 update public.profiles set completed_deals=completed_deals+1 where id in (o.buyer_id,o.seller_id);
 return true;
end $$;
revoke all on function private.issue_order_handover_qr_v1(uuid,uuid,text,text),private.verify_order_handover_qr_v1(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function private.issue_order_handover_qr_v1(uuid,uuid,text,text),private.verify_order_handover_qr_v1(uuid,uuid,text,text) to service_role;

create table if not exists public.reviews (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.orders(id) on delete restrict,
 reviewer_id uuid not null references auth.users(id) on delete restrict,
 reviewee_id uuid not null references auth.users(id) on delete restrict,
 rating integer not null check(rating between 1 and 5),
 title text not null default '', body text not null default '',
 verified_handover boolean not null default false,
 moderation_status text not null default 'pending' check(moderation_status in ('pending','published','hidden')),
 created_at timestamptz not null default clock_timestamp(),
 unique(order_id,reviewer_id), check(reviewer_id<>reviewee_id)
);
alter table public.reviews enable row level security;
revoke all on public.reviews from public,anon,authenticated;
grant select on public.reviews to anon,authenticated;
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='reviews' and policyname='reviews_published_read') then
  create policy reviews_published_read on public.reviews for select to anon,authenticated
   using(verified_handover and moderation_status='published');
 end if;
end $$;
create or replace function public.create_handover_review_v1(p_order uuid,p_rating integer,p_title text,p_body text)
returns uuid language plpgsql security definer set search_path='' as $$
declare o public.orders; recipient uuid; result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_rating is null or p_rating not between 1 and 5 or length(coalesce(p_title,''))>120 or length(coalesce(p_body,''))>2000 then
  raise exception 'Invalid review';
 end if;
 select * into o from public.orders where id=p_order and handover_recorded_at is not null for share;
 if not found then raise exception 'Verified handover required'; end if;
 if auth.uid()=o.buyer_id then recipient:=o.seller_id;
 elsif auth.uid()=o.seller_id then recipient:=o.buyer_id;
 else raise exception 'Order participant required' using errcode='42501'; end if;
 insert into public.reviews(order_id,reviewer_id,reviewee_id,rating,title,body,verified_handover,moderation_status)
  values(o.id,auth.uid(),recipient,p_rating,trim(coalesce(p_title,'')),trim(coalesce(p_body,'')),true,'pending') returning id into result;
 return result;
end $$;
revoke all on function public.create_handover_review_v1(uuid,integer,text,text) from public,anon;
grant execute on function public.create_handover_review_v1(uuid,integer,text,text) to authenticated;

create or replace function private.refresh_profile_rating_v1() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update public.profiles p set rating_avg=(select round(avg(r.rating)::numeric,2) from public.reviews r
  where r.reviewee_id=p.id and r.verified_handover and r.moderation_status='published')
 where p.id=coalesce(new.reviewee_id,old.reviewee_id);
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
drop trigger if exists reviews_refresh_profile_rating on public.reviews;
create trigger reviews_refresh_profile_rating after insert or update of rating,moderation_status,verified_handover or delete
 on public.reviews for each row execute function private.refresh_profile_rating_v1();
revoke all on function private.refresh_profile_rating_v1() from public,anon,authenticated;

commit;
