begin;

-- Delivery codes are short, single-order OTPs paired with the existing
-- 256-bit handover token. Reuse is safe after completion, not while pending.
drop index if exists public.orders_security_bag_code_unique;
create unique index if not exists orders_active_security_bag_code_unique on public.orders(security_bag_code)
 where security_bag_code is not null and order_status='handover_pending';

-- Field representatives are provisioned by an administrator. Browser clients
-- can only activate a store through the OTP-verified API route.
create table if not exists public.field_team_members(
 user_id uuid primary key references auth.users(id) on delete cascade,
 member_code text not null unique check(member_code ~ '^[a-z0-9][a-z0-9._-]{2,31}$'),
 active boolean not null default true,
 created_at timestamptz not null default clock_timestamp()
);
alter table public.field_team_members enable row level security;
revoke all on public.field_team_members from public,anon,authenticated;
grant select on public.field_team_members to authenticated;
drop policy if exists field_team_member_owner_read on public.field_team_members;
create policy field_team_member_owner_read on public.field_team_members for select to authenticated using(user_id=auth.uid());

create table if not exists public.field_store_activations(
 id uuid primary key default gen_random_uuid(),
 merchant_id uuid not null unique references public.merchant_accounts(id) on delete cascade,
 venue_id uuid not null unique references public.ambient_venues(id) on delete cascade,
 owner_user_id uuid not null references auth.users(id) on delete restrict,
 rep_user_id uuid not null references public.field_team_members(user_id) on delete restrict,
 agreement_version text not null,
 signed_by_user_id uuid not null references auth.users(id) on delete restrict,
 otp_verified_at timestamptz not null,
 activated_at timestamptz not null default clock_timestamp(),
 commission_started_at timestamptz,
 commission_valid_until timestamptz,
 gps_accuracy_m integer not null check(gps_accuracy_m between 0 and 1000),
 created_at timestamptz not null default clock_timestamp(),
 check(signed_by_user_id=owner_user_id),
 check(commission_valid_until is null or commission_valid_until>commission_started_at)
);
create index if not exists field_store_activations_rep_idx on public.field_store_activations(rep_user_id,activated_at desc);
alter table public.field_store_activations enable row level security;
revoke all on public.field_store_activations from public,anon,authenticated;
grant select on public.field_store_activations to authenticated;
drop policy if exists field_store_activation_participant_read on public.field_store_activations;
create policy field_store_activation_participant_read on public.field_store_activations for select to authenticated
 using(owner_user_id=auth.uid() or rep_user_id=auth.uid());

create table if not exists public.field_team_commission_ledger(
 id uuid primary key default gen_random_uuid(),
 activation_id uuid not null references public.field_store_activations(id) on delete restrict,
 rep_user_id uuid not null references public.field_team_members(user_id) on delete restrict,
 order_id uuid not null references public.orders(id) on delete restrict,
 bucket text not null check(bucket in ('cash','credit')),
 amount_piasters bigint not null check(amount_piasters>0),
 expires_at timestamptz,
 created_at timestamptz not null default clock_timestamp(),
 unique(order_id,rep_user_id,bucket),
 check((bucket='cash' and expires_at is null) or (bucket='credit' and expires_at is not null))
);
create index if not exists field_team_ledger_rep_idx on public.field_team_commission_ledger(rep_user_id,created_at desc);
alter table public.field_team_commission_ledger enable row level security;
revoke all on public.field_team_commission_ledger from public,anon,authenticated;
grant select on public.field_team_commission_ledger to authenticated;
drop policy if exists field_team_ledger_owner_read on public.field_team_commission_ledger;
create policy field_team_ledger_owner_read on public.field_team_commission_ledger for select to authenticated using(rep_user_id=auth.uid());

create or replace function public.activate_field_store_v1(
 p_owner uuid,p_member_code text,p_store_name text,p_city text,p_category text,
 p_latitude double precision,p_longitude double precision,p_accuracy integer,p_agreement_version text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare rep uuid; merchant uuid; venue uuid; venue_code_value text; activation public.field_store_activations;
begin
 if current_setting('request.jwt.claim.role',true)<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 if p_owner is null or p_member_code !~ '^[a-z0-9][a-z0-9._-]{2,31}$'
  or length(btrim(coalesce(p_store_name,''))) not between 2 and 100
  or length(btrim(coalesce(p_city,''))) not between 2 and 80
  or p_category not in ('cafe','barbershop','pharmacy','restaurant','retail')
  or p_latitude is null or p_latitude not between -90 and 90
  or p_longitude is null or p_longitude not between -180 and 180
  or p_accuracy is null or p_accuracy not between 1 and 1000
  or p_agreement_version is distinct from 'merchant-digital-v1' then
  raise exception 'Invalid activation details' using errcode='22023';
 end if;
 select user_id into rep from public.field_team_members where member_code=p_member_code and active for share;
 if rep is null then raise exception 'Team invitation unavailable' using errcode='22023'; end if;
 insert into public.merchant_accounts(owner_id,store_name,platform,status)
  values(p_owner,btrim(p_store_name),'custom','active')
  on conflict(owner_id) do update set store_name=excluded.store_name,status='active'
  returning id into merchant;
 select id,v.venue_code into venue,venue_code_value from public.ambient_venues v where v.merchant_id=merchant order by v.created_at limit 1 for update;
 if venue is null then
  insert into public.ambient_venues(merchant_id,name,category,city,latitude,longitude,radius_m,active)
   values(merchant,btrim(p_store_name),p_category,btrim(p_city),p_latitude,p_longitude,150,true)
   returning id,venue_code into venue,venue_code_value;
 end if;
 select * into activation from public.field_store_activations where merchant_id=merchant for update;
 if found then
  if activation.owner_user_id<>p_owner or activation.rep_user_id<>rep then raise exception 'Store already activated' using errcode='23505'; end if;
  return jsonb_build_object('activation_id',activation.id,'venue_code',venue_code_value,
   'activated_at',activation.activated_at,'commission_valid_until',activation.commission_valid_until,'already_active',true);
 end if;
 insert into public.field_store_activations(merchant_id,venue_id,owner_user_id,rep_user_id,agreement_version,
  signed_by_user_id,otp_verified_at,gps_accuracy_m)
  values(merchant,venue,p_owner,rep,p_agreement_version,p_owner,clock_timestamp(),p_accuracy)
  returning * into activation;
 return jsonb_build_object('activation_id',activation.id,'venue_code',venue_code_value,
  'activated_at',activation.activated_at,'commission_valid_until',activation.commission_valid_until,'already_active',false);
end $$;
revoke all on function public.activate_field_store_v1(uuid,text,text,text,text,double precision,double precision,integer,text) from public,anon,authenticated;
grant execute on function public.activate_field_store_v1(uuid,text,text,text,text,double precision,double precision,integer,text) to service_role;

-- The representative's 12-month earning window starts with the first completed,
-- paid and QR-confirmed transaction from the activated store.
create or replace function private.accrue_field_team_commission_v1() returns trigger
language plpgsql security definer set search_path='' as $$
declare activation public.field_store_activations; item_merchant uuid; tier_name text; fee bigint; rate integer;
 direct_amount bigint; cash_amount bigint; credit_amount bigint;
begin
 if new.order_status<>'completed' or new.payment_status<>'paid' or new.handover_recorded_at is null
  or old.order_status='completed' or new.listing_id is null then return new; end if;
 select l.merchant_id into item_merchant from public.listings l where l.id=new.listing_id;
 if item_merchant is null then return new; end if;
 select * into activation from public.field_store_activations where merchant_id=item_merchant for update;
 if not found then return new; end if;
 if activation.commission_started_at is null then
  update public.field_store_activations set commission_started_at=clock_timestamp(),
   commission_valid_until=clock_timestamp()+interval '12 months'
   where id=activation.id returning * into activation;
 end if;
 if activation.commission_valid_until<=clock_timestamp() then return new; end if;
 fee:=greatest(0,coalesce(new.seller_commission_piasters,0));
 if fee=0 then return new; end if;
 select tier into tier_name from public.partner_profiles where user_id=activation.rep_user_id and valid_until>clock_timestamp();
 rate:=case tier_name when 'diamond' then 3000 when 'gold' then 2200 else 1500 end;
 if exists(select 1 from public.profiles where id=activation.rep_user_id and last_fomo_checkin_on=timezone('UTC',clock_timestamp())::date)
  then rate:=least(3200,rate+200); end if;
 direct_amount:=floor(fee*rate/10000.0)::bigint;
 if direct_amount<=0 then return new; end if;
 cash_amount:=ceil(direct_amount/2.0)::bigint; credit_amount:=floor(direct_amount/2.0)::bigint;
 if cash_amount>0 then insert into public.field_team_commission_ledger(activation_id,rep_user_id,order_id,bucket,amount_piasters)
  values(activation.id,activation.rep_user_id,new.id,'cash',cash_amount) on conflict do nothing; end if;
 if credit_amount>0 then insert into public.field_team_commission_ledger(activation_id,rep_user_id,order_id,bucket,amount_piasters,expires_at)
  values(activation.id,activation.rep_user_id,new.id,'credit',credit_amount,clock_timestamp()+interval '60 days') on conflict do nothing; end if;
 return new;
end $$;
drop trigger if exists orders_accrue_field_team_commission on public.orders;
create trigger orders_accrue_field_team_commission after update of order_status,payment_status,handover_recorded_at on public.orders
 for each row execute function private.accrue_field_team_commission_v1();
revoke all on function private.accrue_field_team_commission_v1() from public,anon,authenticated;

create or replace function public.field_team_wallet_summary_v1() returns jsonb
language sql stable security definer set search_path='' as $$
 select case when auth.uid() is null then null else jsonb_build_object(
  'is_team_member',exists(select 1 from public.field_team_members m where m.user_id=auth.uid() and m.active),
  'stores',count(distinct a.id),
  'active_stores',count(distinct a.id) filter(where a.commission_valid_until is null or a.commission_valid_until>clock_timestamp()),
  'cash_piasters',coalesce((select sum(l.amount_piasters) from public.field_team_commission_ledger l
   where l.rep_user_id=auth.uid() and l.bucket='cash'),0),
  'credit_piasters',coalesce((select sum(l.amount_piasters) from public.field_team_commission_ledger l
   where l.rep_user_id=auth.uid() and l.bucket='credit' and l.expires_at>clock_timestamp()),0)
 ) end
 from public.field_store_activations a where a.rep_user_id=auth.uid()
$$;
revoke all on function public.field_team_wallet_summary_v1() from public,anon;
grant execute on function public.field_team_wallet_summary_v1() to authenticated;

-- Store-owner replies form a one-level review thread and cannot impersonate buyers.
alter table public.reviews add column if not exists media_urls text[] not null default '{}';
alter table public.reviews add column if not exists is_verified_qr_purchase boolean not null default false;
create table if not exists public.review_replies(
 id uuid primary key default gen_random_uuid(),
 review_id uuid not null references public.reviews(id) on delete cascade,
 responder_id uuid not null references auth.users(id) on delete restrict,
 body text not null check(length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp(),
 unique(review_id,responder_id)
);
create index if not exists review_replies_review_idx on public.review_replies(review_id,created_at);
alter table public.review_replies enable row level security;
revoke all on public.review_replies from public,anon,authenticated;
grant select on public.review_replies to anon,authenticated;
drop policy if exists review_replies_published_read on public.review_replies;
create policy review_replies_published_read on public.review_replies for select to anon,authenticated using(exists(
 select 1 from public.reviews r where r.id=review_id and r.verified_handover and r.moderation_status='published'));
create or replace function public.reply_to_handover_review_v1(p_review uuid,p_body text) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_review is null or length(btrim(coalesce(p_body,''))) not between 1 and 2000 then raise exception 'Invalid reply' using errcode='22023'; end if;
 insert into public.review_replies(review_id,responder_id,body)
 select r.id,r.reviewee_id,btrim(p_body) from public.reviews r
  where r.id=p_review and r.reviewee_id=auth.uid() and r.verified_handover and r.moderation_status='published'
 on conflict(review_id,responder_id) do update set body=excluded.body,created_at=clock_timestamp()
 returning id into result;
 if result is null then raise exception 'Review owner required' using errcode='42501'; end if;
 return result;
end $$;
revoke all on function public.reply_to_handover_review_v1(uuid,text) from public,anon;
grant execute on function public.reply_to_handover_review_v1(uuid,text) to authenticated;

create or replace function public.market_reputation_v1(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',p.display_name,'city',p.city,'avatar_url',p.avatar_url,
  'reviewers',s.people,'rating',s.average,'community_verified',s.positive>=20,
  'completed_deals',p.completed_deals,'partner_rank',coalesce(pp.tier,''),
  'reviews',coalesce((select jsonb_agg(x.item order by x.created_at desc) from (
   select r.created_at,jsonb_build_object('id',r.id,'rating',r.rating,'title',r.title,'body',r.body,'media_urls',r.media_urls,
    'is_verified_qr_purchase',r.is_verified_qr_purchase,'replies',coalesce((select jsonb_agg(jsonb_build_object(
     'id',rr.id,'body',rr.body,'created_at',rr.created_at) order by rr.created_at) from public.review_replies rr where rr.review_id=r.id),'[]'::jsonb)) item
   from public.reviews r where r.reviewee_id=p.id and r.reviewer_id<>p.id and r.verified_handover and r.moderation_status='published'
   order by r.created_at desc limit 20
  ) x),'[]'::jsonb))
 from public.profiles p left join public.partner_profiles pp on pp.user_id=p.id cross join lateral (
  select count(distinct reviewer_id)::integer people,round(avg(rating)::numeric,1) average,
   count(distinct reviewer_id) filter(where rating>=4)::integer positive
  from public.reviews where reviewee_id=p.id and reviewer_id<>p.id and verified_handover and moderation_status='published'
 ) s where p.id=p_id
$$;
revoke all on function public.market_reputation_v1(uuid) from public;
grant execute on function public.market_reputation_v1(uuid) to anon,authenticated;

-- Realtime is an optimization; pages also poll when it is unavailable.
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='field_team_commission_ledger') then
   alter publication supabase_realtime add table public.field_team_commission_ledger;
  end if;
 end if;
end $$;

commit;
