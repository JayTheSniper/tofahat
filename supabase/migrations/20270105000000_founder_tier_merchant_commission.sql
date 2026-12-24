begin;

-- Founder Tier: 0% for a merchant's first 30 days, then a volume rate that
-- steps down by 0.25 percentage points per completed sale to a 2.5% floor.
create or replace function private.founder_tier_quote_v1(p_listing_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_listing public.listings%rowtype;
  v_merchant_id uuid;
  v_started_at timestamptz;
  v_completed_sales integer := 0;
  v_days_left integer := 0;
  v_rate_bps integer := 500;
begin
  select * into v_listing from public.listings
  where id = p_listing_id and status in ('active','reserved') and is_sample = false;
  if not found or v_listing.seller_type <> 'merchant' then
    return null;
  end if;

  v_merchant_id := v_listing.merchant_id;
  if v_merchant_id is not null then
    select id, created_at into v_merchant_id, v_started_at from public.merchant_accounts
    where id = v_merchant_id and owner_id = v_listing.owner_id;
  else
    select id, created_at into v_merchant_id, v_started_at from public.merchant_accounts
    where owner_id = v_listing.owner_id;
  end if;

  if v_started_at is not null then
    if clock_timestamp() < v_started_at + interval '30 days' then
      v_days_left := ceil(extract(epoch from (v_started_at + interval '30 days' - clock_timestamp())) / 86400.0)::integer;
      v_rate_bps := 0;
    else
      select count(*)::integer into v_completed_sales
      from public.orders o
      where o.seller_id = v_listing.owner_id
        and o.seller_type = 'merchant' and o.payment_status = 'paid' and o.order_status = 'completed';
      v_rate_bps := greatest(250, 500 - least(v_completed_sales, 10) * 25);
    end if;
  end if;

  return jsonb_build_object(
    'commission_bps', v_rate_bps,
    'founder_days_left', v_days_left,
    'completed_sales', v_completed_sales,
    'free_forever', true
  );
end;
$$;
revoke all on function private.founder_tier_quote_v1(uuid) from public, anon, authenticated;

create or replace function private.apply_founder_tier_commission()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_quote jsonb;
  v_rate_bps integer;
begin
  if new.seller_type <> 'merchant' then return new; end if;
  v_quote := private.founder_tier_quote_v1(new.listing_id);
  v_rate_bps := coalesce((v_quote->>'commission_bps')::integer, 500);
  new.seller_commission_bps := v_rate_bps;
  new.seller_commission_piasters := round(new.device_price_piasters::numeric * v_rate_bps / 10000)::bigint;
  new.seller_receivable_piasters := new.device_price_piasters - new.seller_commission_piasters;
  return new;
end;
$$;
revoke all on function private.apply_founder_tier_commission() from public, anon, authenticated;
drop trigger if exists orders_founder_tier_commission on public.orders;
create trigger orders_founder_tier_commission
before insert on public.orders
for each row execute function private.apply_founder_tier_commission();

create or replace function public.merchant_founder_fee_quote_v1(p_listing_id uuid)
returns jsonb
language sql
security definer
set search_path to ''
as $$
  select private.founder_tier_quote_v1(p_listing_id);
$$;
revoke all on function public.merchant_founder_fee_quote_v1(uuid) from public;
grant execute on function public.merchant_founder_fee_quote_v1(uuid) to anon, authenticated;

commit;
