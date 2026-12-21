create role anon;
create role authenticated;
create role service_role;
create schema auth;
create schema private;
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,unique(bucket_id,name));
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create function private.has_role(uuid,text) returns boolean language sql as $$select true$$;
create table public.listings(
 id uuid primary key default gen_random_uuid(), owner_id uuid, title text, price_piasters bigint,
 seller_type text, status text, is_sample boolean default false, market_category text default 'phones',
 city text default 'Cairo', image_url text, video_url text, quantity integer not null default 1,
 certified_at timestamptz, created_at timestamptz default now(),
 updated_at timestamptz default now()
);
create table public.offers(
 id uuid primary key default gen_random_uuid(), listing_id uuid, buyer_id uuid,
 amount_piasters bigint, message text, status text, created_at timestamptz default now()
);
create table public.orders(
 id uuid primary key default gen_random_uuid(), listing_id uuid, offer_id uuid, buyer_id uuid,
 seller_id uuid, device_price_piasters bigint, seller_type text, inspection_tier text,
 seller_commission_bps integer, buyer_commission_bps integer, seller_commission_piasters bigint,
 buyer_commission_piasters bigint, inspection_fee_piasters bigint, seller_receivable_piasters bigint,
 buyer_total_due_piasters bigint, engineer_payable_piasters bigint, platform_inspection_revenue_piasters bigint,
 payment_status text default 'not_configured', order_status text default 'awaiting_payment',
 updated_at timestamptz default now(),
 constraint orders_check2 check (buyer_total_due_piasters=device_price_piasters+buyer_commission_piasters+inspection_fee_piasters)
);
create table public.inspection_cases(
 id uuid primary key default gen_random_uuid(), order_id uuid, tier text, status text default 'requested',
 created_at timestamptz default now(), assigned_inspector_id uuid, final_result text, inspector_notes text, evidence_urls text[],
 completed_at timestamptz, check_device_identity boolean, check_activation_lock boolean,
 check_display_touch boolean, check_battery_health boolean, check_camera_audio boolean,
 check_buttons_connectivity boolean, check_body_liquid_damage boolean
);
create table public.inspection_financial_events(
 inspection_case_id uuid unique, fee_quote_piasters bigint, engineer_amount_piasters bigint,
 platform_amount_piasters bigint, collection_state text,
 constraint inspection_financial_events_engineer_amount_piasters_check check(engineer_amount_piasters in (25000,45000)),
 constraint inspection_financial_events_fee_quote_piasters_check check(fee_quote_piasters in (30000,50000)),
 constraint inspection_financial_events_platform_amount_piasters_check check(platform_amount_piasters=5000),
 check(fee_quote_piasters=engineer_amount_piasters+platform_amount_piasters)
);
create table public.promo_codes(
 id uuid primary key default gen_random_uuid(),code text unique,discount_type text,discount_value_minor bigint,
 per_user_limit integer,max_redemptions integer,starts_at timestamptz default now(),ends_at timestamptz,
 status text,sponsor_budget_minor bigint
);
create table public.promo_redemptions(
 id uuid primary key default gen_random_uuid(),promo_code_id uuid,user_id uuid,order_id uuid,
 discount_applied_minor bigint,status text
);
create table public.order_addons(order_id uuid,addon_code text,price_minor bigint,currency text,status text);
create function private.create_buy_now_order(p_listing_id uuid,p_tier text default 'basic')
returns uuid language plpgsql security definer set search_path='' as $$
declare v_price bigint;
begin
 select price_piasters into v_price from public.listings where id=p_listing_id and status='active' and not is_sample for update;
 if not found then raise exception 'Listing unavailable'; end if;
 return private.create_order_for_listing(p_listing_id,auth.uid(),null,v_price,p_tier);
end $$;
