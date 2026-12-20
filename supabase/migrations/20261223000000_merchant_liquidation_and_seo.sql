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
returns uuid language plpgsql security definer set search_path='' as $$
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
language sql stable security definer set search_path='' as $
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
$;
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
do $ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='seller_stories' and policyname='seller_stories_active_read') then
  create policy seller_stories_active_read on public.seller_stories for select to anon,authenticated using(expires_at>now());
 end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='seller_stories' and policyname='seller_stories_owner_insert') then
  create policy seller_stories_owner_insert on public.seller_stories for insert to authenticated with check(owner_id=auth.uid() and expires_at<=now()+interval '24 hours');
 end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='seller_stories' and policyname='seller_stories_owner_delete') then
  create policy seller_stories_owner_delete on public.seller_stories for delete to authenticated using(owner_id=auth.uid());
 end if;
end $;
grant select,insert,delete on public.seller_stories to anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('seller-stories','seller-stories',true,26214400,array['video/mp4','video/quicktime','video/webm'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
do $ begin
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='seller_stories_owner_insert') then
  create policy seller_stories_owner_insert on storage.objects for insert to authenticated
   with check(bucket_id='seller-stories' and split_part(name,'/',1)=auth.uid()::text);
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='seller_stories_owner_delete') then
  create policy seller_stories_owner_delete on storage.objects for delete to authenticated
   using(bucket_id='seller-stories' and split_part(name,'/',1)=auth.uid()::text);
 end if;
end $;

-- Include approved merchant inventory in public live auction discovery without
-- claiming it is Certified Hub inspected.
create or replace function public.market_auction_feed_v2()
returns jsonb language sql stable security definer set search_path='' as $$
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

commit;
