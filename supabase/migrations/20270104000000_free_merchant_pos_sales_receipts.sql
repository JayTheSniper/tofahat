begin;

-- Free merchant POS sale records and shareable receipts. Customer phones remain
-- private to the merchant; CRM reuse requires an explicit customer opt-in.
create table if not exists public.merchant_pos_sales(
 id uuid primary key default gen_random_uuid(),
 merchant_id uuid not null references public.merchant_accounts(id) on delete cascade,
 inventory_id uuid references public.pos_inventory(id) on delete set null,
 store_name_snapshot text not null check(length(btrim(store_name_snapshot)) between 2 and 100),
 sku_snapshot text not null check(length(btrim(sku_snapshot)) between 1 and 80),
 title_snapshot text not null check(length(btrim(title_snapshot)) between 2 and 160),
 quantity integer not null check(quantity between 1 and 1000),
 unit_price_piasters bigint not null check(unit_price_piasters>0),
 total_piasters bigint not null check(total_piasters>0),
 currency text not null check(currency in ('EGP','SAR')),
 customer_phone text check(customer_phone is null or customer_phone ~ '^\+[1-9][0-9]{7,14}$'),
 created_at timestamptz not null default clock_timestamp(),
 check(total_piasters=unit_price_piasters*quantity)
);
create index if not exists merchant_pos_sales_feed_idx on public.merchant_pos_sales(merchant_id,created_at desc);
alter table public.merchant_pos_sales enable row level security;
revoke all on public.merchant_pos_sales from public,anon,authenticated;
grant select on public.merchant_pos_sales to authenticated;
drop policy if exists merchant_pos_sales_owner_read on public.merchant_pos_sales;
create policy merchant_pos_sales_owner_read on public.merchant_pos_sales for select to authenticated
 using(private.is_merchant_owner_v1(merchant_id));

create table if not exists public.merchant_customer_leads(
 id uuid primary key default gen_random_uuid(),
 merchant_id uuid not null references public.merchant_accounts(id) on delete cascade,
 phone_e164 text not null check(phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
 first_seen_at timestamptz not null default clock_timestamp(),
 last_seen_at timestamptz not null default clock_timestamp(),
 purchase_count integer not null default 1 check(purchase_count>0),
 last_sale_id uuid not null references public.merchant_pos_sales(id) on delete cascade,
 consented_for_updates_at timestamptz not null,
 unique(merchant_id,phone_e164)
);
create index if not exists merchant_customer_leads_recent_idx on public.merchant_customer_leads(merchant_id,last_seen_at desc);
alter table public.merchant_customer_leads enable row level security;
revoke all on public.merchant_customer_leads from public,anon,authenticated;
grant select on public.merchant_customer_leads to authenticated;
drop policy if exists merchant_customer_leads_owner_read on public.merchant_customer_leads;
create policy merchant_customer_leads_owner_read on public.merchant_customer_leads for select to authenticated
 using(private.is_merchant_owner_v1(merchant_id));

create or replace function public.merchant_record_pos_sale_v1(
 p_inventory_id uuid,p_quantity integer,p_customer_phone text default null,p_leads_consent boolean default false
) returns jsonb language plpgsql security definer set search_path='' as $$
declare item public.pos_inventory; store_name_value text; clean_phone text; sale public.merchant_pos_sales;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_inventory_id is null or p_quantity is null or p_quantity not between 1 and 1000 then
  raise exception 'Enter a valid item and quantity' using errcode='22023';
 end if;
 clean_phone:=nullif(regexp_replace(coalesce(p_customer_phone,''),'[^0-9+]','','g'),'');
 if clean_phone is not null and clean_phone !~ '^\+[1-9][0-9]{7,14}$' then
  raise exception 'Use an international WhatsApp number, such as +2010...' using errcode='22023';
 end if;
 if p_leads_consent and clean_phone is null then
  raise exception 'A customer phone is required for a consented lead' using errcode='22023';
 end if;
 select * into item from public.pos_inventory where id=p_inventory_id for update;
 if not found then raise exception 'Inventory item unavailable' using errcode='22023'; end if;
 select store_name into store_name_value from public.merchant_accounts
  where id=item.merchant_id and owner_id=auth.uid() and status='active';
 if not found then raise exception 'Active merchant owner required' using errcode='42501'; end if;
 if item.quantity<p_quantity then raise exception 'Not enough stock for this sale' using errcode='22023'; end if;
 if item.price_piasters>100000000000 or item.price_piasters::numeric*p_quantity>100000000000000 then
  raise exception 'Sale total is outside the supported range' using errcode='22003';
 end if;
 insert into public.merchant_pos_sales(merchant_id,inventory_id,store_name_snapshot,sku_snapshot,title_snapshot,
  quantity,unit_price_piasters,total_piasters,currency,customer_phone)
  values(item.merchant_id,item.id,store_name_value,item.sku,item.title,p_quantity,item.price_piasters,
   item.price_piasters*p_quantity,item.currency,clean_phone) returning * into sale;
 update public.pos_inventory set quantity=quantity-p_quantity,updated_at=clock_timestamp() where id=item.id;
 if p_leads_consent and clean_phone is not null then
  insert into public.merchant_customer_leads(merchant_id,phone_e164,last_sale_id,consented_for_updates_at)
   values(item.merchant_id,clean_phone,sale.id,clock_timestamp())
   on conflict(merchant_id,phone_e164) do update set last_seen_at=clock_timestamp(),
    purchase_count=public.merchant_customer_leads.purchase_count+1,last_sale_id=excluded.last_sale_id,
    consented_for_updates_at=excluded.consented_for_updates_at;
 end if;
 return jsonb_build_object('sale_id',sale.id,'remaining_quantity',item.quantity-p_quantity);
end $$;
revoke all on function public.merchant_record_pos_sale_v1(uuid,integer,text,boolean) from public,anon;
grant execute on function public.merchant_record_pos_sale_v1(uuid,integer,text,boolean) to authenticated;

-- Field-team invitation codes are valid referral codes too, so QR scans and
-- direct partner links resolve to the representative's 12-month attribution.
create or replace function public.apply_referral_code_v1(p_code text) returns boolean
language plpgsql security definer set search_path='' as $$
declare ref uuid; recruiter uuid; clean_code text:=upper(btrim(coalesce(p_code,'')));
begin
 if auth.uid() is null or length(clean_code) not between 3 and 64 then raise exception 'Invalid referral code' using errcode='22023'; end if;
 select p.id into ref from public.profiles p where upper(p.referral_code)=clean_code limit 1;
 if ref is null then
  select m.user_id into ref from public.field_team_members m where upper(m.member_code)=clean_code and m.active limit 1;
 end if;
 if ref is null or ref=auth.uid() then raise exception 'Referral code unavailable' using errcode='22023'; end if;
 select a.referrer_id into recruiter from public.partner_attributions a where a.referred_user_id=ref and a.valid_until>clock_timestamp();
 insert into public.partner_attributions(referred_user_id,referrer_id,recruiter_id)
  values(auth.uid(),ref,recruiter) on conflict(referred_user_id) do nothing;
 return exists(select 1 from public.partner_attributions where referred_user_id=auth.uid() and referrer_id=ref);
end $$;
revoke all on function public.apply_referral_code_v1(text) from public,anon;
grant execute on function public.apply_referral_code_v1(text) to authenticated;

do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and
  not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='merchant_pos_sales') then
  alter publication supabase_realtime add table public.merchant_pos_sales;
 end if;
end $$;

commit;
