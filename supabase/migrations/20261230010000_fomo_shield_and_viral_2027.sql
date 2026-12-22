begin;

-- Fomo Shield stores processor authorization references only. Card funds remain
-- with the configured provider until a verified delivery capture is requested.
alter table public.orders
 add column if not exists fomo_shield_state text not null default 'not_started',
 add column if not exists authorized_hold_at timestamptz,
 add column if not exists shipment_deadline_at timestamptz,
 add column if not exists imei_verification_url text,
 add column if not exists pre_auth_intent_id text,
 add column if not exists oto_tracking_id text;
do $$ begin
 if not exists(select 1 from pg_constraint where conname='orders_fomo_shield_state_check') then
  alter table public.orders add constraint orders_fomo_shield_state_check
   check(fomo_shield_state in ('not_started','pending','authorized_hold','shipment_verified','in_transit','captured','voided','failed'));
 end if;
end $$;
alter table public.merchant_accounts add column if not exists stripe_connect_account_id text;

create table if not exists private.fomo_shield_holds(
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null unique references public.orders(id) on delete restrict,
 buyer_id uuid not null references auth.users(id) on delete restrict,
 seller_id uuid not null references auth.users(id) on delete restrict,
 provider text not null check(provider in ('stripe','paymob','tap','sandbox')),
 provider_reference text,
 provider_account_id text,
 amount_minor bigint not null check(amount_minor>0),
 currency text not null check(currency in ('EGP','SAR')),
 state text not null default 'pending' check(state in
  ('pending','authorized_hold','shipment_verified','in_transit','capture_pending','captured','void_pending','voided','expired','failed')),
 idempotency_key uuid not null,
 shipment_video_path text,
 imei_last4 text,
 carrier_tracking_id text,
 delivery_otp_hash text,
 delivery_otp_attempts smallint not null default 0,
 delivery_otp_ciphertext text,
 delivery_otp_iv text,
 delivery_otp_tag text,
 authorized_at timestamptz,
 shipment_deadline_at timestamptz,
 shipped_at timestamptz,
 captured_at timestamptz,
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 unique(buyer_id,idempotency_key),
 unique(provider,provider_reference),
 check(delivery_otp_hash is null or delivery_otp_hash ~ '^[0-9a-f]{64}$'),
 check((delivery_otp_ciphertext is null and delivery_otp_iv is null and delivery_otp_tag is null)
    or (delivery_otp_ciphertext is not null and delivery_otp_iv is not null and delivery_otp_tag is not null))
);
create index if not exists fomo_shield_hold_expiry_idx on private.fomo_shield_holds(shipment_deadline_at)
 where state in ('authorized_hold','shipment_verified');
alter table private.fomo_shield_holds add column if not exists delivery_otp_attempts smallint not null default 0;
alter table private.fomo_shield_holds enable row level security;
revoke all on private.fomo_shield_holds from public,anon,authenticated;
grant select on private.fomo_shield_holds to service_role;

create table if not exists private.fomo_shield_webhook_events(
 provider text not null check(provider in ('stripe','paymob','tap','carrier')),
 event_id text not null,
 received_at timestamptz not null default clock_timestamp(),
 primary key(provider,event_id)
);
alter table private.fomo_shield_webhook_events enable row level security;
revoke all on private.fomo_shield_webhook_events from public,anon,authenticated;

-- Shipment evidence is stored in a private Supabase Storage bucket. The test
-- database has no Storage schema, so create it only when Supabase provides it.
do $$ begin
 if to_regclass('storage.buckets') is not null then
  execute $q$insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
    values('fomo-shield-evidence','fomo-shield-evidence',false,20971520,array['video/mp4','video/webm','video/quicktime'])
    on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types$q$;
 end if;
end $$;

create or replace function public.fomo_shield_start_hold_v1(p_order uuid,p_provider text,p_idempotency uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.orders; h private.fomo_shield_holds;
begin
 if auth.uid() is null or p_idempotency is null or p_provider not in ('stripe','paymob','tap','sandbox') then
  raise exception 'Invalid authorization request' using errcode='22023';
 end if;
 select * into o from public.orders where id=p_order for update;
 if not found or o.buyer_id<>auth.uid() or o.order_status<>'awaiting_payment'
  or o.payment_status in ('paid','authorized_hold') or o.seller_id=auth.uid() then
  raise exception 'Order is not eligible for authorization' using errcode='42501';
 end if;
 insert into private.fomo_shield_holds(order_id,buyer_id,seller_id,provider,amount_minor,currency,idempotency_key)
  values(o.id,o.buyer_id,o.seller_id,p_provider,o.buyer_total_due_piasters,
   coalesce((select currency from public.listings where id=o.listing_id),'EGP'),p_idempotency)
  on conflict(order_id) do nothing;
 select * into h from private.fomo_shield_holds where order_id=o.id for update;
 if h.buyer_id<>auth.uid() or h.provider<>p_provider then raise exception 'Hold already started with another provider'; end if;
 update public.orders set fomo_shield_state='pending',updated_at=clock_timestamp() where id=o.id and fomo_shield_state='not_started';
 return jsonb_build_object('hold_id',h.id,'order_id',h.order_id,'amount_minor',h.amount_minor,
  'currency',h.currency,'provider',h.provider,'state',h.state,'provider_reference',h.provider_reference);
end $$;

create or replace function public.fomo_shield_mark_authorized_v1(p_order uuid,p_reference text,p_account text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare h private.fomo_shield_holds;
begin
 if current_setting('request.jwt.claim.role',true)<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 if coalesce(p_reference,'')='' or length(p_reference)>200 then raise exception 'Invalid provider reference' using errcode='22023'; end if;
 select * into h from private.fomo_shield_holds where order_id=p_order for update;
 if not found then raise exception 'Hold unavailable'; end if;
 if h.state='authorized_hold' and h.provider_reference=p_reference then return true; end if;
 if h.state<>'pending' then raise exception 'Hold is not pending'; end if;
 update private.fomo_shield_holds set state='authorized_hold',provider_reference=p_reference,
  provider_account_id=coalesce(p_account,provider_account_id),authorized_at=clock_timestamp(),
  shipment_deadline_at=clock_timestamp()+interval '24 hours',updated_at=clock_timestamp() where id=h.id;
 update public.orders set fomo_shield_state='authorized_hold',payment_status='authorized_hold',
  authorized_hold_at=clock_timestamp(),shipment_deadline_at=clock_timestamp()+interval '24 hours',
  pre_auth_intent_id=p_reference,updated_at=clock_timestamp() where id=p_order;
 return true;
end $$;

create or replace function public.fomo_shield_store_shipment_v1(
 p_order uuid,p_video_path text,p_imei_last4 text,p_otp_hash text,p_otp_ciphertext text,p_otp_iv text,p_otp_tag text
) returns boolean language plpgsql security definer set search_path='' as $$
declare h private.fomo_shield_holds;
begin
 if current_setting('request.jwt.claim.role',true)<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 if p_video_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm|mov)$'
  or p_imei_last4 !~ '^[0-9]{4}$' or p_otp_hash !~ '^[0-9a-f]{64}$'
  or p_otp_ciphertext is null or p_otp_iv is null or p_otp_tag is null then raise exception 'Invalid evidence payload' using errcode='22023'; end if;
 select * into h from private.fomo_shield_holds where order_id=p_order for update;
 if not found or h.state<>'authorized_hold' or h.shipment_deadline_at<=clock_timestamp() then raise exception 'Authorization expired or shipment is not eligible'; end if;
 update private.fomo_shield_holds set state='shipment_verified',shipment_video_path=p_video_path,imei_last4=p_imei_last4,
  delivery_otp_hash=p_otp_hash,delivery_otp_ciphertext=p_otp_ciphertext,delivery_otp_iv=p_otp_iv,delivery_otp_tag=p_otp_tag,
  shipped_at=clock_timestamp(),updated_at=clock_timestamp() where id=h.id;
 update public.orders set fomo_shield_state='shipment_verified',imei_verification_url=p_video_path,
  updated_at=clock_timestamp() where id=p_order;
 return true;
end $$;

create or replace function public.fomo_shield_buyer_otp_v1(p_order uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare h private.fomo_shield_holds;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into h from private.fomo_shield_holds where order_id=p_order and buyer_id=auth.uid() and state='in_transit';
 if not found then raise exception 'Buyer delivery code is not available'; end if;
 return jsonb_build_object('ciphertext',h.delivery_otp_ciphertext,'iv',h.delivery_otp_iv,'tag',h.delivery_otp_tag,
  'state',h.state,'shipment_deadline_at',h.shipment_deadline_at);
end $$;

-- Evidence review is not carrier confirmation. A signed carrier webhook must
-- report shipment before the delivery code becomes available or can be used.
create or replace function public.fomo_shield_mark_in_transit_v1(p_order uuid,p_reference text,p_tracking_id text)
returns boolean language plpgsql security definer set search_path='' as $$
declare h private.fomo_shield_holds;
begin
 if current_setting('request.jwt.claim.role',true)<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 if coalesce(p_tracking_id,'')='' or length(p_tracking_id)>200 then raise exception 'Invalid tracking reference' using errcode='22023'; end if;
 select * into h from private.fomo_shield_holds where order_id=p_order for update;
 if not found or h.provider_reference is distinct from p_reference then raise exception 'Shipment authorization reference mismatch'; end if;
 if h.state='in_transit' and h.carrier_tracking_id=p_tracking_id then return true; end if;
 if h.state<>'shipment_verified' or h.shipment_deadline_at<=clock_timestamp() then raise exception 'Verified shipment is unavailable or expired'; end if;
 update private.fomo_shield_holds set state='in_transit',carrier_tracking_id=p_tracking_id,updated_at=clock_timestamp() where id=h.id;
 update public.orders set fomo_shield_state='in_transit',oto_tracking_id=p_tracking_id,updated_at=clock_timestamp() where id=p_order;
 return true;
end $$;

create or replace function public.fomo_shield_carrier_shipped_v1(p_event_id text,p_order uuid,p_reference text,p_tracking_id text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare h private.fomo_shield_holds; inserted integer;
begin
 if current_setting('request.jwt.claim.role',true)<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 if coalesce(p_event_id,'')='' or length(p_event_id)>200 then raise exception 'Invalid carrier event' using errcode='22023'; end if;
 insert into private.fomo_shield_webhook_events(provider,event_id) values('carrier',p_event_id) on conflict do nothing;
 get diagnostics inserted=row_count;
 if inserted=0 then return jsonb_build_object('received',true,'duplicate',true); end if;
 perform public.fomo_shield_mark_in_transit_v1(p_order,p_reference,p_tracking_id);
 return jsonb_build_object('received',true,'duplicate',false);
end $$;

create or replace function public.fomo_shield_check_delivery_v1(p_order uuid,p_otp_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare h private.fomo_shield_holds;
begin
 if current_setting('request.jwt.claim.role',true)<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 select * into h from private.fomo_shield_holds where order_id=p_order and state in ('in_transit','capture_pending') for update;
 if not found then raise exception 'Delivery code unavailable'; end if;
 if h.state='capture_pending' and h.delivery_otp_hash=p_otp_hash then
  return jsonb_build_object('matched',true,'provider',h.provider,'provider_reference',h.provider_reference,
   'provider_account_id',h.provider_account_id,'amount_minor',h.amount_minor,'currency',h.currency);
 end if;
 if h.state<>'in_transit' then return jsonb_build_object('matched',false,'locked',true); end if;
 if h.delivery_otp_attempts>=5 then return jsonb_build_object('matched',false,'locked',true); end if;
 if h.delivery_otp_hash is distinct from p_otp_hash then
  update private.fomo_shield_holds set delivery_otp_attempts=delivery_otp_attempts+1,updated_at=clock_timestamp() where id=h.id;
  return jsonb_build_object('matched',false,'locked',h.delivery_otp_attempts+1>=5,'attempts',h.delivery_otp_attempts+1);
 end if;
 update private.fomo_shield_holds set state='capture_pending',updated_at=clock_timestamp() where id=h.id;
 return jsonb_build_object('matched',true,'provider',h.provider,'provider_reference',h.provider_reference,
  'provider_account_id',h.provider_account_id,'amount_minor',h.amount_minor,'currency',h.currency);
end $$;

create or replace function public.fomo_shield_record_capture_v1(p_order uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare h private.fomo_shield_holds; o public.orders;
begin
 if current_setting('request.jwt.claim.role',true)<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 select * into h from private.fomo_shield_holds where order_id=p_order for update;
 if not found then raise exception 'Hold unavailable'; end if;
 if h.state='captured' then return true; end if;
 if h.state<>'capture_pending' then raise exception 'Hold is not ready to capture'; end if;
 update private.fomo_shield_holds set state='captured',captured_at=clock_timestamp(),updated_at=clock_timestamp() where id=h.id;
 update public.orders set payment_status='paid',order_status='completed',fomo_shield_state='captured',
  handover_recorded_at=clock_timestamp(),updated_at=clock_timestamp() where id=p_order returning * into o;
 update public.profiles set completed_deals=completed_deals+1 where id in (o.buyer_id,o.seller_id);
 return true;
end $$;

create or replace function public.fomo_shield_list_expired_v1()
returns table(order_id uuid,provider text,provider_reference text,provider_account_id text)
language sql security definer set search_path='' as $$
 select h.order_id,h.provider,h.provider_reference,h.provider_account_id from private.fomo_shield_holds h
 where current_setting('request.jwt.claim.role',true)='service_role' and h.state in ('authorized_hold','shipment_verified')
  and h.shipment_deadline_at<=clock_timestamp() order by h.shipment_deadline_at limit 100
$$;
create or replace function public.fomo_shield_mark_voided_v1(p_order uuid,p_failed boolean default false)
returns boolean language plpgsql security definer set search_path='' as $$
declare h private.fomo_shield_holds;
begin
 if current_setting('request.jwt.claim.role',true)<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 select * into h from private.fomo_shield_holds where order_id=p_order for update;
 if not found then return false; end if;
 if h.state='voided' or h.state='expired' then return true; end if;
 if h.state not in ('authorized_hold','shipment_verified') then raise exception 'Hold cannot be voided'; end if;
 update private.fomo_shield_holds set state=case when p_failed then 'failed' else 'voided' end,
  updated_at=clock_timestamp() where id=h.id;
 update public.orders set payment_status=case when p_failed then 'not_configured' else 'payment_expired' end,
  fomo_shield_state=case when p_failed then 'failed' else 'voided' end,
  shipment_deadline_at=null,updated_at=clock_timestamp() where id=p_order;
 return true;
end $$;
revoke all on function public.fomo_shield_start_hold_v1(uuid,text,uuid),public.fomo_shield_mark_authorized_v1(uuid,text,text),
 public.fomo_shield_store_shipment_v1(uuid,text,text,text,text,text,text),public.fomo_shield_buyer_otp_v1(uuid),
 public.fomo_shield_mark_in_transit_v1(uuid,text,text),public.fomo_shield_carrier_shipped_v1(text,uuid,text,text),
 public.fomo_shield_check_delivery_v1(uuid,text),public.fomo_shield_record_capture_v1(uuid),
 public.fomo_shield_list_expired_v1(),public.fomo_shield_mark_voided_v1(uuid,boolean) from public,anon,authenticated;
grant execute on function public.fomo_shield_start_hold_v1(uuid,text,uuid),public.fomo_shield_buyer_otp_v1(uuid) to authenticated;
grant execute on function public.fomo_shield_mark_authorized_v1(uuid,text,text),
 public.fomo_shield_store_shipment_v1(uuid,text,text,text,text,text,text),public.fomo_shield_mark_in_transit_v1(uuid,text,text),
 public.fomo_shield_carrier_shipped_v1(text,uuid,text,text),public.fomo_shield_check_delivery_v1(uuid,text),
 public.fomo_shield_record_capture_v1(uuid),public.fomo_shield_list_expired_v1(),
 public.fomo_shield_mark_voided_v1(uuid,boolean) to service_role;

-- Seller-authorized squad deal: the seller chooses a 15–25% markdown and at
-- least three units before invitations can be shared.
create table if not exists public.squad_deals(
 id uuid primary key default gen_random_uuid(),
 listing_id uuid not null references public.listings(id) on delete restrict,
 seller_id uuid not null references auth.users(id) on delete restrict,
 share_code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
 discount_percent smallint not null check(discount_percent between 15 and 25),
 status text not null default 'open' check(status in ('open','unlocked','expired','sold_out')),
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default clock_timestamp()+interval '15 minutes',
 unlocked_at timestamptz,
 check(expires_at>created_at)
);
create unique index if not exists squad_deals_one_open_listing_idx on public.squad_deals(listing_id) where status in ('open','unlocked');
create table if not exists public.squad_deal_members(
 deal_id uuid not null references public.squad_deals(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 joined_at timestamptz not null default clock_timestamp(),
 primary key(deal_id,user_id)
);
alter table public.squad_deals enable row level security; alter table public.squad_deal_members enable row level security;
revoke all on public.squad_deals,public.squad_deal_members from public,anon,authenticated;
grant select on public.squad_deals,public.squad_deal_members to authenticated;
drop policy if exists squad_deals_active_read on public.squad_deals;
create policy squad_deals_active_read on public.squad_deals for select to authenticated using(status in ('open','unlocked') and expires_at>statement_timestamp());
drop policy if exists squad_members_participant_read on public.squad_deal_members;
create policy squad_members_participant_read on public.squad_deal_members for select to authenticated using(user_id=auth.uid());
create table if not exists private.squad_checkout_requests(
 user_id uuid not null references auth.users(id) on delete restrict,
 request_id uuid not null,
 deal_id uuid not null references public.squad_deals(id) on delete restrict,
 order_id uuid not null references public.orders(id) on delete restrict,
 primary key(user_id,request_id), unique(user_id,deal_id)
);
alter table private.squad_checkout_requests enable row level security;
revoke all on private.squad_checkout_requests from public,anon,authenticated;

create or replace function public.squad_deal_create_v1(p_listing uuid,p_discount smallint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare l public.listings; d public.squad_deals; result_count integer;
begin
 if auth.uid() is null or p_discount not between 15 and 25 then raise exception 'Invalid squad deal' using errcode='22023'; end if;
 select * into l from public.listings where id=p_listing and owner_id=auth.uid() and status='active' and not is_sample for update;
 if not found or l.quantity<3 then raise exception 'Seller must have three active units'; end if;
 insert into public.squad_deals(listing_id,seller_id,discount_percent) values(l.id,auth.uid(),p_discount) returning * into d;
 select count(*)::integer into result_count from public.squad_deal_members where deal_id=d.id;
 return jsonb_build_object('id',d.id,'share_code',d.share_code,'discount_percent',d.discount_percent,
  'members',result_count,'status',d.status,'expires_at',d.expires_at);
end $$;
create or replace function public.squad_deal_join_v1(p_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.squad_deals; l public.listings; result_count integer;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into d from public.squad_deals where share_code=upper(trim(coalesce(p_code,''))) for update;
 if not found or d.expires_at<=clock_timestamp() or d.status not in ('open','unlocked') or d.seller_id=auth.uid() then raise exception 'Squad invite unavailable'; end if;
 select * into l from public.listings where id=d.listing_id and status='active' and not is_sample for update;
 if not found then update public.squad_deals set status='sold_out' where id=d.id; raise exception 'Item unavailable'; end if;
 insert into public.squad_deal_members(deal_id,user_id) values(d.id,auth.uid()) on conflict do nothing;
 select count(*)::integer into result_count from public.squad_deal_members where deal_id=d.id;
 if result_count>=3 and d.status='open' then
  update public.squad_deals set status='unlocked',unlocked_at=clock_timestamp() where id=d.id returning * into d;
 end if;
 return jsonb_build_object('id',d.id,'listing_id',d.listing_id,'share_code',d.share_code,
  'discount_percent',d.discount_percent,'members',result_count,'status',d.status,'expires_at',d.expires_at,
  'discounted_price_piasters',case when d.status='unlocked' then floor(l.price_piasters*(100-d.discount_percent)/100.0)::bigint else null end);
end $$;
create or replace function public.squad_deal_snapshot_v1(p_deal uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d public.squad_deals; l public.listings; n integer;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into d from public.squad_deals where id=p_deal and status in ('open','unlocked') and expires_at>clock_timestamp();
 if not found or not exists(select 1 from public.squad_deal_members where deal_id=d.id and user_id=auth.uid()) then raise exception 'Squad unavailable'; end if;
 select * into l from public.listings where id=d.listing_id;
 select count(*)::integer into n from public.squad_deal_members where deal_id=d.id;
 return jsonb_build_object('id',d.id,'listing_id',d.listing_id,'share_code',d.share_code,
  'discount_percent',d.discount_percent,'members',n,'status',d.status,'expires_at',d.expires_at,
  'discounted_price_piasters',case when d.status='unlocked' then floor(l.price_piasters*(100-d.discount_percent)/100.0)::bigint else null end);
end $$;
create or replace function public.squad_deal_checkout_v1(p_deal uuid,p_request uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare d public.squad_deals; l public.listings; result uuid; price bigint; prior uuid; active_members integer;
begin
 if auth.uid() is null or p_request is null then raise exception 'Authentication required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p_request::text,0));
 select order_id into prior from private.squad_checkout_requests where user_id=auth.uid() and request_id=p_request;
 if prior is not null then return prior; end if;
 select * into d from public.squad_deals where id=p_deal for update;
 if not found or d.status<>'unlocked' or d.expires_at<=clock_timestamp()
  or not exists(select 1 from public.squad_deal_members where deal_id=d.id and user_id=auth.uid()) then raise exception 'Squad deal is not unlocked'; end if;
 select * into l from public.listings where id=d.listing_id and status='active' and not is_sample for update;
 if not found or l.quantity<1 then update public.squad_deals set status='sold_out' where id=d.id; raise exception 'Item unavailable'; end if;
 select count(*)::integer into active_members from public.squad_deal_members where deal_id=d.id;
 if active_members<3 then raise exception 'Three participants are required'; end if;
 price:=floor(l.price_piasters*(100-d.discount_percent)/100.0)::bigint;
 result:=private.create_order_for_listing(l.id,auth.uid(),null,price,'basic');
 update public.listings set quantity=greatest(0,quantity-1),status=case when quantity>1 then 'active' else 'reserved' end where id=l.id;
 if l.quantity<=1 then update public.squad_deals set status='sold_out' where id=d.id; end if;
 insert into private.squad_checkout_requests(user_id,request_id,deal_id,order_id) values(auth.uid(),p_request,d.id,result);
 return result;
end $$;
revoke all on function public.squad_deal_create_v1(uuid,smallint),public.squad_deal_join_v1(text),public.squad_deal_snapshot_v1(uuid),public.squad_deal_checkout_v1(uuid,uuid) from public,anon;
grant execute on function public.squad_deal_create_v1(uuid,smallint),public.squad_deal_join_v1(text),public.squad_deal_snapshot_v1(uuid),public.squad_deal_checkout_v1(uuid,uuid) to authenticated;

-- Closed-loop credit conversion is a separate ledger and cannot cash out.
create table if not exists public.fomo_credit_conversions(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 cash_amount_piasters bigint not null check(cash_amount_piasters>0),
 credit_amount_piasters bigint not null check(credit_amount_piasters>=cash_amount_piasters),
 expires_at timestamptz not null default clock_timestamp()+interval '60 days',
 created_at timestamptz not null default clock_timestamp()
);
alter table public.fomo_credit_conversions enable row level security;
revoke all on public.fomo_credit_conversions from public,anon,authenticated;
grant select on public.fomo_credit_conversions to authenticated;
drop policy if exists fomo_credit_conversion_owner_read on public.fomo_credit_conversions;
create policy fomo_credit_conversion_owner_read on public.fomo_credit_conversions for select to authenticated using(user_id=auth.uid());
create or replace function public.convert_partner_cash_to_fomo_v1()
returns jsonb language plpgsql security definer set search_path='' as $$
declare cash bigint; already bigint; bonus bigint; record_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('fomo-credit:'||auth.uid()::text,0));
 select coalesce((select sum(amount_piasters) from public.partner_wallet_ledger where user_id=auth.uid() and bucket='cash'),0)+
  coalesce((select sum(amount_piasters) from public.field_team_commission_ledger where rep_user_id=auth.uid() and bucket='cash'),0)
  into cash;
 select coalesce(sum(cash_amount_piasters),0) into already from public.fomo_credit_conversions where user_id=auth.uid();
 cash:=cash-already;
 if cash<=0 then raise exception 'No available cash balance to convert' using errcode='22023'; end if;
 bonus:=floor(cash*1.10)::bigint;
 insert into public.fomo_credit_conversions(user_id,cash_amount_piasters,credit_amount_piasters)
  values(auth.uid(),cash,bonus) returning id into record_id;
 return jsonb_build_object('id',record_id,'cash_converted_piasters',cash,'credit_awarded_piasters',bonus,
  'bonus_piasters',bonus-cash,'expires_at',clock_timestamp()+interval '60 days');
end $$;
revoke all on function public.convert_partner_cash_to_fomo_v1() from public,anon;
grant execute on function public.convert_partner_cash_to_fomo_v1() to authenticated;

-- Seven-day neighborhood mayor ranking from verified check-ins and completed
-- orders. Current mayor receives one redeemable coffee entitlement per term.
create table if not exists public.neighborhood_activity(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 neighborhood text not null check(length(btrim(neighborhood)) between 2 and 80),
 activity text not null check(activity in ('checkin','completed_order')),
 reference_id uuid not null,
 points smallint not null check(points between 1 and 10),
 created_at timestamptz not null default clock_timestamp(),
 unique(user_id,activity,reference_id)
);
create index if not exists neighborhood_activity_window_idx on public.neighborhood_activity(neighborhood,created_at desc);
alter table public.neighborhood_activity enable row level security;
revoke all on public.neighborhood_activity from public,anon,authenticated;
create table if not exists public.neighborhood_mayors(
 neighborhood text primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 points integer not null check(points>=0),
 valid_from timestamptz not null default clock_timestamp(),
 valid_until timestamptz not null default clock_timestamp()+interval '7 days',
 coffee_voucher_code text not null unique,
 redeemed_at timestamptz,
 redeemed_by_merchant_id uuid references public.merchant_accounts(id) on delete set null
);
alter table public.neighborhood_mayors enable row level security;
revoke all on public.neighborhood_mayors from public,anon,authenticated;
drop policy if exists neighborhood_mayor_public_read on public.neighborhood_mayors;
create table if not exists public.neighborhood_mayor_vouchers(
 id uuid primary key default gen_random_uuid(),
 neighborhood text not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 voucher_date date not null default current_date,
 code text not null unique,
 redeemed_at timestamptz,
 redeemed_by_merchant_id uuid references public.merchant_accounts(id) on delete set null,
 created_at timestamptz not null default clock_timestamp(),
 unique(neighborhood,user_id,voucher_date)
);
alter table public.neighborhood_mayor_vouchers enable row level security;
revoke all on public.neighborhood_mayor_vouchers from public,anon,authenticated;
create or replace function private.award_neighborhood_points_v1(p_user uuid,p_city text,p_activity text,p_reference uuid,p_points smallint)
returns void language plpgsql security definer set search_path='' as $$
begin
 if length(btrim(coalesce(p_city,''))) not between 2 and 80 or p_activity not in ('checkin','completed_order') or p_points not between 1 and 10 then return; end if;
 insert into public.neighborhood_activity(user_id,neighborhood,activity,reference_id,points)
  values(p_user,btrim(p_city),p_activity,p_reference,p_points) on conflict(user_id,activity,reference_id) do nothing;
end $$;
create or replace function private.award_neighborhood_checkin_v1() returns trigger language plpgsql security definer set search_path='' as $$
declare area text;
begin
 select city into area from public.ambient_venues where id=new.venue_id;
 perform private.award_neighborhood_points_v1(new.user_id,area,'checkin'::text,new.id,1::smallint);
 return new;
end $$;
drop trigger if exists ambient_checkin_award_mayor on public.ambient_checkins;
create trigger ambient_checkin_award_mayor after insert on public.ambient_checkins for each row execute function private.award_neighborhood_checkin_v1();
create or replace function private.award_neighborhood_order_v1() returns trigger language plpgsql security definer set search_path='' as $$
declare area text;
begin
 if new.order_status<>'completed' or new.payment_status<>'paid' or new.handover_recorded_at is null or old.order_status='completed' then return new; end if;
 select city into area from public.listings where id=new.listing_id;
 perform private.award_neighborhood_points_v1(new.buyer_id,area,'completed_order'::text,new.id,5::smallint);
 return new;
end $$;
drop trigger if exists orders_award_neighborhood_mayor on public.orders;
create trigger orders_award_neighborhood_mayor after update of order_status,payment_status,handover_recorded_at on public.orders
 for each row execute function private.award_neighborhood_order_v1();

create or replace function public.neighborhood_leaderboard_v1(p_neighborhood text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare area text:=btrim(coalesce(p_neighborhood,'')); leader uuid; score integer; mayor public.neighborhood_mayors; voucher text; voucher_redeemed boolean:=false;
begin
 if auth.uid() is null or length(area) not between 2 and 80 then raise exception 'Authentication and neighborhood required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('mayor:'||lower(area),0));
 select a.user_id,sum(a.points)::integer into leader,score from public.neighborhood_activity a
  where lower(a.neighborhood)=lower(area) and a.created_at>clock_timestamp()-interval '7 days'
  group by a.user_id order by sum(a.points) desc,min(a.created_at),a.user_id limit 1;
 select * into mayor from public.neighborhood_mayors where lower(neighborhood)=lower(area) for update;
 if leader is not null and (not found or mayor.valid_until<=clock_timestamp()) then
  insert into public.neighborhood_mayors(neighborhood,user_id,points,valid_from,valid_until,coffee_voucher_code)
   values(area,leader,score,clock_timestamp(),clock_timestamp()+interval '7 days',
    'MAYOR-'||upper(substr(md5(area||leader::text||clock_timestamp()::date::text),1,12)))
   on conflict(neighborhood) do update set user_id=excluded.user_id,points=excluded.points,
    valid_from=excluded.valid_from,valid_until=excluded.valid_until,coffee_voucher_code=excluded.coffee_voucher_code,
    redeemed_at=null,redeemed_by_merchant_id=null returning * into mayor;
 end if;
 if mayor.valid_until>clock_timestamp() and mayor.user_id=auth.uid() then
  insert into public.neighborhood_mayor_vouchers(neighborhood,user_id,voucher_date,code)
   values(mayor.neighborhood,mayor.user_id,current_date,'COFFEE-'||upper(substr(md5(area||mayor.user_id::text||current_date::text),1,12)))
   on conflict(neighborhood,user_id,voucher_date) do nothing;
  select v.code,v.redeemed_at is not null into voucher,voucher_redeemed from public.neighborhood_mayor_vouchers v
   where lower(v.neighborhood)=lower(area) and v.user_id=auth.uid() and v.voucher_date=current_date;
 end if;
 return jsonb_build_object('neighborhood',area,'mayor',case when mayor.valid_until>clock_timestamp() then jsonb_build_object(
  'user_id',mayor.user_id,'display_name',(select display_name from public.profiles where id=mayor.user_id),
  'avatar_url',(select avatar_url from public.profiles where id=mayor.user_id),'points',mayor.points,
  'valid_until',mayor.valid_until,'coffee_voucher_code',voucher,
  'voucher_redeemed',voucher_redeemed) else null end,
  'leaders',coalesce((select jsonb_agg(row_to_json(x)) from (
   select a.user_id,p.display_name,p.avatar_url,sum(a.points)::integer points,
    row_number() over(order by sum(a.points) desc,min(a.created_at),a.user_id)::integer rank
   from public.neighborhood_activity a join public.profiles p on p.id=a.user_id
   where lower(a.neighborhood)=lower(area) and a.created_at>clock_timestamp()-interval '7 days'
   group by a.user_id,p.display_name,p.avatar_url order by points desc,a.user_id limit 10) x),'[]'::jsonb));
end $$;
create or replace function public.redeem_mayor_coffee_voucher_v1(p_code text,p_customer uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare updated integer;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 update public.neighborhood_mayor_vouchers v set redeemed_at=clock_timestamp(),
  redeemed_by_merchant_id=m.id from public.merchant_accounts m
 where v.code=upper(trim(coalesce(p_code,''))) and v.user_id=p_customer and v.voucher_date=current_date
  and v.redeemed_at is null and m.owner_id=auth.uid() and m.status='active'
  and exists(select 1 from public.neighborhood_mayors n where lower(n.neighborhood)=lower(v.neighborhood)
   and n.user_id=v.user_id and n.valid_until>clock_timestamp())
  and exists(select 1 from public.ambient_venues av where av.merchant_id=m.id and av.category='cafe'
   and lower(av.city)=lower(v.neighborhood));
 get diagnostics updated=row_count;
 return updated=1;
end $$;
revoke all on function public.neighborhood_leaderboard_v1(text),public.redeem_mayor_coffee_voucher_v1(text,uuid) from public,anon;
grant execute on function public.neighborhood_leaderboard_v1(text),public.redeem_mayor_coffee_voucher_v1(text,uuid) to authenticated;
revoke all on function private.award_neighborhood_points_v1(uuid,text,text,uuid,smallint),
 private.award_neighborhood_checkin_v1(),private.award_neighborhood_order_v1() from public,anon,authenticated;

commit;
