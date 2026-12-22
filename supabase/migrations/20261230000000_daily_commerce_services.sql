/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
begin;

-- Daily commerce primitives extend the existing venue, order, and POS tables.
-- No client-provided coordinates, payment state, or merchant identity is trusted.
alter table public.pos_inventory
 add column if not exists usd_base_cents bigint check(usd_base_cents is null or usd_base_cents>0),
 add column if not exists usd_peg_enabled boolean not null default false,
 add column if not exists fx_rate_used numeric(18,8),
 add column if not exists fx_updated_at timestamptz,
 add column if not exists surplus_enabled boolean not null default false;

alter table public.orders add column if not exists handover_station text;

create table if not exists public.ambient_habits(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 venue_id uuid not null references public.ambient_venues(id) on delete cascade,
 kind text not null check(kind in ('coffee','barber','pharmacy')),
 title text not null check(length(btrim(title)) between 2 and 100),
 details jsonb not null default '{}'::jsonb check(jsonb_typeof(details)='object'),
 active boolean not null default true,
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 unique(user_id,venue_id,kind,title)
);
create index if not exists ambient_habits_user_idx on public.ambient_habits(user_id,updated_at desc);
alter table public.ambient_habits enable row level security;
revoke all on public.ambient_habits from public,anon,authenticated;
grant select on public.ambient_habits to authenticated;
drop policy if exists ambient_habits_owner_all on public.ambient_habits;
drop policy if exists ambient_habits_owner_read on public.ambient_habits;
create policy ambient_habits_owner_read on public.ambient_habits for select to authenticated using(user_id=auth.uid());

create table if not exists public.ambient_service_requests(
 id uuid primary key default gen_random_uuid(),
 habit_id uuid not null references public.ambient_habits(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete cascade,
 venue_id uuid not null references public.ambient_venues(id) on delete cascade,
 status text not null default 'requested' check(status in ('requested','accepted','completed','cancelled')),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp()
);
create index if not exists ambient_service_requests_venue_idx on public.ambient_service_requests(venue_id,status,created_at desc);
alter table public.ambient_service_requests enable row level security;
revoke all on public.ambient_service_requests from public,anon,authenticated;
grant select on public.ambient_service_requests to authenticated;
drop policy if exists ambient_service_requests_customer_read on public.ambient_service_requests;
create policy ambient_service_requests_customer_read on public.ambient_service_requests for select to authenticated using(user_id=auth.uid());

create or replace function public.ambient_save_habit_v1(p_venue uuid,p_kind text,p_title text,p_details jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_kind not in ('coffee','barber','pharmacy') or length(btrim(coalesce(p_title,''))) not between 2 and 100
  or p_details is null or jsonb_typeof(p_details)<>'object'
  or not exists(select 1 from public.ambient_venues v join public.ambient_checkins c on c.venue_id=v.id
    where v.id=p_venue and v.active and c.user_id=auth.uid() and c.checked_in_at>clock_timestamp()-interval '24 hours') then
  raise exception 'Invalid service habit' using errcode='22023';
 end if;
 insert into public.ambient_habits(user_id,venue_id,kind,title,details)
  values(auth.uid(),p_venue,p_kind,btrim(p_title),p_details)
  on conflict(user_id,venue_id,kind,title) do update set details=excluded.details,active=true,updated_at=clock_timestamp()
  returning id into result;
 return result;
end $$;

create or replace function public.ambient_repeat_habit_v1(p_habit uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare h public.ambient_habits; result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into h from public.ambient_habits where id=p_habit and user_id=auth.uid() and active for share;
 if not found or not exists(select 1 from public.ambient_venues where id=h.venue_id and active) then raise exception 'Habit unavailable' using errcode='42501'; end if;
 insert into public.ambient_service_requests(habit_id,user_id,venue_id) values(h.id,auth.uid(),h.venue_id) returning id into result;
 update public.ambient_habits set updated_at=clock_timestamp() where id=h.id;
 return result;
end $$;

create or replace function public.ambient_nearest_venue_v1(p_lat double precision,p_lng double precision)
returns table(id uuid,venue_code text,name text,category text,city text,radius_m integer,latitude double precision,longitude double precision,distance_m integer)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
  raise exception 'Invalid location' using errcode='22023';
 end if;
 return query
 select v.id,v.venue_code,v.name,v.category,v.city,v.radius_m,v.latitude,v.longitude,
  round(6371000*2*asin(sqrt(least(1,power(sin(radians(p_lat-v.latitude)/2),2)+
   cos(radians(v.latitude))*cos(radians(p_lat))*power(sin(radians(p_lng-v.longitude)/2),2)))))::integer
 from public.ambient_venues v join public.merchant_accounts m on m.id=v.merchant_id and m.status='active'
 where v.active order by 9 asc limit 1;
end $$;

create or replace function public.ambient_merchant_requests_v1()
returns table(id uuid,customer_name text,avatar_url text,venue_name text,kind text,title text,details jsonb,status text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select r.id,coalesce(nullif(p.display_name,''),'Fomo customer'),p.avatar_url,v.name,h.kind,h.title,h.details,r.status,r.created_at
 from public.ambient_service_requests r
 join public.ambient_habits h on h.id=r.habit_id
 join public.ambient_venues v on v.id=r.venue_id
 join public.merchant_accounts m on m.id=v.merchant_id
 join public.profiles p on p.id=r.user_id
 where m.owner_id=auth.uid() and m.status='active' and r.status in ('requested','accepted')
 order by r.created_at desc limit 100
$$;

create or replace function public.ambient_update_service_request_v1(p_request uuid,p_status text)
returns boolean language plpgsql security definer set search_path='' as $$
declare changed integer;
begin
 if auth.uid() is null or p_status not in ('accepted','completed','cancelled') then raise exception 'Invalid request update' using errcode='42501'; end if;
 update public.ambient_service_requests r set status=p_status,updated_at=clock_timestamp()
  from public.ambient_venues v,public.merchant_accounts m
  where r.id=p_request and r.venue_id=v.id and v.merchant_id=m.id and m.owner_id=auth.uid() and m.status='active'
   and ((p_status='accepted' and r.status='requested') or (p_status in ('completed','cancelled') and r.status in ('requested','accepted')));
 get diagnostics changed=row_count;
 return changed=1;
end $$;

create table if not exists public.ambient_split_bills(
 id uuid primary key default gen_random_uuid(),
 venue_id uuid not null references public.ambient_venues(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 share_code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
 total_piasters bigint not null check(total_piasters between 100 and 100000000000),
 currency text not null check(currency in ('EGP','SAR')),
 participant_count smallint not null check(participant_count between 2 and 20),
 status text not null default 'open' check(status in ('open','closed')),
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default clock_timestamp()+interval '24 hours'
);
create table if not exists public.ambient_split_bill_members(
 bill_id uuid not null references public.ambient_split_bills(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 joined_at timestamptz not null default clock_timestamp(),
 primary key(bill_id,user_id)
);
alter table public.ambient_split_bills enable row level security;
alter table public.ambient_split_bill_members enable row level security;
revoke all on public.ambient_split_bills,public.ambient_split_bill_members from public,anon,authenticated;
grant select on public.ambient_split_bills,public.ambient_split_bill_members to authenticated;
drop policy if exists ambient_split_bill_participant_read on public.ambient_split_bills;
create policy ambient_split_bill_participant_read on public.ambient_split_bills for select to authenticated
 using(owner_id=auth.uid() or exists(select 1 from public.ambient_split_bill_members m where m.bill_id=id and m.user_id=auth.uid()));
drop policy if exists ambient_split_member_own_read on public.ambient_split_bill_members;
create policy ambient_split_member_own_read on public.ambient_split_bill_members for select to authenticated using(user_id=auth.uid());

create or replace function public.ambient_create_split_bill_v1(p_venue uuid,p_total_piasters bigint,p_currency text,p_participants integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare bill public.ambient_split_bills; share text;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_total_piasters not between 100 and 100000000000 or p_currency not in ('EGP','SAR') or p_participants not between 2 and 20
  or not exists(select 1 from public.ambient_venues where id=p_venue and active) then raise exception 'Invalid split bill' using errcode='22023'; end if;
 insert into public.ambient_split_bills(venue_id,owner_id,total_piasters,currency,participant_count)
  values(p_venue,auth.uid(),p_total_piasters,p_currency,p_participants) returning * into bill;
 insert into public.ambient_split_bill_members(bill_id,user_id) values(bill.id,auth.uid());
 return jsonb_build_object('id',bill.id,'share_code',bill.share_code,'share_piasters',round((p_total_piasters::numeric/p_participants)::numeric,0),'currency',p_currency,'participant_count',p_participants);
end $$;

create or replace function public.ambient_join_split_bill_v1(p_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare bill public.ambient_split_bills; member_count integer;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into bill from public.ambient_split_bills where share_code=upper(btrim(coalesce(p_code,''))) and status='open' and expires_at>clock_timestamp() for update;
 if not found then raise exception 'Split link unavailable' using errcode='22023'; end if;
 insert into public.ambient_split_bill_members(bill_id,user_id) values(bill.id,auth.uid()) on conflict do nothing;
 select count(*) into member_count from public.ambient_split_bill_members where bill_id=bill.id;
 if member_count>=bill.participant_count then update public.ambient_split_bills set status='closed' where id=bill.id; end if;
 return jsonb_build_object('bill_id',bill.id,'total_piasters',bill.total_piasters,'currency',bill.currency,'participants',member_count,'participant_count',bill.participant_count,'each_piasters',round((bill.total_piasters::numeric/bill.participant_count)::numeric,0));
end $$;

-- Scheduled surplus availability is derived per venue's local civil time. A
-- listing is exactly 50% off from 22:30 until local midnight while stock lasts.
create or replace function public.ambient_surplus_feed_v1(p_city text)
returns table(venue_id uuid,venue_name text,city text,item_id uuid,title text,currency text,original_price_piasters bigint,drop_price_piasters bigint,quantity integer,starts_at timestamptz,live_now boolean)
language sql stable security definer set search_path='' as $$
 with source as (
  select v.id venue_id,v.name venue_name,v.city,p.id item_id,p.title,p.currency,p.price_piasters,p.quantity,
   case when lower(v.city) like '%riyadh%' or lower(v.city) like '%jeddah%' or lower(v.city) like '%saudi%' then 'Asia/Riyadh'
    when lower(v.city) like '%dubai%' or lower(v.city) like '%abu dhabi%' or lower(v.city) like '%emirates%' then 'Asia/Dubai'
    else 'Africa/Cairo' end zone_name
  from public.ambient_venues v join public.merchant_accounts m on m.id=v.merchant_id and m.status='active'
   join public.pos_inventory p on p.merchant_id=v.merchant_id
  where v.active and p.surplus_enabled and p.quantity>0 and lower(v.city)=lower(btrim(coalesce(p_city,'')))
 ), scheduled as (
  select source.*,
   (((statement_timestamp() at time zone zone_name)::date + time '22:30') at time zone zone_name) start_value,
   ((((statement_timestamp() at time zone zone_name)::date + interval '1 day')::date) at time zone zone_name) midnight_value
  from source
 )
 select venue_id,venue_name,city,item_id,title,currency,price_piasters,(price_piasters/2)::bigint,quantity,
  case when statement_timestamp()>=start_value and statement_timestamp()<midnight_value then start_value
   when start_value>statement_timestamp() then start_value else start_value+interval '1 day' end,
  statement_timestamp()>=start_value and statement_timestamp()<midnight_value
 from scheduled
$$;

create table if not exists public.ambient_surplus_requests(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 venue_id uuid not null references public.ambient_venues(id) on delete cascade,
 inventory_id uuid not null references public.pos_inventory(id) on delete restrict,
 agreed_price_piasters bigint not null check(agreed_price_piasters>0),
 status text not null default 'requested' check(status in ('requested','accepted','completed','cancelled')),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default clock_timestamp()+interval '30 minutes'
);
create index if not exists ambient_surplus_requests_venue_idx on public.ambient_surplus_requests(venue_id,status,created_at desc);
alter table public.ambient_surplus_requests enable row level security;
revoke all on public.ambient_surplus_requests from public,anon,authenticated;
grant select on public.ambient_surplus_requests to authenticated;
drop policy if exists ambient_surplus_customer_read on public.ambient_surplus_requests;
create policy ambient_surplus_customer_read on public.ambient_surplus_requests for select to authenticated using(user_id=auth.uid());

create or replace function public.ambient_request_surplus_v1(p_item uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare venue public.ambient_venues; item public.pos_inventory; zone_name text; local_now timestamp; result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select p.* into item from public.pos_inventory p where p.id=p_item and p.surplus_enabled and p.quantity>0 for share;
 if not found then raise exception 'Surplus item unavailable' using errcode='22023'; end if;
 select v.* into venue from public.ambient_venues v join public.merchant_accounts m on m.id=v.merchant_id and m.status='active'
  where v.merchant_id=item.merchant_id and v.active order by v.created_at limit 1;
 if not found then raise exception 'Venue unavailable' using errcode='22023'; end if;
 zone_name:=case when lower(venue.city) like '%riyadh%' or lower(venue.city) like '%jeddah%' or lower(venue.city) like '%saudi%' then 'Asia/Riyadh'
  when lower(venue.city) like '%dubai%' or lower(venue.city) like '%abu dhabi%' or lower(venue.city) like '%emirates%' then 'Asia/Dubai' else 'Africa/Cairo' end;
 local_now:=statement_timestamp() at time zone zone_name;
 if local_now::time<time '22:30' then raise exception 'Surplus drop is not live yet' using errcode='22023'; end if;
 insert into public.ambient_surplus_requests(user_id,venue_id,inventory_id,agreed_price_piasters)
  values(auth.uid(),venue.id,item.id,(item.price_piasters/2)::bigint) returning id into result;
 return result;
end $$;

create or replace function public.ambient_merchant_surplus_requests_v1()
returns table(id uuid,customer_name text,avatar_url text,venue_name text,title text,agreed_price_piasters bigint,currency text,status text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select r.id,coalesce(nullif(p.display_name,''),'Fomo customer'),p.avatar_url,v.name,i.title,r.agreed_price_piasters,i.currency,r.status,r.created_at
 from public.ambient_surplus_requests r join public.ambient_venues v on v.id=r.venue_id
 join public.merchant_accounts m on m.id=v.merchant_id join public.pos_inventory i on i.id=r.inventory_id
 join public.profiles p on p.id=r.user_id
 where m.owner_id=auth.uid() and m.status='active' and r.status in ('requested','accepted') and r.expires_at>statement_timestamp()
 order by r.created_at desc limit 100
$$;

create or replace function public.ambient_update_surplus_request_v1(p_request uuid,p_status text)
returns boolean language plpgsql security definer set search_path='' as $$
declare changed integer;
begin
 if auth.uid() is null or p_status not in ('accepted','completed','cancelled') then raise exception 'Invalid request update' using errcode='42501'; end if;
 update public.ambient_surplus_requests r set status=p_status,updated_at=clock_timestamp()
  from public.ambient_venues v,public.merchant_accounts m
  where r.id=p_request and r.venue_id=v.id and v.merchant_id=m.id and m.owner_id=auth.uid() and m.status='active'
   and r.expires_at>clock_timestamp() and ((p_status='accepted' and r.status='requested') or (p_status in ('completed','cancelled') and r.status in ('requested','accepted')));
 get diagnostics changed=row_count;
 return changed=1;
end $$;

create or replace function public.merchant_live_facewall_v1()
returns table(order_id uuid,customer_name text,avatar_url text,product_title text,amount_piasters bigint,currency text,station text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select o.id,coalesce(nullif(p.display_name,''),'Fomo customer'),p.avatar_url,l.title,o.device_price_piasters,l.currency,
  coalesce(nullif(o.handover_station,''),'Station '||row_number() over(order by o.created_at,o.id)::text),o.created_at
 from public.orders o join public.listings l on l.id=o.listing_id join public.profiles p on p.id=o.buyer_id
 where o.seller_id=auth.uid() and o.payment_status='paid' and o.order_status='handover_pending'
 order by o.created_at asc limit 40
$$;

create or replace function public.merchant_set_handover_station_v1(p_order uuid,p_station text)
returns boolean language plpgsql security definer set search_path='' as $$
declare changed integer;
begin
 if auth.uid() is null or length(btrim(coalesce(p_station,''))) not between 1 and 32 then raise exception 'Invalid station' using errcode='22023'; end if;
 update public.orders set handover_station=btrim(p_station),updated_at=clock_timestamp()
  where id=p_order and seller_id=auth.uid() and payment_status='paid' and order_status='handover_pending';
 get diagnostics changed=row_count;
 return changed=1;
end $$;

-- Keep the established buyer-request path as the B2B reverse-auction engine,
-- but bound the competition window to five minutes for new requests.
create or replace function public.create_buyer_request_v1(p_title text,p_category text,p_city text,p_max_price_piasters bigint,p_currency text default 'EGP')
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if length(btrim(coalesce(p_title,''))) not between 3 and 120 or length(coalesce(p_category,'')) not between 2 and 40
  or length(btrim(coalesce(p_city,''))) not between 2 and 80 or p_max_price_piasters not between 100 and 100000000000
  or p_currency not in ('EGP','SAR') then raise exception 'Invalid buyer request' using errcode='22023'; end if;
 insert into public.buyer_requests(buyer_id,title,category,city,max_price_piasters,currency,expires_at)
  values(auth.uid(),btrim(p_title),btrim(p_category),btrim(p_city),p_max_price_piasters,p_currency,clock_timestamp()+interval '5 minutes') returning id into result;
 return result;
end $$;

alter table public.buyer_request_offers add column if not exists video_duration_seconds smallint
 check(video_duration_seconds is null or video_duration_seconds between 1 and 15);
create or replace function public.offer_buyer_request_video_v1(p_request uuid,p_listing uuid,p_message text,p_video_duration_seconds integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare r public.buyer_requests; l public.listings; result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into r from public.buyer_requests where id=p_request for update;
 select * into l from public.listings where id=p_listing for share;
 if not found or r.status<>'open' or r.expires_at<=clock_timestamp() or r.buyer_id=auth.uid()
  or l.owner_id is distinct from auth.uid() or l.status<>'active' or l.is_sample or l.seller_type<>'merchant'
  or l.merchant_id is null or not exists(select 1 from public.merchant_accounts m where m.id=l.merchant_id and m.owner_id=auth.uid() and m.status='active')
  or not exists(select 1 from public.ambient_venues v where v.merchant_id=l.merchant_id and v.active and lower(v.city)=lower(r.city))
  or l.video_url is null or l.video_url !~ '^https://'
  or l.market_category<>r.category or l.currency<>r.currency or l.price_piasters>r.max_price_piasters
  or p_video_duration_seconds not between 1 and 15 or length(coalesce(p_message,''))>800 then
  raise exception 'Request or video offer unavailable' using errcode='42501'; end if;
 insert into public.buyer_request_offers(request_id,seller_id,listing_id,video_url,message,expires_at,video_duration_seconds)
  values(r.id,auth.uid(),l.id,l.video_url,btrim(coalesce(p_message,'')),clock_timestamp()+interval '5 minutes',p_video_duration_seconds)
  on conflict(request_id,seller_id,listing_id) do update set video_url=excluded.video_url,message=excluded.message,status='pending',
   expires_at=excluded.expires_at,video_duration_seconds=excluded.video_duration_seconds,created_at=clock_timestamp()
  returning id into result;
 return result;
end $$;

revoke all on function public.ambient_save_habit_v1(uuid,text,text,jsonb),public.ambient_repeat_habit_v1(uuid),
 public.ambient_nearest_venue_v1(double precision,double precision),
 public.ambient_merchant_requests_v1(),public.ambient_update_service_request_v1(uuid,text),
 public.ambient_request_surplus_v1(uuid),public.ambient_merchant_surplus_requests_v1(),public.ambient_update_surplus_request_v1(uuid,text),
 public.ambient_create_split_bill_v1(uuid,bigint,text,integer),public.ambient_join_split_bill_v1(text),
 public.ambient_surplus_feed_v1(text),public.merchant_live_facewall_v1(),public.merchant_set_handover_station_v1(uuid,text),
 public.create_buyer_request_v1(text,text,text,bigint,text),public.offer_buyer_request_video_v1(uuid,uuid,text,integer)
 from public,anon;
grant execute on function public.ambient_save_habit_v1(uuid,text,text,jsonb),public.ambient_repeat_habit_v1(uuid),
 public.ambient_nearest_venue_v1(double precision,double precision),
 public.ambient_create_split_bill_v1(uuid,bigint,text,integer),public.ambient_join_split_bill_v1(text),
 public.ambient_update_service_request_v1(uuid,text),public.merchant_set_handover_station_v1(uuid,text),
 public.ambient_request_surplus_v1(uuid),public.ambient_merchant_surplus_requests_v1(),public.ambient_update_surplus_request_v1(uuid,text),
 public.create_buyer_request_v1(text,text,text,bigint,text),public.offer_buyer_request_video_v1(uuid,uuid,text,integer)
 to authenticated;
grant execute on function public.ambient_merchant_requests_v1(),public.ambient_surplus_feed_v1(text),public.merchant_live_facewall_v1()
 to authenticated;

commit;
