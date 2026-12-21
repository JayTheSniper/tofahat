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

create table if not exists public.merchant_api_keys(
 id uuid primary key default gen_random_uuid(),
 merchant_id uuid not null references public.merchant_accounts(id) on delete cascade,
 label text not null default 'Primary key',
 key_prefix text not null,
 key_hash text not null unique,
 revoked_at timestamptz,
 last_used_at timestamptz,
 created_at timestamptz not null default now()
);
alter table public.merchant_api_keys enable row level security;
revoke all on public.merchant_api_keys from public,anon,authenticated;
create index if not exists merchant_api_keys_merchant_idx on public.merchant_api_keys(merchant_id,created_at desc);

alter table public.listings add column if not exists seo_slug text;
alter table public.listings add column if not exists merchant_id uuid references public.merchant_accounts(id) on delete set null;
alter table public.listings add column if not exists merchant_sku text;
update public.listings set seo_slug='deal-'||left(replace(id::text,'-',''),12) where seo_slug is null;
create unique index if not exists listings_merchant_sku_unique on public.listings(merchant_id,merchant_sku) where merchant_id is not null and merchant_sku is not null;
create unique index if not exists listings_seo_slug_unique on public.listings(seo_slug) where seo_slug is not null;
alter table public.reviews add column if not exists media_urls text[] not null default '{}';
alter table public.reviews add column if not exists is_verified_qr_purchase boolean not null default false;
update public.reviews set is_verified_qr_purchase=verified_handover where is_verified_qr_purchase is distinct from verified_handover;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('review-media','review-media',true,52428800,array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime','video/webm'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='review_media_owner_insert') then
  create policy review_media_owner_insert on storage.objects for insert to authenticated
   with check(bucket_id='review-media' and split_part(name,'/',1)=auth.uid()::text);
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='review_media_owner_delete') then
  create policy review_media_owner_delete on storage.objects for delete to authenticated
   using(bucket_id='review-media' and split_part(name,'/',1)=auth.uid()::text);
 end if;
end $$;

create or replace function public.create_handover_review_media_v1(p_order uuid,p_rating integer,p_title text,p_body text,p_media text[])
returns uuid language plpgsql security definer set search_path='' as $$$
declare o public.orders; recipient uuid; result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_rating is null or p_rating not between 1 and 5 or length(coalesce(p_title,''))>120 or length(coalesce(p_body,''))>2000
  or coalesce(array_length(p_media,1),0)>4 then raise exception 'Invalid review'; end if;
 if exists(select 1 from unnest(coalesce(p_media,'{}'::text[])) item where item !~ ('^'||auth.uid()::text||'/[0-9a-f-]{36}/[a-zA-Z0-9._-]{1,100}$')) then
  raise exception 'Invalid review media';
 end if;
 select * into o from public.orders where id=p_order and handover_recorded_at is not null for share;
 if not found then raise exception 'Verified handover required'; end if;
 if auth.uid()=o.buyer_id then recipient:=o.seller_id;
 elsif auth.uid()=o.seller_id then recipient:=o.buyer_id;
 else raise exception 'Order participant required' using errcode='42501'; end if;
 insert into public.reviews(order_id,reviewer_id,reviewee_id,rating,title,body,verified_handover,is_verified_qr_purchase,media_urls,moderation_status)
  values(o.id,auth.uid(),recipient,p_rating,trim(coalesce(p_title,'')),trim(coalesce(p_body,'')),true,true,coalesce(p_media,'{}'::text[]),'pending') returning id into result;
 return result;
end $$;
revoke all on function public.create_handover_review_media_v1(uuid,integer,text,text,text[]) from public,anon;
grant execute on function public.create_handover_review_media_v1(uuid,integer,text,text,text[]) to authenticated;

create or replace function public.market_reputation_v1(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',p.display_name,'city',p.city,'avatar_url',p.avatar_url,
  'reviewers',s.people,'rating',s.average,'community_verified',s.positive>=20,
  'reviews',coalesce((select jsonb_agg(x.item) from (
   select jsonb_build_object('id',r.id,'rating',r.rating,'title',r.title,'body',r.body,'media_urls',r.media_urls,
    'is_verified_qr_purchase',r.is_verified_qr_purchase) item
   from public.reviews r where r.reviewee_id=p.id and r.reviewer_id<>p.id
    and r.verified_handover and r.moderation_status='published'
   order by r.created_at desc limit 20
  ) x),'[]'::jsonb))
 from public.profiles p cross join lateral (
  select count(distinct reviewer_id) people,round(avg(rating)::numeric,1) average,
   count(distinct reviewer_id) filter(where rating>=4) positive
  from public.reviews where reviewee_id=p.id and reviewer_id<>p.id
   and verified_handover and moderation_status='published'
 ) s where p.id=p_id
$$;
revoke all on function public.market_reputation_v1(uuid) from public;
grant execute on function public.market_reputation_v1(uuid) to anon,authenticated;

create table if not exists public.seller_stories(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 video_url text not null,
 caption text not null default '',
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '24 hours'),
 check(expires_at>created_at)
);
create index if not exists seller_stories_active_idx on public.seller_stories(expires_at desc);
alter table public.seller_stories enable row level security;
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='seller_stories' and policyname='seller_stories_active_read') then
  create policy seller_stories_active_read on public.seller_stories for select to anon,authenticated using(expires_at>now());
 end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='seller_stories' and policyname='seller_stories_owner_insert') then
  create policy seller_stories_owner_insert on public.seller_stories for insert to authenticated with check(owner_id=auth.uid() and expires_at<=now()+interval '24 hours');
 end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='seller_stories' and policyname='seller_stories_owner_delete') then
  create policy seller_stories_owner_delete on public.seller_stories for delete to authenticated using(owner_id=auth.uid());
 end if;
end $$;
grant select,insert,delete on public.seller_stories to anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('seller-stories','seller-stories',true,26214400,array['video/mp4','video/quicktime','video/webm'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='seller_stories_owner_insert') then
  create policy seller_stories_owner_insert on storage.objects for insert to authenticated
   with check(bucket_id='seller-stories' and split_part(name,'/',1)=auth.uid()::text);
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='seller_stories_owner_delete') then
  create policy seller_stories_owner_delete on storage.objects for delete to authenticated
   using(bucket_id='seller-stories' and split_part(name,'/',1)=auth.uid()::text);
 end if;
end $$;

-- Include approved merchant inventory in public live auction discovery without
-- claiming it is Certified Hub inspected.
create or replace function public.market_auction_feed_v2()
returns jsonb language sql stable security definer set search_path='' as $$$
 select jsonb_build_object('server_now',now(),'auctions',coalesce(jsonb_agg(x.data order by x.ends_at),'[]'::jsonb))
 from (
  select a.ends_at,jsonb_build_object('id',a.id,'listing_id',l.id,'title',l.title,
   'category',l.market_category,'city',l.city,'ends_at',a.ends_at,'image_url',l.image_url,
   'start_piasters',a.start_piasters,'increment_piasters',a.increment_piasters,
   'highest_piasters',(select max(b.amount_piasters) from public.live_bidding_bids b where b.auction_id=a.id),
   'seller_id',a.seller_id,'seller_name',p.display_name,'certified_at',l.certified_at)
  data from public.live_bidding_auctions a join public.listings l on l.id=a.listing_id
  left join public.profiles p on p.id=a.seller_id
  where l.status='active' and not l.is_sample and a.ends_at>now()
   and (l.certified_at is not null or l.seller_type='merchant')
  order by a.ends_at limit 100
 ) x
$$;
revoke all on function public.market_auction_feed_v2() from public;
grant execute on function public.market_auction_feed_v2() to anon,authenticated;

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
create unique index if not exists reverse_drop_request_unique on public.reverse_drop_auctions(claim_request) where claim_request is not null;
alter table public.reverse_drop_auctions enable row level security;
revoke all on public.reverse_drop_auctions from public,anon,authenticated;

create or replace function public.is_public_market_listing_v1(p_listing uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.listings l left join public.merchant_accounts m on m.id=l.merchant_id
  where l.id=p_listing and l.status='active' and not l.is_sample
   and (l.certified_at is not null or (l.seller_type='merchant' and m.status='active')))
$$;
revoke all on function public.is_public_market_listing_v1(uuid) from public;
grant execute on function public.is_public_market_listing_v1(uuid) to anon,authenticated;
do $$ begin
 if exists(select 1 from pg_policies where schemaname='public' and tablename='listings' and policyname='public can view active listings') then
  alter policy "public can view active listings" on public.listings
   using((status='active' and (is_sample or certified_at is not null or public.is_public_market_listing_v1(id))) or owner_id=(select auth.uid()));
 end if;
end $$;

create or replace function private.require_certified_listing() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.listings l left join public.merchant_accounts m on m.id=l.merchant_id
   where l.id=new.listing_id and l.status='active' and not l.is_sample
    and (l.certified_at is not null or (l.seller_type='merchant' and m.status='active'))) then
  raise exception 'A certified or active merchant listing is required' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function private.require_certified_listing() from public,anon,authenticated;

create or replace function public.create_live_bidding_v1(p_listing uuid,p_start bigint,p_minutes integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare l public.listings; result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_start is null or p_start<100 or p_start>1000000000 or p_minutes is null or p_minutes not between 1 and 10080 then
  raise exception 'Invalid auction settings';
 end if;
 select * into l from public.listings where id=p_listing for update;
 if not found or l.owner_id is distinct from auth.uid() or l.is_sample or l.status<>'active'
  or not (l.certified_at is not null or (l.seller_type='merchant' and exists(select 1 from public.merchant_accounts m where m.id=l.merchant_id and m.status='active'))) then
  raise exception 'Listing unavailable';
 end if;
 if exists(select 1 from public.descending_auctions where listing_id=p_listing and status in ('scheduled','live'))
  or exists(select 1 from public.live_bidding_auctions where listing_id=p_listing and ends_at>clock_timestamp())
  or exists(select 1 from public.reverse_drop_auctions where listing_id=p_listing and status='live') then
  raise exception 'Listing already has an auction';
 end if;
 insert into public.live_bidding_auctions(listing_id,seller_id,ends_at,start_piasters)
 values(p_listing,auth.uid(),clock_timestamp()+make_interval(mins=>p_minutes),p_start) returning id into result;
 return result;
end $$;
revoke all on function public.create_live_bidding_v1(uuid,bigint,integer) from public,anon;
grant execute on function public.create_live_bidding_v1(uuid,bigint,integer) to authenticated;

create or replace function public.create_reverse_drop_v1(p_listing uuid,p_start bigint,p_floor bigint,p_drop bigint,p_minutes integer default 5)
returns uuid language plpgsql security definer set search_path='' as $$
declare l public.listings; result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_start is null or p_floor is null or p_drop is null or p_start>1000000000 or p_floor<100 or p_floor>=p_start
  or p_drop<1 or p_drop>p_start-p_floor or p_minutes not in (1,5) then raise exception 'Invalid reverse auction settings'; end if;
 select * into l from public.listings where id=p_listing for update;
 if not found or l.owner_id<>auth.uid() or l.status<>'active' or l.is_sample or
  not (l.certified_at is not null or (l.seller_type='merchant' and exists(select 1 from public.merchant_accounts m where m.id=l.merchant_id and m.status='active'))) then
  raise exception 'Listing unavailable';
 end if;
 if exists(select 1 from public.live_bidding_auctions where listing_id=p_listing and ends_at>clock_timestamp())
  or exists(select 1 from public.reverse_drop_auctions where listing_id=p_listing and status='live') then raise exception 'Listing already has an auction'; end if;
 insert into public.reverse_drop_auctions(listing_id,seller_id,ends_at,start_price_piasters,floor_price_piasters,drop_piasters_per_second)
 values(p_listing,auth.uid(),clock_timestamp()+make_interval(mins=>p_minutes),p_start,p_floor,p_drop) returning id into result;
 return result;
end $$;
revoke all on function public.create_reverse_drop_v1(uuid,bigint,bigint,bigint,integer) from public,anon;
grant execute on function public.create_reverse_drop_v1(uuid,bigint,bigint,bigint,integer) to authenticated;

create or replace function public.reverse_drop_feed_v1()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',a.id,'listing_id',l.id,'title',l.title,'city',l.city,'category',l.market_category,'image_url',l.image_url,
  'starts_at',a.starts_at,'ends_at',a.ends_at,'start_piasters',a.start_price_piasters,
  'current_price_piasters',greatest(a.floor_price_piasters,a.start_price_piasters-
   floor(extract(epoch from greatest(interval '0 seconds',least(now(),a.ends_at)-a.starts_at)))::bigint*a.drop_piasters_per_second),
  'floor_price_piasters',a.floor_price_piasters,'drop_piasters_per_second',a.drop_piasters_per_second,
  'seller_id',a.seller_id,'seller_name',p.display_name,'certified_at',l.certified_at,'auction_type','reverse')
  order by a.ends_at),'[]'::jsonb)
 from public.reverse_drop_auctions a join public.listings l on l.id=a.listing_id
 left join public.profiles p on p.id=a.seller_id
 where a.status='live' and a.starts_at<=now() and a.ends_at>now()
  and l.status='active' and not l.is_sample
  and (l.certified_at is not null or l.seller_type='merchant')
$$;
revoke all on function public.reverse_drop_feed_v1() from public;
grant execute on function public.reverse_drop_feed_v1() to anon,authenticated;

create or replace function public.claim_reverse_drop_v1(p_auction uuid,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.reverse_drop_auctions; price bigint; funds bigint; reserved bigint; offer uuid;
begin
 if auth.uid() is null or p_request is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into a from public.reverse_drop_auctions where id=p_auction for update;
 if not found then raise exception 'Auction unavailable'; end if;
 if a.status='claimed' and a.winner_id=auth.uid() and a.claim_request=p_request then
  return jsonb_build_object('offer_id',a.winning_offer_id,'price_piasters',a.claimed_price_piasters,'already_claimed',true);
 end if;
 if a.status<>'live' or a.seller_id=auth.uid() or a.starts_at>clock_timestamp() or a.ends_at<=clock_timestamp() then raise exception 'Auction unavailable'; end if;
 if not public.is_public_market_listing_v1(a.listing_id) then raise exception 'Listing unavailable'; end if;
 price:=greatest(a.floor_price_piasters,a.start_price_piasters-
  floor(extract(epoch from clock_timestamp()-a.starts_at))::bigint*a.drop_piasters_per_second);
 select coalesce(sum(amount_piasters),0) into funds from private.escrow_credits where user_id=auth.uid() and held;
 select coalesce(sum(amount_piasters),0) into reserved from private.bid_reservations where user_id=auth.uid();
 if funds-reserved<price then raise exception 'Verified escrow hold required' using errcode='42501'; end if;
 insert into public.offers(listing_id,buyer_id,amount_piasters,message,status)
 values(a.listing_id,auth.uid(),price,'Reverse-drop instant claim','accepted') returning id into offer;
 update public.listings set status='reserved' where id=a.listing_id and status='active';
 if not found then raise exception 'Listing already reserved'; end if;
 update public.reverse_drop_auctions set status='claimed',winner_id=auth.uid(),winning_offer_id=offer,claimed_price_piasters=price,claim_request=p_request where id=a.id;
 return jsonb_build_object('offer_id',offer,'price_piasters',price,'already_claimed',false);
end $$;
revoke all on function public.claim_reverse_drop_v1(uuid,uuid) from public,anon;
grant execute on function public.claim_reverse_drop_v1(uuid,uuid) to authenticated;

commit;
