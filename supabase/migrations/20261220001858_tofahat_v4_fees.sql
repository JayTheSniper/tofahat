-- New orders use a seller commission of 7% / 4.5%, with no additional buyer commission.
-- Inspection is EGP 500, allocated to the engineer. Existing snapshots remain unchanged.
begin;
alter table public.inspection_financial_events
  drop constraint inspection_financial_events_engineer_amount_piasters_check,
  drop constraint inspection_financial_events_fee_quote_piasters_check,
  drop constraint inspection_financial_events_platform_amount_piasters_check;
alter table public.inspection_financial_events
  add constraint inspection_financial_events_v4_amounts check (
    (fee_quote_piasters=30000 and engineer_amount_piasters=25000 and platform_amount_piasters=5000) or
    (fee_quote_piasters=50000 and engineer_amount_piasters=45000 and platform_amount_piasters=5000) or
    (fee_quote_piasters=50000 and engineer_amount_piasters=50000 and platform_amount_piasters=0)
  );
CREATE OR REPLACE FUNCTION private.create_order_for_listing(p_listing_id uuid, p_buyer_id uuid, p_offer_id uuid, p_price_piasters bigint, p_tier text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_listing public.listings%rowtype;
  v_order_id uuid;
  v_seller_bps integer;
  v_buyer_bps integer;
  v_seller_fee bigint;
  v_buyer_fee bigint;
  v_inspection_fee bigint;
  v_engineer_fee bigint;
  v_expected_status text;
begin
  if auth.uid() is null or p_buyer_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_offer_id is null then
    if p_buyer_id <> auth.uid() then raise exception 'Invalid buyer identity' using errcode = '42501'; end if;
  elsif not exists (
    select 1 from public.offers o join public.listings l on l.id=o.listing_id
    where o.id=p_offer_id and o.listing_id=p_listing_id and o.buyer_id=p_buyer_id
      and o.amount_piasters=p_price_piasters and o.status='accepted' and l.owner_id=auth.uid()
  ) then raise exception 'Invalid accepted offer' using errcode = '42501'; end if;
  if p_tier not in ('basic','advanced') then
    raise exception 'Invalid inspection tier' using errcode = '22023';
  end if;

  v_expected_status := case when p_offer_id is null then 'active' else 'reserved' end;
  select * into v_listing from public.listings
  where id = p_listing_id and status = v_expected_status and is_sample = false
  for update;

  if not found then raise exception 'Listing is not available' using errcode = '55000'; end if;
  if v_listing.owner_id = p_buyer_id then raise exception 'Cannot buy your own listing' using errcode = '42501'; end if;

  v_seller_bps := case when v_listing.seller_type = 'certified_hub' then 450 else 700 end;
  v_buyer_bps := case when v_listing.seller_type = 'certified_hub' then 0 else 0 end;
  v_seller_fee := round(p_price_piasters::numeric * v_seller_bps / 10000)::bigint;
  v_buyer_fee := round(p_price_piasters::numeric * v_buyer_bps / 10000)::bigint;
  v_inspection_fee := 50000;
  v_engineer_fee := 50000;

  insert into public.orders(
    listing_id,offer_id,buyer_id,seller_id,device_price_piasters,seller_type,inspection_tier,
    seller_commission_bps,buyer_commission_bps,seller_commission_piasters,buyer_commission_piasters,
    inspection_fee_piasters,seller_receivable_piasters,buyer_total_due_piasters,
    engineer_payable_piasters,platform_inspection_revenue_piasters
  ) values (
    p_listing_id,p_offer_id,p_buyer_id,v_listing.owner_id,p_price_piasters,v_listing.seller_type,p_tier,
    v_seller_bps,v_buyer_bps,v_seller_fee,v_buyer_fee,v_inspection_fee,
    p_price_piasters-v_seller_fee,p_price_piasters+v_buyer_fee+v_inspection_fee,
    v_engineer_fee,0
  ) returning id into v_order_id;

  if p_offer_id is null then
    update public.listings set status = 'reserved' where id = p_listing_id;
  end if;
  insert into public.inspection_cases(order_id,tier) values (v_order_id,p_tier);
  return v_order_id;
end;
$function$
;
CREATE OR REPLACE FUNCTION private.complete_inspection(p_case_id uuid, p_checks jsonb, p_notes text DEFAULT ''::text, p_evidence_urls text[] DEFAULT '{}'::text[])
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_case public.inspection_cases%rowtype;
  v_pass boolean;
  v_result text;
  v_fee bigint;
  v_engineer bigint;
  v_platform bigint;
begin
  if auth.uid() is null or not (
    private.has_role(auth.uid(),'admin') or private.has_role(auth.uid(),'inspector')
  ) then raise exception 'Inspector role required' using errcode = '42501'; end if;

  if jsonb_typeof(p_checks) <> 'object' or (select count(*) from jsonb_object_keys(p_checks)) <> 7 then
    raise exception 'Exactly seven boolean checks are required' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_each(p_checks) e
    where e.key not in ('device_identity','activation_lock','display_touch','battery_health','camera_audio','buttons_connectivity','body_liquid_damage')
       or jsonb_typeof(e.value) <> 'boolean'
  ) then raise exception 'Invalid inspection checklist' using errcode = '22023'; end if;
  if (select count(*) from jsonb_object_keys(p_checks) k
      where k in ('device_identity','activation_lock','display_touch','battery_health','camera_audio','buttons_connectivity','body_liquid_damage')) <> 7
  then raise exception 'Missing inspection check' using errcode = '22023'; end if;

  select * into v_case from public.inspection_cases where id=p_case_id for update;
  if not found or v_case.status not in ('requested','scheduled','in_progress') then
    raise exception 'Inspection case is not open' using errcode = '55000';
  end if;
  if v_case.assigned_inspector_id is not null and v_case.assigned_inspector_id <> auth.uid()
     and not private.has_role(auth.uid(),'admin') then
    raise exception 'Inspection assigned to another inspector' using errcode = '42501';
  end if;

  if not exists (select 1 from public.orders where id=v_case.order_id and payment_status='paid') then
    raise exception 'Payment must be confirmed before inspection completion' using errcode='55000';
  end if;

  v_pass := (p_checks->>'device_identity')::boolean
    and (p_checks->>'activation_lock')::boolean
    and (p_checks->>'display_touch')::boolean
    and (p_checks->>'battery_health')::boolean
    and (p_checks->>'camera_audio')::boolean
    and (p_checks->>'buttons_connectivity')::boolean
    and (p_checks->>'body_liquid_damage')::boolean;
  v_result := case when v_pass then 'pass' else 'fail' end;

  update public.inspection_cases set
    status='completed',
    check_device_identity=(p_checks->>'device_identity')::boolean,
    check_activation_lock=(p_checks->>'activation_lock')::boolean,
    check_display_touch=(p_checks->>'display_touch')::boolean,
    check_battery_health=(p_checks->>'battery_health')::boolean,
    check_camera_audio=(p_checks->>'camera_audio')::boolean,
    check_buttons_connectivity=(p_checks->>'buttons_connectivity')::boolean,
    check_body_liquid_damage=(p_checks->>'body_liquid_damage')::boolean,
    final_result=v_result,
    inspector_notes=coalesce(p_notes,''),
    evidence_urls=coalesce(p_evidence_urls,'{}'),
    completed_at=now(),
    assigned_inspector_id=coalesce(assigned_inspector_id,auth.uid())
  where id=p_case_id;

  update public.orders set
    order_status=case when v_pass then 'inspection_passed' else 'inspection_failed_pending_relist' end,
    updated_at=now()
  where id=v_case.order_id;

  select inspection_fee_piasters, engineer_payable_piasters, platform_inspection_revenue_piasters
    into v_fee,v_engineer,v_platform from public.orders where id=v_case.order_id;
  insert into public.inspection_financial_events(
    inspection_case_id,fee_quote_piasters,engineer_amount_piasters,platform_amount_piasters,collection_state
  ) values (p_case_id,v_fee,v_engineer,v_platform,'awaiting_collection')
  on conflict (inspection_case_id) do nothing;

  return v_result;
end;
$function$
;
revoke all on function private.create_order_for_listing(uuid,uuid,uuid,bigint,text) from public, anon, authenticated;
revoke all on function private.complete_inspection(uuid,jsonb,text,text[]) from public, anon;
grant execute on function private.complete_inspection(uuid,jsonb,text,text[]) to authenticated;
commit;
-- Rollback requires restoring the previous function definitions from the preceding migration.
-- Retain the expanded constraint while any v4 financial events exist.
-- Verify with SELECT inspection_fee_piasters,engineer_payable_piasters,platform_inspection_revenue_piasters FROM public.orders ORDER BY created_at DESC;

begin;
-- Guard user-controlled listing fields. Privileged order RPCs run as their owner.
create or replace function public.guard_listing_update() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.id <> old.id or new.owner_id is distinct from old.owner_id
     or new.is_sample is distinct from old.is_sample or new.created_at is distinct from old.created_at
     or (current_user in ('authenticated','anon') and
         (new.status is distinct from old.status or new.seller_type is distinct from old.seller_type)) then
    raise exception 'Protected listing fields cannot be changed' using errcode='42501';
  end if;
  new.updated_at := now();
  return new;
end $$;
create or replace function public.guard_listing_insert() returns trigger
language plpgsql set search_path='' as $$
begin
  if auth.uid() is null or new.owner_id is distinct from auth.uid() or new.is_sample is distinct from false then
    raise exception 'Invalid listing owner or sample flag' using errcode='42501';
  end if;
  if current_user in ('authenticated','anon') then new.seller_type := 'c2c'; end if;
  new.status := 'active';
  return new;
end $$;

alter table public.orders
  add column if not exists addon_total_piasters bigint not null default 0,
  add column if not exists promo_discount_piasters bigint not null default 0;
alter table public.orders drop constraint orders_check2;
alter table public.orders add constraint orders_total_v4 check (
  addon_total_piasters >= 0 and promo_discount_piasters >= 0 and
  buyer_total_due_piasters = device_price_piasters + buyer_commission_piasters +
    inspection_fee_piasters + addon_total_piasters - promo_discount_piasters
);
-- Draft codes require an operator to set a funded budget and activate them.
insert into public.promo_codes(code,discount_type,discount_value_minor,per_user_limit,status,sponsor_budget_minor)
values ('TOFAHAT50','fixed',5000,1,'draft',0),
       ('FREECHECK','free_check',50000,1,'draft',0),
       ('KIT99','fixed',55000,1,'draft',0),
       ('AHMED200','fixed',20000,1,'draft',0)
on conflict (code) do nothing;

create table if not exists private.checkout_requests (
  user_id uuid not null references auth.users(id),
  request_id uuid not null,
  order_id uuid not null references public.orders(id),
  primary key(user_id,request_id)
);
alter table private.checkout_requests enable row level security;
revoke all on private.checkout_requests from public, anon, authenticated;

create or replace function private.checkout_v4(p_listing_id uuid,p_request_id uuid,p_code text,p_care_kit boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_user uuid := auth.uid();
  v_order uuid;
  v_promo public.promo_codes%rowtype;
  v_discount bigint := 0;
  v_kit bigint := case when p_care_kit then 64900 else 0 end;
  v_total bigint;
  v_code text := upper(trim(coalesce(p_code,'')));
begin
  if v_user is null or p_request_id is null then raise exception 'Authentication required' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text || p_request_id::text,0));
  select order_id into v_order from private.checkout_requests where user_id=v_user and request_id=p_request_id;
  if found then return v_order; end if;
  if v_code <> '' then
    select * into v_promo from public.promo_codes where code=v_code for update;
    if not found or v_promo.status <> 'active' or v_promo.starts_at > now()
      or (v_promo.ends_at is not null and v_promo.ends_at <= now()) then
      raise exception 'Promo unavailable' using errcode='22023';
    end if;
    if v_code='KIT99' and not coalesce(p_care_kit,false) then raise exception 'Care Kit required'; end if;
    if (select count(*) from public.promo_redemptions where promo_code_id=v_promo.id
        and user_id=v_user and status in ('reserved','applied')) >= v_promo.per_user_limit
       or (v_promo.max_redemptions is not null and
        (select count(*) from public.promo_redemptions where promo_code_id=v_promo.id
          and status in ('reserved','applied')) >= v_promo.max_redemptions) then
      raise exception 'Promo limit reached';
    end if;
  end if;
  v_order := private.create_buy_now_order(p_listing_id,'basic');
  select buyer_total_due_piasters into v_total from public.orders where id=v_order;
  if v_code <> '' then
    v_discount := case when v_promo.discount_type='free_check' then 50000
      when v_promo.discount_type='percent' then floor((v_total+v_kit)::numeric*v_promo.discount_value_minor/100)::bigint
      else v_promo.discount_value_minor end;
    v_discount := least(v_discount,v_total+v_kit-1);
    if v_discount <= 0 or v_discount > v_promo.sponsor_budget_minor then raise exception 'Promo budget unavailable'; end if;
    update public.promo_codes set sponsor_budget_minor=sponsor_budget_minor-v_discount where id=v_promo.id;
    insert into public.promo_redemptions(promo_code_id,user_id,order_id,discount_applied_minor,status)
      values(v_promo.id,v_user,v_order,v_discount,'reserved');
  end if;
  if coalesce(p_care_kit,false) then
    insert into public.order_addons(order_id,addon_code,price_minor,currency,status)
      values(v_order,'care_kit',64900,'EGP','accepted');
  end if;
  update public.orders set addon_total_piasters=v_kit,promo_discount_piasters=v_discount,
    buyer_total_due_piasters=v_total+v_kit-v_discount where id=v_order;
  insert into private.checkout_requests values(v_user,p_request_id,v_order);
  return v_order;
end $$;
revoke all on function private.checkout_v4(uuid,uuid,text,boolean) from public, anon;
grant execute on function private.checkout_v4(uuid,uuid,text,boolean) to authenticated;
create or replace function public.checkout_v4(p_listing_id uuid,p_request_id uuid,p_code text default '',p_care_kit boolean default false)
returns uuid language sql set search_path='' as $$
  select private.checkout_v4(p_listing_id,p_request_id,p_code,p_care_kit);
$$;
revoke all on function public.checkout_v4(uuid,uuid,text,boolean) from public, anon;
grant execute on function public.checkout_v4(uuid,uuid,text,boolean) to authenticated;
commit;
-- Reserved promotions must be released by the cancellation/expiry operator before reuse.

begin;
create or replace function private.quote_checkout_v4(p_listing_id uuid,p_code text,p_care_kit boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_user uuid := auth.uid();
  v_listing public.listings%rowtype;
  v_promo public.promo_codes%rowtype;
  v_kit bigint := case when p_care_kit then 64900 else 0 end;
  v_total bigint;
  v_discount bigint := 0;
  v_code text := upper(trim(coalesce(p_code,'')));
begin
  if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v_listing from public.listings
    where id=p_listing_id and status='active' and not is_sample;
  if not found or v_listing.owner_id is null or v_listing.owner_id=v_user then
    raise exception 'Listing unavailable' using errcode='55000';
  end if;
  v_total := v_listing.price_piasters + 50000 + v_kit;
  if v_code <> '' then
    select * into v_promo from public.promo_codes where code=v_code;
    if not found or v_promo.status <> 'active' or v_promo.starts_at > now()
       or (v_promo.ends_at is not null and v_promo.ends_at <= now())
       or (v_code='KIT99' and not coalesce(p_care_kit,false)) then
      raise exception 'Promo unavailable';
    end if;
    if (select count(*) from public.promo_redemptions where promo_code_id=v_promo.id
      and user_id=v_user and status in ('reserved','applied')) >= v_promo.per_user_limit
      or (v_promo.max_redemptions is not null and
        (select count(*) from public.promo_redemptions where promo_code_id=v_promo.id
        and status in ('reserved','applied')) >= v_promo.max_redemptions) then
      raise exception 'Promo limit reached';
    end if;
    v_discount := least(case when v_promo.discount_type='free_check' then 50000
      when v_promo.discount_type='percent' then floor(v_total::numeric*v_promo.discount_value_minor/100)::bigint
      else v_promo.discount_value_minor end,v_total-1);
    if v_discount <= 0 or v_discount > v_promo.sponsor_budget_minor then raise exception 'Promo budget unavailable'; end if;
  end if;
  return jsonb_build_object('total_piasters',v_total-v_discount,'discount_piasters',v_discount);
end $$;
revoke all on function private.quote_checkout_v4(uuid,text,boolean) from public, anon;
grant execute on function private.quote_checkout_v4(uuid,text,boolean) to authenticated;
create or replace function public.quote_checkout_v4(p_listing_id uuid,p_code text,p_care_kit boolean)
returns jsonb language sql set search_path='' as $$
  select private.quote_checkout_v4(p_listing_id,p_code,p_care_kit);
$$;
revoke all on function public.quote_checkout_v4(uuid,text,boolean) from public, anon;
grant execute on function public.quote_checkout_v4(uuid,text,boolean) to authenticated;
commit;

begin;
create or replace function public.guard_offer_insert() returns trigger
language plpgsql set search_path='' as $$
begin
  if auth.uid() is null or new.buyer_id is distinct from auth.uid()
    or new.status is distinct from 'pending' or new.amount_piasters is null
    or new.amount_piasters <= 0 or char_length(coalesce(new.message,'')) > 1000
    or not exists (select 1 from public.listings where id=new.listing_id
      and status='active' and not is_sample and owner_id <> auth.uid()) then
    raise exception 'Invalid offer' using errcode='42501';
  end if;
  return new;
end $$;
drop trigger if exists guard_offer_insert_trigger on public.offers;
create trigger guard_offer_insert_trigger before insert on public.offers
  for each row execute function public.guard_offer_insert();
create index if not exists idx_offers_listing_status_created on public.offers(listing_id,status,created_at desc);
create index if not exists idx_inspection_cases_inspector_status on public.inspection_cases(assigned_inspector_id,status,created_at desc);
commit;

begin;
create table public.offer_counters (
  offer_id uuid primary key references public.offers(id) on delete restrict,
  amount_piasters bigint not null check (amount_piasters > 0 and amount_piasters <= 100000000000),
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  order_id uuid references public.orders(id) on delete restrict,
  updated_at timestamptz not null default now()
);
alter table public.offer_counters enable row level security;
revoke all on public.offer_counters from public, anon, authenticated;
grant select on public.offer_counters to authenticated;
create policy counter_participants_read on public.offer_counters for select to authenticated
  using (exists (select 1 from public.offers o where o.id=offer_id));

create or replace function private.send_counter_v4(p_offer_id uuid,p_amount_piasters bigint)
returns void language plpgsql security definer set search_path='' as $$
declare v_offer public.offers%rowtype; v_listing public.listings%rowtype;
begin
  if auth.uid() is null or p_amount_piasters is null or p_amount_piasters <= 0 or p_amount_piasters > 100000000000 then
    raise exception 'Invalid counter offer' using errcode='22023';
  end if;
  select * into v_offer from public.offers where id=p_offer_id;
  if not found then raise exception 'Offer unavailable'; end if;
  select * into v_listing from public.listings where id=v_offer.listing_id for update;
  if v_listing.owner_id is distinct from auth.uid() or v_listing.status <> 'active'
    or v_listing.is_sample then raise exception 'Offer unavailable' using errcode='42501'; end if;
  select * into v_offer from public.offers where id=p_offer_id for update;
  if v_offer.status <> 'pending' then raise exception 'Offer is no longer pending'; end if;
  insert into public.offer_counters(offer_id,amount_piasters) values(p_offer_id,p_amount_piasters)
    on conflict (offer_id) do update set amount_piasters=excluded.amount_piasters,status='pending',updated_at=now();
end $$;

create or replace function private.respond_counter_v4(p_offer_id uuid,p_accept boolean,p_expected_amount bigint)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_offer public.offers%rowtype; v_counter public.offer_counters%rowtype; v_order uuid;
begin
  if auth.uid() is null or p_accept is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v_offer from public.offers where id=p_offer_id;
  if not found or v_offer.buyer_id is distinct from auth.uid() then raise exception 'Offer unavailable' using errcode='42501'; end if;
  perform 1 from public.listings where id=v_offer.listing_id for update;
  select * into v_offer from public.offers where id=p_offer_id for update;
  select * into v_counter from public.offer_counters where offer_id=p_offer_id for update;
  if not found or v_counter.status <> 'pending' or v_offer.status <> 'pending' then raise exception 'Counter unavailable'; end if;
  if v_counter.amount_piasters is distinct from p_expected_amount then raise exception 'Counter amount changed'; end if;
  if p_accept then
    v_order := private.create_order_for_listing(v_offer.listing_id,auth.uid(),null,v_counter.amount_piasters,'basic');
    update public.offers set status='withdrawn' where id=p_offer_id;
  end if;
  update public.offer_counters set status=case when p_accept then 'accepted' else 'declined' end,
    order_id=v_order,updated_at=now() where offer_id=p_offer_id;
  return v_order;
end $$;
revoke all on function private.send_counter_v4(uuid,bigint), private.respond_counter_v4(uuid,boolean,bigint) from public, anon;
grant execute on function private.send_counter_v4(uuid,bigint), private.respond_counter_v4(uuid,boolean,bigint) to authenticated;
create or replace function public.send_counter_v4(p_offer_id uuid,p_amount_piasters bigint)
returns void language sql set search_path='' as $$select private.send_counter_v4(p_offer_id,p_amount_piasters)$$;
create or replace function public.respond_counter_v4(p_offer_id uuid,p_accept boolean,p_expected_amount bigint)
returns uuid language sql set search_path='' as $$select private.respond_counter_v4(p_offer_id,p_accept,p_expected_amount)$$;
revoke all on function public.send_counter_v4(uuid,bigint), public.respond_counter_v4(uuid,boolean,bigint) from public, anon;
grant execute on function public.send_counter_v4(uuid,bigint), public.respond_counter_v4(uuid,boolean,bigint) to authenticated;
commit;
