-- Repair the public reverse-drop feed after the auction migrations have run.
-- This migration intentionally creates no synthetic listings or live inventory.
begin;

create table if not exists public.merchant_accounts(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null unique references auth.users(id) on delete cascade,
 store_name text not null,
 platform text not null default 'custom' check(platform in ('shopify','woocommerce','salla','zid','expandcart','custom')),
 status text not null default 'active' check(status in ('active','paused','suspended')),
 created_at timestamptz not null default now()
);
alter table public.merchant_accounts enable row level security;
revoke all on public.merchant_accounts from public,anon,authenticated;

alter table public.listings
 add column if not exists merchant_id uuid references public.merchant_accounts(id) on delete set null;

create table if not exists public.reverse_drop_auctions(
 id uuid primary key default gen_random_uuid(),
 listing_id uuid not null unique references public.listings(id) on delete restrict,
 seller_id uuid not null references auth.users(id) on delete restrict,
 starts_at timestamptz not null default now(),
 ends_at timestamptz not null,
 start_price_piasters bigint not null check(start_price_piasters>0),
 floor_price_piasters bigint not null check(floor_price_piasters>0 and floor_price_piasters<start_price_piasters),
 drop_piasters_per_second bigint not null check(drop_piasters_per_second>0),
 status text not null default 'live' check(status in ('live','claimed','expired')),
 winner_id uuid references auth.users(id),
 winning_offer_id uuid references public.offers(id),
 claimed_price_piasters bigint,
 claim_request uuid,
 created_at timestamptz not null default now(),
 check(ends_at>starts_at)
);
create unique index if not exists reverse_drop_request_unique
 on public.reverse_drop_auctions(claim_request) where claim_request is not null;
create index if not exists reverse_drop_live_ends_idx
 on public.reverse_drop_auctions(ends_at) where status='live';
alter table public.reverse_drop_auctions enable row level security;
revoke all on public.reverse_drop_auctions from public,anon,authenticated;

create or replace function public.reverse_drop_feed_v1()
returns jsonb
language sql
stable
security definer
set search_path=''
as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',a.id,
  'listing_id',l.id,
  'title',l.title,
  'city',l.city,
  'category',l.market_category,
  'image_url',l.image_url,
  'starts_at',a.starts_at,
  'ends_at',a.ends_at,
  'start_piasters',a.start_price_piasters,
  'current_price_piasters',greatest(
    a.floor_price_piasters,
    a.start_price_piasters
      - floor(extract(epoch from greatest(interval '0 seconds',least(statement_timestamp(),a.ends_at)-a.starts_at)))::bigint
        * a.drop_piasters_per_second
  ),
  'floor_price_piasters',a.floor_price_piasters,
  'drop_piasters_per_second',a.drop_piasters_per_second,
  'seller_id',a.seller_id,
  'seller_name',p.display_name,
  'certified_at',l.certified_at,
  'auction_type','reverse'
 ) order by a.ends_at),'[]'::jsonb)
 from public.reverse_drop_auctions a
 join public.listings l on l.id=a.listing_id
 left join public.profiles p on p.id=a.seller_id
 left join public.merchant_accounts m on m.id=l.merchant_id
 where a.status='live'
  and a.starts_at<=statement_timestamp()
  and a.ends_at>statement_timestamp()
  and l.status='active'
  and not l.is_sample
  and (l.certified_at is not null or (l.seller_type='merchant' and m.status='active'))
$$;

revoke all on function public.reverse_drop_feed_v1() from public;
grant execute on function public.reverse_drop_feed_v1() to anon,authenticated;

commit;
