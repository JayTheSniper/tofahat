-- Apply after the existing marketplace migrations. Financial and identity records
-- live outside the public application tables and are accessed by the server.
create schema if not exists private;
alter table public.listings add column if not exists listing_tier text not null default 'deal';
alter table public.listings add column if not exists boost_expires_at timestamptz;
alter table public.profiles add column if not exists verified_subscription_status text not null default 'inactive';
alter table public.profiles add column if not exists verified_expires_at timestamptz;
do $$ begin
 if not exists(select 1 from pg_constraint where conname='listings_fomo_tier_check' and conrelid='public.listings'::regclass) then
  alter table public.listings add constraint listings_fomo_tier_check check(listing_tier in ('deal','fomo_live','fomo_boost'));
 end if;
end $$;
create table if not exists private.fomo_billing_sessions(
 id uuid primary key, user_id uuid not null references auth.users(id), listing_id uuid references public.listings(id),
 kind text not null check(kind in ('boost','verified')), provider text not null,
 currency text not null, amount_minor bigint not null check(amount_minor>0),
 status text not null default 'pending', external_id text, subscription_id text,
 created_at timestamptz not null default now(), paid_at timestamptz
);
alter table private.fomo_billing_sessions add column if not exists last_checked_at timestamptz;
create index if not exists fomo_billing_user_idx on private.fomo_billing_sessions(user_id,created_at desc);
create table if not exists private.fomo_kyc_applications(
 id uuid primary key, user_id uuid not null references auth.users(id), document_path text not null,
 document_type text not null, status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(), reviewed_at timestamptz
);
create index if not exists fomo_kyc_user_idx on private.fomo_kyc_applications(user_id,created_at desc);
create table if not exists private.fomo_verified_subscriptions(
 user_id uuid primary key references auth.users(id), paid_until timestamptz not null,
 provider text not null, subscription_id text, updated_at timestamptz not null default now()
);
create table if not exists private.revenue_stream_ledger(
 id uuid primary key default gen_random_uuid(), source_kind text not null check(source_kind in ('sale','boost','verified')),
 source_id text not null, currency text not null, fee_minor bigint not null check(fee_minor>=0),
 treasury_minor bigint not null, reward_pool_minor bigint not null, reserve_minor bigint not null,
 created_at timestamptz not null default now(), unique(source_kind,source_id),
 check(treasury_minor+reward_pool_minor=fee_minor), check(reserve_minor between 0 and reward_pool_minor)
);
create table if not exists private.fomo_revenue_rewards(
 id uuid primary key default gen_random_uuid(), ledger_id uuid not null references private.revenue_stream_ledger(id),
 user_id uuid not null references auth.users(id), level smallint not null check(level in (1,2)),
 bucket text not null check(bucket in ('cash','credit')), amount_minor bigint not null check(amount_minor>0),
 expires_at timestamptz, created_at timestamptz not null default now(), unique(ledger_id,user_id,level,bucket)
);
create table if not exists private.fomo_cashout_requests(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 currency text not null, amount_minor bigint not null check(amount_minor>0), status text not null default 'requested',
 created_at timestamptz not null default now()
);
create table if not exists private.fomo_boost_alerts(
 id uuid primary key default gen_random_uuid(), listing_id uuid not null references public.listings(id),
 city text not null, created_at timestamptz not null default now(), unique(listing_id,created_at)
);
-- Existing listings retain their original auction behavior.

-- Apply the current brackets to newly completed sales. The existing order ledger
-- remains the source of withdrawable sale commissions.
create or replace function private.fomo_sale_revenue_v1() returns trigger
language plpgsql as $$
declare fee bigint; pool bigint; direct_id uuid; recruiter uuid; n integer; sale_currency text;
 direct_amount bigint:=0; override_amount bigint:=0; rate numeric; cash bigint; credit bigint;
begin
 if new.order_status<>'completed' or new.payment_status<>'paid' or
  new.handover_recorded_at is null or old.order_status='completed' then return new; end if;
 fee:=greatest(0,coalesce(new.seller_commission_piasters,0)); if fee=0 then return new; end if;
 if exists(select 1 from private.revenue_stream_ledger where source_kind='sale' and source_id=new.id::text) then return new; end if;
 pool:=floor(fee/2.0);
 select a.referrer_id,a.recruiter_id into direct_id,recruiter from public.partner_attributions a
  where a.referred_user_id in (new.buyer_id,new.seller_id) and a.valid_until>now()
  order by a.created_at limit 1;
 if direct_id is not null then
  select count(*)::integer into n from public.partner_attributions where referrer_id=direct_id and valid_until>now();
  rate:=case when n>30 then 30 when n>10 then 22 else 15 end;
  direct_amount:=floor(fee*rate/100);
  if recruiter is not null and recruiter<>direct_id then
   select count(*)::integer into n from public.partner_attributions where referrer_id=recruiter and valid_until>now();
   rate:=case when n>30 then 10 when n>10 then 8.5 else 7 end;
   override_amount:=floor(fee*rate/100);
  end if;
  delete from public.partner_wallet_ledger where order_id=new.id;
  cash:=ceil(direct_amount/2.0); credit:=floor(direct_amount/2.0);
  if cash>0 then insert into public.partner_wallet_ledger(user_id,order_id,level,bucket,amount_piasters)
   values(direct_id,new.id,1,'cash',cash) on conflict do nothing; end if;
  if credit>0 then insert into public.partner_wallet_ledger(user_id,order_id,level,bucket,amount_piasters,expires_at)
   values(direct_id,new.id,1,'credit',credit,now()+interval '60 days') on conflict do nothing; end if;
  cash:=ceil(override_amount/2.0); credit:=floor(override_amount/2.0);
  if cash>0 then insert into public.partner_wallet_ledger(user_id,order_id,level,bucket,amount_piasters)
   values(recruiter,new.id,2,'cash',cash) on conflict do nothing; end if;
  if credit>0 then insert into public.partner_wallet_ledger(user_id,order_id,level,bucket,amount_piasters,expires_at)
   values(recruiter,new.id,2,'credit',credit,now()+interval '60 days') on conflict do nothing; end if;
 end if;
 select coalesce(currency,'EGP') into sale_currency from public.listings where id=new.listing_id;
 insert into private.revenue_stream_ledger(source_kind,source_id,currency,fee_minor,treasury_minor,reward_pool_minor,reserve_minor)
  values('sale',new.id::text,coalesce(sale_currency,'EGP'),fee,fee-pool,pool,pool-direct_amount-override_amount);
 return new;
end $$;
drop trigger if exists zz_fomo_sale_revenue on public.orders;
create trigger zz_fomo_sale_revenue after update of order_status,payment_status,handover_recorded_at on public.orders
 for each row execute function private.fomo_sale_revenue_v1();

create table if not exists private.fomo_checkout_addresses(
 user_id uuid primary key references auth.users(id), address jsonb not null, updated_at timestamptz not null default now()
);
create table if not exists private.fomo_order_shipping(
 order_id uuid primary key references public.orders(id), address jsonb not null, parcel jsonb not null,
 provider text not null check(provider in ('bosta','oto')), quoted_minor bigint not null check(quoted_minor>=0),
 currency text not null, shipment_status text not null default 'quoted', carrier_reference text, tracking_number text,
 updated_at timestamptz not null default now()
);
