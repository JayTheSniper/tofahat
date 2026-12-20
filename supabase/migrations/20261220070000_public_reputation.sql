-- Every account receives a public profile. Community status is computed from verified reviews.
create function private.ensure_market_profile() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name) values(new.id,'Tofahat '||substr(new.id::text,1,8))
 on conflict(id) do nothing;
 return new;
end $$;
create trigger ensure_market_profile after insert on auth.users
 for each row execute function private.ensure_market_profile();
insert into public.profiles(id,display_name)
 select id,'Tofahat '||substr(id::text,1,8) from auth.users on conflict(id) do nothing;
revoke all on function private.ensure_market_profile() from public,anon,authenticated;

create function public.market_reputation_v1(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',p.display_name,'city',p.city,
  'reviewers',s.people,'rating',s.average,'community_verified',s.positive>=20,
  'reviews',coalesce((select jsonb_agg(x.item) from (
   select jsonb_build_object('id',r.id,'rating',r.rating,'title',r.title,'body',r.body) item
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

create function private.require_market_profile() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where id=new.bidder_id) then
  raise exception 'Public profile required' using errcode='42501';
 end if;
 return new;
end $$;
create trigger require_market_profile before insert on public.live_bidding_bids
 for each row execute function private.require_market_profile();
revoke all on function private.require_market_profile() from public,anon,authenticated;

create or replace function public.market_auction_feed_v2()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('server_now',now(),'auctions',coalesce(jsonb_agg(x.data order by x.ends_at),'[]'::jsonb))
 from (
  select a.ends_at,jsonb_build_object('id',a.id,'listing_id',l.id,'title',l.title,
   'category',l.market_category,'city',l.city,'image_url',l.image_url,'ends_at',a.ends_at,
   'seller_id',l.owner_id,'seller_name',p.display_name,
   'start_piasters',a.start_piasters,'increment_piasters',a.increment_piasters,
   'highest_piasters',(select max(b.amount_piasters) from public.live_bidding_bids b where b.auction_id=a.id)
  ) data from public.live_bidding_auctions a join public.listings l on l.id=a.listing_id
  left join public.profiles p on p.id=l.owner_id
  where l.status='active' and not l.is_sample and l.certified_at is not null and a.ends_at>now()
  order by a.ends_at limit 100
 ) x
$$;
