begin;

alter table public.listings
 add column if not exists boost_budget_minor bigint not null default 0,
 add column if not exists boost_budget_currency text not null default 'EGP';
alter table public.orders
 add column if not exists trade_in_credit_id uuid,
 add column if not exists trade_in_credit_piasters bigint not null default 0;
alter table public.orders drop constraint if exists orders_total_v4;
alter table public.orders drop constraint if exists orders_total_v5;
alter table public.orders add constraint orders_total_v5 check(
 addon_total_piasters>=0 and promo_discount_piasters>=0 and trade_in_credit_piasters>=0 and
 buyer_total_due_piasters=device_price_piasters+buyer_commission_piasters+
 inspection_fee_piasters+addon_total_piasters-promo_discount_piasters-trade_in_credit_piasters
);

create table if not exists public.order_addons(
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.orders(id) on delete cascade,
 addon_code text not null,
 price_minor bigint not null check(price_minor>=0),
 currency text not null check(currency in ('EGP','SAR','AED','USD')),
 status text not null default 'accepted',
 created_at timestamptz not null default clock_timestamp()
);
create unique index if not exists order_addons_order_code_unique on public.order_addons(order_id,addon_code);
alter table public.order_addons enable row level security;
revoke all on public.order_addons from public,anon,authenticated;

create table if not exists public.trade_in_credits(
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null unique references public.buyer_requests(id) on delete cascade,
 buyer_id uuid not null references auth.users(id) on delete cascade,
 merchant_id uuid not null references public.merchant_accounts(id) on delete cascade,
 amount_piasters bigint not null check(amount_piasters between 1 and 100000000000),
 currency text not null check(currency in ('EGP','SAR')),
 status text not null default 'available' check(status in ('available','redeemed','revoked')),
 order_id uuid references public.orders(id) on delete set null,
 created_at timestamptz not null default clock_timestamp(),
 redeemed_at timestamptz
);
create index if not exists trade_in_credits_buyer_idx on public.trade_in_credits(buyer_id,created_at desc);
alter table public.trade_in_credits enable row level security;
revoke all on public.trade_in_credits from public,anon,authenticated;
grant select on public.trade_in_credits to authenticated;
create or replace function public.trade_in_credit_store_owner_v1(p_merchant_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.merchant_accounts where id=p_merchant_id and owner_id=auth.uid())
$$;
revoke all on function public.trade_in_credit_store_owner_v1(uuid) from public,anon;
grant execute on function public.trade_in_credit_store_owner_v1(uuid) to authenticated;
drop policy if exists trade_in_credits_participant_read on public.trade_in_credits;
create policy trade_in_credits_participant_read on public.trade_in_credits for select to authenticated
 using(buyer_id=auth.uid() or public.trade_in_credit_store_owner_v1(merchant_id));

create or replace function public.create_buyer_request_v1(p_title text,p_category text,p_city text,p_max_price_piasters bigint,p_currency text default 'EGP')
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; ttl interval;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if length(btrim(coalesce(p_title,''))) not between 3 and 120 or length(coalesce(p_category,'')) not between 2 and 40
  or length(btrim(coalesce(p_city,''))) not between 2 and 80 or p_max_price_piasters not between 100 and 100000000000
  or p_currency not in ('EGP','SAR') then raise exception 'Invalid buyer request' using errcode='22023'; end if;
 ttl:=case when position('trade in' in lower(p_title))>0 or position('استبدال' in p_title)>0 or position('مبادلة' in p_title)>0
  then interval '7 days' else interval '5 minutes' end;
 insert into public.buyer_requests(buyer_id,title,category,city,max_price_piasters,currency,expires_at)
  values(auth.uid(),btrim(p_title),btrim(p_category),btrim(p_city),p_max_price_piasters,p_currency,clock_timestamp()+ttl) returning id into result;
 return result;
end $$;
revoke all on function public.create_buyer_request_v1(text,text,text,bigint,text) from public,anon;
grant execute on function public.create_buyer_request_v1(text,text,text,bigint,text) to authenticated;

create or replace function public.issue_trade_in_credit_v1(p_request uuid,p_amount_piasters bigint)
returns uuid language plpgsql security definer set search_path='' as $$
declare req public.buyer_requests; merchant uuid; credit uuid;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_amount_piasters not between 1 and 100000000000 then raise exception 'Invalid credit amount' using errcode='22023'; end if;
 select id into merchant from public.merchant_accounts where owner_id=auth.uid() and status='active' limit 1;
 if merchant is null then raise exception 'Active merchant required' using errcode='42501'; end if;
 select * into req from public.buyer_requests where id=p_request for update;
 if not found or req.status<>'open' or req.expires_at<=clock_timestamp() or req.buyer_id=auth.uid()
  or (position('trade in' in lower(req.title))=0 and position('استبدال' in req.title)=0 and position('مبادلة' in req.title)=0) then
  raise exception 'Open trade-in request required' using errcode='55000';
 end if;
 if exists(select 1 from public.trade_in_credits where request_id=req.id) then
  raise exception 'This request already has a confirmed trade-in credit' using errcode='55000';
 end if;
 insert into public.trade_in_credits(request_id,buyer_id,merchant_id,amount_piasters,currency)
  values(req.id,req.buyer_id,merchant,p_amount_piasters,req.currency) returning id into credit;
 return credit;
end $$;
revoke all on function public.issue_trade_in_credit_v1(uuid,bigint) from public,anon;
grant execute on function public.issue_trade_in_credit_v1(uuid,bigint) to authenticated;

create or replace function public.quote_checkout_v5(
 p_listing_id uuid,p_code text default '',p_care_kit boolean default false,
 p_protection boolean default true,p_trade_in_credit_id uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare base jsonb; listing public.listings; credit public.trade_in_credits; protection bigint:=0; discount bigint:=0; total bigint; seller_net bigint;
begin
 base:=private.quote_checkout_v4(p_listing_id,p_code,p_care_kit);
 total:=coalesce((base->>'total_piasters')::bigint,0);
 select * into listing from public.listings where id=p_listing_id;
 if not found then raise exception 'Listing unavailable' using errcode='55000'; end if;
 if p_protection then protection:=case listing.currency when 'SAR' then 1200 when 'EGP' then 3500 else 0 end; end if;
 if p_protection and protection=0 then raise exception 'Protection is unavailable for this currency' using errcode='22023'; end if;
 if p_trade_in_credit_id is not null then
  select * into credit from public.trade_in_credits where id=p_trade_in_credit_id and buyer_id=auth.uid() and status='available';
  if not found or listing.merchant_id is distinct from credit.merchant_id or listing.currency is distinct from credit.currency then
   raise exception 'Trade-in credit does not match this store or currency' using errcode='22023';
  end if;
  discount:=credit.amount_piasters;
  seller_net:=listing.price_piasters-round(listing.price_piasters::numeric*case when listing.seller_type='certified_hub' then 450 else 700 end/10000)::bigint;
  if discount>total+protection-1 or discount>seller_net then raise exception 'Trade-in credit exceeds this order total' using errcode='22023'; end if;
 end if;
 return base||jsonb_build_object('protection_piasters',protection,'trade_in_credit_piasters',discount,
  'total_piasters',total+protection-discount);
end $$;
revoke all on function public.quote_checkout_v5(uuid,text,boolean,boolean,uuid) from public,anon;
grant execute on function public.quote_checkout_v5(uuid,text,boolean,boolean,uuid) to authenticated;

create or replace function public.checkout_v5(
 p_listing_id uuid,p_request_id uuid,p_code text default '',p_care_kit boolean default false,
 p_protection boolean default true,p_trade_in_credit_id uuid default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare order_key uuid; o public.orders; credit public.trade_in_credits; listing public.listings; protection bigint:=0;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_protection then
  select * into listing from public.listings where id=p_listing_id and status='active' and not is_sample;
  if not found then raise exception 'Listing unavailable' using errcode='55000'; end if;
  protection:=case listing.currency when 'SAR' then 1200 when 'EGP' then 3500 else 0 end;
  if protection=0 then raise exception 'Protection is unavailable for this currency' using errcode='22023'; end if;
 end if;
 if p_trade_in_credit_id is not null then
  select * into credit from public.trade_in_credits where id=p_trade_in_credit_id and buyer_id=auth.uid() for update;
  if not found then raise exception 'Trade-in credit unavailable' using errcode='55000'; end if;
 end if;
 order_key:=private.checkout_v4(p_listing_id,p_request_id,p_code,p_care_kit);
 select * into o from public.orders where id=order_key and buyer_id=auth.uid() for update;
 if not found then raise exception 'Order unavailable' using errcode='55000'; end if;
 if protection>0 and not exists(select 1 from public.order_addons where order_id=o.id and addon_code='buyer_protection_otp') then
  insert into public.order_addons(order_id,addon_code,price_minor,currency,status)
   values(o.id,'buyer_protection_otp',protection,listing.currency,'accepted');
  update public.orders set addon_total_piasters=addon_total_piasters+protection,
   buyer_total_due_piasters=buyer_total_due_piasters+protection where id=o.id returning * into o;
 end if;
 if p_trade_in_credit_id is not null then
  if credit.status='redeemed' then
   if credit.order_id is distinct from o.id then raise exception 'Trade-in credit has already been used' using errcode='55000'; end if;
  elsif credit.status<>'available' or o.trade_in_credit_id is not null or o.listing_id<>p_listing_id then
   raise exception 'Trade-in credit is unavailable' using errcode='55000';
  else
   select * into listing from public.listings where id=o.listing_id;
   if listing.merchant_id is distinct from credit.merchant_id or listing.currency is distinct from credit.currency
    or credit.amount_piasters>o.seller_receivable_piasters or credit.amount_piasters>=o.buyer_total_due_piasters then
    raise exception 'Trade-in credit does not match this order' using errcode='22023';
   end if;
   update public.orders set trade_in_credit_id=credit.id,trade_in_credit_piasters=credit.amount_piasters,
    seller_receivable_piasters=seller_receivable_piasters-credit.amount_piasters,
    buyer_total_due_piasters=buyer_total_due_piasters-credit.amount_piasters where id=o.id;
   update public.trade_in_credits set status='redeemed',order_id=o.id,redeemed_at=clock_timestamp() where id=credit.id;
  end if;
 end if;
 return order_key;
end $$;
revoke all on function public.checkout_v5(uuid,uuid,text,boolean,boolean,uuid) from public,anon;
grant execute on function public.checkout_v5(uuid,uuid,text,boolean,boolean,uuid) to authenticated;

commit;
