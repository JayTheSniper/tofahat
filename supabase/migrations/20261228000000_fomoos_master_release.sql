-- Additive marketplace foundations: handles, buyer requests, partner ledger,
-- ambient venues and merchant POS inventory. Existing payment/auction tables
-- remain the source of truth; this migration does not invent payment capture.
begin;
grant usage on schema private to anon,authenticated;

-- Stable public handles, while retaining /profile/[uuid] compatibility.
alter table public.profiles add column if not exists handle text;
update public.profiles set handle='member-'||substr(md5(id::text),1,12)
 where handle is null or btrim(handle)='';
create unique index if not exists profiles_handle_unique on public.profiles(lower(handle));
do $$ begin
 if not exists(select 1 from pg_constraint where conname='profiles_handle_format_check') then
  alter table public.profiles add constraint profiles_handle_format_check
   check(handle ~ '^[a-z0-9][a-z0-9._-]{2,31}$');
 end if;
end $$;

create or replace function private.assign_profile_handle_v1() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.handle is null or btrim(new.handle)='' then
  new.handle:='member-'||substr(md5(new.id::text),1,12);
 end if;
 new.handle:=lower(btrim(new.handle));
 return new;
end $$;
drop trigger if exists profiles_assign_handle on public.profiles;
create trigger profiles_assign_handle before insert or update of handle on public.profiles
 for each row execute function private.assign_profile_handle_v1();
revoke all on function private.assign_profile_handle_v1() from public,anon,authenticated;
alter table public.listings add column if not exists currency text not null default 'EGP' check(currency in ('EGP','SAR'));

-- Buyer requests expire, and seller offers become a standard prepaid order only
-- after the buyer explicitly accepts the seller's listing.
create table if not exists public.buyer_requests(
 id uuid primary key default gen_random_uuid(),
 buyer_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(length(btrim(title)) between 3 and 120),
 category text not null check(length(category) between 2 and 40),
 city text not null check(length(btrim(city)) between 2 and 80),
 max_price_piasters bigint not null check(max_price_piasters between 100 and 100000000000),
 currency text not null default 'EGP' check(currency in ('EGP','SAR')),
 status text not null default 'open' check(status in ('open','fulfilled','cancelled','expired')),
 expires_at timestamptz not null default clock_timestamp()+interval '7 days',
 created_at timestamptz not null default clock_timestamp(),
 check(expires_at>created_at)
);
create index if not exists buyer_requests_open_created on public.buyer_requests(created_at desc)
 where status='open';
alter table public.buyer_requests enable row level security;
revoke all on public.buyer_requests from public,anon,authenticated;
grant select on public.buyer_requests to anon,authenticated;
drop policy if exists buyer_requests_owner_read on public.buyer_requests;
create policy buyer_requests_owner_read on public.buyer_requests for select to authenticated using(buyer_id=auth.uid());
drop policy if exists buyer_requests_public_open_read on public.buyer_requests;
create policy buyer_requests_public_open_read on public.buyer_requests for select to anon,authenticated
 using(status='open' and expires_at>statement_timestamp());
drop policy if exists buyer_requests_owner_insert on public.buyer_requests;
create policy buyer_requests_owner_insert on public.buyer_requests for insert to authenticated
 with check(buyer_id=auth.uid() and status='open');
drop policy if exists buyer_requests_owner_update on public.buyer_requests;
create policy buyer_requests_owner_update on public.buyer_requests for update to authenticated
 using(buyer_id=auth.uid()) with check(buyer_id=auth.uid());

create table if not exists public.buyer_request_offers(
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.buyer_requests(id) on delete cascade,
 seller_id uuid not null references auth.users(id) on delete cascade,
 listing_id uuid not null references public.listings(id) on delete restrict,
 video_url text not null check(video_url ~ '^https://'),
 message text not null default '' check(length(message)<=800),
 status text not null default 'pending' check(status in ('pending','accepted','declined','expired')),
 expires_at timestamptz not null default clock_timestamp()+interval '5 minutes',
 order_id uuid references public.orders(id) on delete restrict,
 created_at timestamptz not null default clock_timestamp(),
 unique(request_id,seller_id,listing_id)
);
create index if not exists buyer_request_offers_request_idx on public.buyer_request_offers(request_id,created_at desc);
alter table public.buyer_request_offers enable row level security;
revoke all on public.buyer_request_offers from public,anon,authenticated;
grant select on public.buyer_request_offers to authenticated;
drop policy if exists buyer_request_offers_participant_read on public.buyer_request_offers;
create policy buyer_request_offers_participant_read on public.buyer_request_offers for select to authenticated
 using(seller_id=auth.uid() or exists(select 1 from public.buyer_requests r where r.id=request_id and r.buyer_id=auth.uid()));

create or replace function public.create_buyer_request_v1(p_title text,p_category text,p_city text,p_max_price_piasters bigint,p_currency text default 'EGP')
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if length(btrim(coalesce(p_title,''))) not between 3 and 120 or length(coalesce(p_category,'')) not between 2 and 40
  or length(btrim(coalesce(p_city,''))) not between 2 and 80 or p_max_price_piasters not between 100 and 100000000000
  or p_currency not in ('EGP','SAR') then raise exception 'Invalid buyer request' using errcode='22023'; end if;
 insert into public.buyer_requests(buyer_id,title,category,city,max_price_piasters,currency)
  values(auth.uid(),btrim(p_title),btrim(p_category),btrim(p_city),p_max_price_piasters,p_currency) returning id into result;
 return result;
end $$;

create or replace function public.offer_buyer_request_v1(p_request uuid,p_listing uuid,p_message text default '')
returns uuid language plpgsql security definer set search_path='' as $$
declare r public.buyer_requests; l public.listings; result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into r from public.buyer_requests where id=p_request for update;
 if not found then raise exception 'Request unavailable'; end if;
 select * into l from public.listings where id=p_listing for share;
 if not found or r.status<>'open' or r.expires_at<=clock_timestamp() or r.buyer_id=auth.uid()
  or l.owner_id is distinct from auth.uid() or l.status<>'active' or l.is_sample or l.video_url is null or l.video_url !~ '^https://'
  or l.market_category<>r.category or l.currency<>r.currency or l.price_piasters>r.max_price_piasters
  or length(coalesce(p_message,''))>800 then raise exception 'Request or listing unavailable' using errcode='42501'; end if;
 insert into public.buyer_request_offers(request_id,seller_id,listing_id,video_url,message,expires_at)
  values(r.id,auth.uid(),l.id,l.video_url,btrim(coalesce(p_message,'')),clock_timestamp()+interval '5 minutes')
  on conflict(request_id,seller_id,listing_id) do update set video_url=excluded.video_url,message=excluded.message,status='pending',
   expires_at=excluded.expires_at,created_at=clock_timestamp() returning id into result;
 return result;
end $$;

create or replace function public.accept_buyer_request_offer_v1(p_offer uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare o public.buyer_request_offers; r public.buyer_requests; l public.listings; result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into o from public.buyer_request_offers where id=p_offer for update;
 if not found then raise exception 'Offer unavailable'; end if;
 select * into r from public.buyer_requests where id=o.request_id for update;
 if not found then raise exception 'Request unavailable'; end if;
 select * into l from public.listings where id=o.listing_id for update;
 if not found then raise exception 'Listing unavailable'; end if;
 if r.buyer_id is distinct from auth.uid() or r.status<>'open' or r.expires_at<=clock_timestamp()
  or o.status<>'pending' or o.expires_at<=clock_timestamp() or l.status<>'active' or l.is_sample
  or l.owner_id is distinct from o.seller_id or l.currency<>r.currency or l.price_piasters>r.max_price_piasters then
  raise exception 'Offer expired or unavailable' using errcode='42501';
 end if;
 result:=private.create_order_for_listing(l.id,auth.uid(),null,l.price_piasters,'basic');
 update public.buyer_request_offers set status='accepted',order_id=result where id=o.id;
 update public.buyer_requests set status='fulfilled' where id=r.id;
 return result;
end $$;

revoke all on function public.create_buyer_request_v1(text,text,text,bigint,text),public.offer_buyer_request_v1(uuid,uuid,text),public.accept_buyer_request_offer_v1(uuid) from public,anon;
grant execute on function public.create_buyer_request_v1(text,text,text,bigint,text),public.offer_buyer_request_v1(uuid,uuid,text),public.accept_buyer_request_offer_v1(uuid) to authenticated;
-- Partner attribution is immutable after first application. Rates are applied
-- to the platform seller commission only after paid, handover-completed orders.
create table if not exists public.partner_profiles(
 user_id uuid primary key references auth.users(id) on delete cascade,
 tier text not null default 'certified' check(tier in ('certified','gold','diamond')),
 valid_until timestamptz not null default clock_timestamp()+interval '12 months',
 created_at timestamptz not null default clock_timestamp()
);
create table if not exists public.partner_attributions(
 referred_user_id uuid primary key references auth.users(id) on delete cascade,
 referrer_id uuid not null references auth.users(id) on delete restrict,
 recruiter_id uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default clock_timestamp(),
 valid_until timestamptz not null default clock_timestamp()+interval '12 months',
 check(referred_user_id<>referrer_id and (recruiter_id is null or recruiter_id<>referred_user_id))
);
create index if not exists partner_attributions_referrer_idx on public.partner_attributions(referrer_id,created_at desc);
create table if not exists public.partner_wallet_ledger(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 order_id uuid not null references public.orders(id) on delete restrict,
 level smallint not null check(level in (1,2)),
 bucket text not null check(bucket in ('cash','credit')),
 amount_piasters bigint not null check(amount_piasters>0),
 expires_at timestamptz,
 created_at timestamptz not null default clock_timestamp(),
 unique(order_id,user_id,level,bucket),
 check((bucket='cash' and expires_at is null) or (bucket='credit' and expires_at is not null))
);
create index if not exists partner_wallet_ledger_user_idx on public.partner_wallet_ledger(user_id,created_at desc);
alter table public.partner_profiles enable row level security;
alter table public.partner_attributions enable row level security;
alter table public.partner_wallet_ledger enable row level security;
revoke all on public.partner_profiles,public.partner_attributions,public.partner_wallet_ledger from public,anon,authenticated;
grant select on public.partner_profiles,public.partner_wallet_ledger to authenticated;
drop policy if exists partner_profile_owner_read on public.partner_profiles;
create policy partner_profile_owner_read on public.partner_profiles for select to authenticated using(user_id=auth.uid());
drop policy if exists partner_ledger_owner_read on public.partner_wallet_ledger;
create policy partner_ledger_owner_read on public.partner_wallet_ledger for select to authenticated using(user_id=auth.uid());

create or replace function public.my_referral_code_v1() returns text
language plpgsql security definer set search_path='' as $$
declare result text; completed_count integer;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 insert into public.profiles(id,display_name) values(auth.uid(),'FomoDeal '||substr(auth.uid()::text,1,8)) on conflict(id) do nothing;
 result:='FOMO'||upper(substr(md5(auth.uid()::text),1,12));
 update public.profiles set referral_code=result where id=auth.uid() and referral_code is null;
 insert into public.partner_profiles(user_id) values(auth.uid()) on conflict(user_id) do nothing;
 select count(distinct o.id)::integer into completed_count from public.partner_attributions a
  join public.orders o on (o.buyer_id=a.referred_user_id or o.seller_id=a.referred_user_id)
  where a.referrer_id=auth.uid() and a.valid_until>clock_timestamp()
   and o.order_status='completed' and o.payment_status='paid' and o.handover_recorded_at is not null;
 update public.partner_profiles set tier=case when completed_count>=50 then 'diamond' when completed_count>=10 then 'gold' else 'certified' end
  where user_id=auth.uid();
 select referral_code into result from public.profiles where id=auth.uid();
 return result;
end $$;

create or replace function public.apply_referral_code_v1(p_code text) returns boolean
language plpgsql security definer set search_path='' as $$
declare ref uuid; recruiter uuid;
begin
 if auth.uid() is null or length(coalesce(p_code,'')) not between 3 and 64 then raise exception 'Invalid referral code' using errcode='22023'; end if;
 select p.id into ref from public.profiles p where upper(p.referral_code)=upper(trim(p_code)) limit 1;
 if ref is null or ref=auth.uid() then raise exception 'Referral code unavailable' using errcode='22023'; end if;
 select a.referrer_id into recruiter from public.partner_attributions a where a.referred_user_id=ref and a.valid_until>clock_timestamp();
 insert into public.partner_attributions(referred_user_id,referrer_id,recruiter_id)
  values(auth.uid(),ref,recruiter) on conflict(referred_user_id) do nothing;
 return exists(select 1 from public.partner_attributions where referred_user_id=auth.uid() and referrer_id=ref);
end $$;

create or replace function public.partner_wallet_summary_v1() returns jsonb
language plpgsql security definer set search_path='' as $$
declare row_value record;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 perform public.my_referral_code_v1();
 select p.referral_code,pp.tier,pp.valid_until,
  coalesce(sum(l.amount_piasters) filter(where l.bucket='cash'),0)::bigint cash_piasters,
  coalesce(sum(l.amount_piasters) filter(where l.bucket='credit' and l.expires_at>clock_timestamp()),0)::bigint credit_piasters,
  (select count(*) from public.partner_attributions a where a.referrer_id=auth.uid() and a.valid_until>clock_timestamp())::integer referrals
 into row_value from public.profiles p join public.partner_profiles pp on pp.user_id=p.id
 left join public.partner_wallet_ledger l on l.user_id=p.id where p.id=auth.uid()
 group by p.referral_code,pp.tier,pp.valid_until;
 return jsonb_build_object('referral_code',row_value.referral_code,'tier',row_value.tier,'valid_until',row_value.valid_until,
  'cash_piasters',row_value.cash_piasters,'credit_piasters',row_value.credit_piasters,'referrals',row_value.referrals);
end $$;

create or replace function private.accrue_partner_commission_v1() returns trigger
language plpgsql security definer set search_path='' as $$
declare a public.partner_attributions; p public.partner_profiles; fee bigint; rate integer; direct_amount bigint; override_amount bigint;
 cash_amount bigint; credit_amount bigint;
begin
 if new.order_status<>'completed' or new.payment_status<>'paid' or new.handover_recorded_at is null
  or old.order_status='completed' then return new; end if;
 fee:=greatest(0,coalesce(new.seller_commission_piasters,0));
 if fee=0 then return new; end if;
 select * into a from public.partner_attributions where referred_user_id in (new.buyer_id,new.seller_id)
  and valid_until>clock_timestamp() order by created_at limit 1;
 if not found then return new; end if;
 select * into p from public.partner_profiles where user_id=a.referrer_id and valid_until>clock_timestamp();
 if not found then return new; end if;
 rate:=case p.tier when 'diamond' then 3000 when 'gold' then 2200 else 1500 end;
 if exists(select 1 from public.profiles where id=a.referrer_id and last_fomo_checkin_on=timezone('UTC',clock_timestamp())::date) then rate:=least(3200,rate+200); end if;
 direct_amount:=floor(fee*rate/10000.0)::bigint;
 if direct_amount>0 then
  cash_amount:=ceil(direct_amount/2.0)::bigint; credit_amount:=floor(direct_amount/2.0)::bigint;
  if cash_amount>0 then insert into public.partner_wallet_ledger(user_id,order_id,level,bucket,amount_piasters)
   values(a.referrer_id,new.id,1,'cash',cash_amount) on conflict do nothing; end if;
  if credit_amount>0 then insert into public.partner_wallet_ledger(user_id,order_id,level,bucket,amount_piasters,expires_at)
   values(a.referrer_id,new.id,1,'credit',credit_amount,clock_timestamp()+interval '60 days') on conflict do nothing; end if;
 end if;
 if a.recruiter_id is not null then
  select * into p from public.partner_profiles where user_id=a.recruiter_id and valid_until>clock_timestamp();
  if found then
   override_amount:=floor(fee*(case p.tier when 'diamond' then 1000 when 'gold' then 850 else 700 end)/10000.0)::bigint;
   if override_amount>0 then
    cash_amount:=ceil(override_amount/2.0)::bigint; credit_amount:=floor(override_amount/2.0)::bigint;
    if cash_amount>0 then insert into public.partner_wallet_ledger(user_id,order_id,level,bucket,amount_piasters)
     values(a.recruiter_id,new.id,2,'cash',cash_amount) on conflict do nothing; end if;
    if credit_amount>0 then insert into public.partner_wallet_ledger(user_id,order_id,level,bucket,amount_piasters,expires_at)
     values(a.recruiter_id,new.id,2,'credit',credit_amount,clock_timestamp()+interval '60 days') on conflict do nothing; end if;
   end if;
  end if;
 end if;
 return new;
end $$;
drop trigger if exists orders_accrue_partner_commission on public.orders;
create trigger orders_accrue_partner_commission after update of order_status,payment_status,handover_recorded_at on public.orders
 for each row execute function private.accrue_partner_commission_v1();
revoke all on function private.accrue_partner_commission_v1() from public,anon,authenticated;
revoke all on function public.my_referral_code_v1(),public.apply_referral_code_v1(text),public.partner_wallet_summary_v1() from public,anon;
grant execute on function public.my_referral_code_v1(),public.apply_referral_code_v1(text),public.partner_wallet_summary_v1() to authenticated;

create or replace function public.market_reputation_by_handle_v1(p_handle text) returns jsonb
language sql stable security definer set search_path='' as $$
 select public.market_reputation_v1(p.id)||jsonb_build_object(
  'handle',p.handle,'completed_deals',p.completed_deals,'fomo_streak',p.fomo_streak,
  'partner_rank',coalesce(pp.tier,''))
 from public.profiles p left join public.partner_profiles pp on pp.user_id=p.id
 where lower(p.handle)=lower(regexp_replace(trim(p_handle),'^@','')) limit 1
$$;
revoke all on function public.market_reputation_by_handle_v1(text) from public;
grant execute on function public.market_reputation_by_handle_v1(text) to anon,authenticated;

-- Venue discovery and check-in store only the computed distance, never the
-- visitor's raw coordinates. Browser geolocation remains a user-initiated flow.
create table if not exists public.ambient_venues(
 id uuid primary key default gen_random_uuid(),
 merchant_id uuid not null references public.merchant_accounts(id) on delete cascade,
 venue_code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),
 name text not null check(length(btrim(name)) between 2 and 100),
 category text not null check(category in ('cafe','barbershop','pharmacy','retail','restaurant')),
 city text not null check(length(btrim(city)) between 2 and 80),
 latitude double precision not null check(latitude between -90 and 90),
 longitude double precision not null check(longitude between -180 and 180),
 radius_m integer not null default 150 check(radius_m between 25 and 1000),
 active boolean not null default true,
 created_at timestamptz not null default clock_timestamp()
);
create index if not exists ambient_venues_active_city on public.ambient_venues(city,category) where active;
alter table public.ambient_venues enable row level security;
revoke all on public.ambient_venues from public,anon,authenticated;
grant select on public.ambient_venues to anon,authenticated;
create or replace function private.is_merchant_owner_v1(p_merchant uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.merchant_accounts m where m.id=p_merchant and m.owner_id=auth.uid() and m.status='active')
$$;
create or replace function private.is_merchant_active_v1(p_merchant uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.merchant_accounts m where m.id=p_merchant and m.status='active')
$$;
revoke all on function private.is_merchant_owner_v1(uuid) from public,anon,authenticated;
revoke all on function private.is_merchant_active_v1(uuid) from public,anon,authenticated;
grant execute on function private.is_merchant_owner_v1(uuid) to authenticated;
grant execute on function private.is_merchant_active_v1(uuid) to anon,authenticated;
drop policy if exists ambient_venues_public_read on public.ambient_venues;
create policy ambient_venues_public_read on public.ambient_venues for select to anon,authenticated
 using(active and private.is_merchant_active_v1(merchant_id));
drop policy if exists ambient_venues_merchant_write on public.ambient_venues;
create policy ambient_venues_merchant_write on public.ambient_venues for all to authenticated
 using(private.is_merchant_owner_v1(merchant_id)) with check(private.is_merchant_owner_v1(merchant_id));

create table if not exists public.ambient_checkins(
 id uuid primary key default gen_random_uuid(),
 venue_id uuid not null references public.ambient_venues(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 distance_m integer not null check(distance_m>=0),
 checked_in_at timestamptz not null default clock_timestamp(),
 check(distance_m<=1000)
);
create unique index if not exists ambient_checkins_daily_unique on public.ambient_checkins(venue_id,user_id,((checked_in_at at time zone 'UTC')::date));
alter table public.ambient_checkins enable row level security;
revoke all on public.ambient_checkins from public,anon,authenticated;
grant select on public.ambient_checkins to authenticated;
drop policy if exists ambient_checkins_owner_read on public.ambient_checkins;
create policy ambient_checkins_owner_read on public.ambient_checkins for select to authenticated using(user_id=auth.uid());
create or replace function public.ambient_checkin_v1(p_venue uuid,p_lat double precision,p_lng double precision) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.ambient_venues; distance integer; result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'Invalid location' using errcode='22023'; end if;
 select * into v from public.ambient_venues where id=p_venue and active for share;
 if not found then raise exception 'Venue unavailable'; end if;
 distance:=round(6371000*2*asin(sqrt(least(1,power(sin(radians(p_lat-v.latitude)/2),2)+cos(radians(v.latitude))*cos(radians(p_lat))*power(sin(radians(p_lng-v.longitude)/2),2)))))::integer;
 if distance>v.radius_m then raise exception 'You are outside this venue area' using errcode='42501'; end if;
 insert into public.ambient_checkins(venue_id,user_id,distance_m) values(v.id,auth.uid(),distance)
  on conflict(venue_id,user_id,((checked_in_at at time zone 'UTC')::date)) do update set distance_m=excluded.distance_m,checked_in_at=clock_timestamp()
  returning id into result;
 return jsonb_build_object('checkin_id',result,'venue',v.name,'distance_m',distance,'checked_in_at',clock_timestamp());
end $$;
create or replace function public.ambient_qr_checkin_v1(p_code text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.ambient_venues; result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_code is null or p_code !~ '^[A-Z0-9]{12}$' then raise exception 'Invalid venue code' using errcode='22023'; end if;
 select * into v from public.ambient_venues where venue_code=p_code and active for share;
 if not found then raise exception 'Venue unavailable'; end if;
 insert into public.ambient_checkins(venue_id,user_id,distance_m) values(v.id,auth.uid(),0)
  on conflict(venue_id,user_id,((checked_in_at at time zone 'UTC')::date)) do update set distance_m=0,checked_in_at=clock_timestamp()
  returning id into result;
 return jsonb_build_object('checkin_id',result,'venue',v.name,'distance_m',0,'checked_in_at',clock_timestamp());
end $$;
create or replace function public.ambient_city_progress_v1(p_city text) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('city',trim(p_city),
  'venues',count(distinct v.id)::integer,
  'users',count(distinct c.user_id)::integer)
 from public.ambient_venues v left join public.ambient_checkins c on c.venue_id=v.id
  and c.checked_in_at>clock_timestamp()-interval '30 days'
 where v.active and lower(v.city)=lower(trim(p_city))
$$;
revoke all on function public.ambient_checkin_v1(uuid,double precision,double precision) from public,anon;
grant execute on function public.ambient_checkin_v1(uuid,double precision,double precision) to authenticated;
revoke all on function public.ambient_qr_checkin_v1(text) from public,anon;
grant execute on function public.ambient_qr_checkin_v1(text) to authenticated;
revoke all on function public.ambient_city_progress_v1(text) from public;
grant execute on function public.ambient_city_progress_v1(text) to anon,authenticated;

-- Inventory rows power the merchant-side POS view. Prices remain in the
-- existing local currency until a trusted FX source is connected.
create table if not exists public.pos_inventory(
 id uuid primary key default gen_random_uuid(),
 merchant_id uuid not null references public.merchant_accounts(id) on delete cascade,
 sku text not null check(length(btrim(sku)) between 1 and 80),
 barcode text,
 title text not null check(length(btrim(title)) between 2 and 160),
 price_piasters bigint not null check(price_piasters>0),
 quantity integer not null default 0 check(quantity>=0),
 currency text not null default 'EGP' check(currency in ('EGP','SAR')),
 updated_at timestamptz not null default clock_timestamp(),
 unique(merchant_id,sku), unique(merchant_id,barcode)
);
alter table public.pos_inventory enable row level security;
revoke all on public.pos_inventory from public,anon,authenticated;
grant select,insert,update,delete on public.pos_inventory to authenticated;
drop policy if exists pos_inventory_owner_all on public.pos_inventory;
create policy pos_inventory_owner_all on public.pos_inventory for all to authenticated
 using(private.is_merchant_owner_v1(merchant_id)) with check(private.is_merchant_owner_v1(merchant_id));

commit;
