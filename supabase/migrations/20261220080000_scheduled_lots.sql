alter table public.listings add column quantity integer not null default 1 check(quantity between 1 and 100000);
create function public.has_tofahat_agreement_v1() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.tofahat_terms_acceptances where user_id=auth.uid() and version='2026-12-v1')
$$;
revoke all on function public.has_tofahat_agreement_v1() from public,anon;
grant execute on function public.has_tofahat_agreement_v1() to authenticated;

create function public.create_live_bidding_v2(p_listing uuid,p_start bigint,p_minutes integer,p_delay integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; begins timestamptz;
begin
 if p_delay is null or p_delay not between 0 and 10080 then raise exception 'Invalid start delay'; end if;
 result:=public.create_live_bidding_v1(p_listing,p_start,p_minutes);
 begins:=clock_timestamp()+make_interval(mins=>p_delay);
 update public.live_bidding_auctions set starts_at=begins,ends_at=begins+make_interval(mins=>p_minutes) where id=result;
 return result;
end $$;
revoke all on function public.create_live_bidding_v2(uuid,bigint,integer,integer) from public,anon;
grant execute on function public.create_live_bidding_v2(uuid,bigint,integer,integer) to authenticated;

create function private.check_scheduled_bid() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.live_bidding_auctions where id=new.auction_id
  and starts_at<=clock_timestamp() and ends_at>clock_timestamp()) then raise exception 'Auction not open'; end if;
 if not exists(select 1 from private.tofahat_terms_acceptances where user_id=new.bidder_id and version='2026-12-v1') then
  raise exception 'Agreement required' using errcode='42501';
 end if;
 return new;
end $$;
create trigger check_scheduled_bid before insert on public.live_bidding_bids
 for each row execute function private.check_scheduled_bid();
revoke all on function private.check_scheduled_bid() from public,anon,authenticated;

create or replace function public.market_auction_feed_v2()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('server_now',now(),'auctions',coalesce(jsonb_agg(x.data order by x.starts_at),'[]'::jsonb))
 from (
  select a.starts_at,jsonb_build_object('id',a.id,'listing_id',l.id,'title',l.title,
   'category',l.market_category,'city',l.city,'image_url',l.image_url,'starts_at',a.starts_at,
   'quantity',l.quantity,'ends_at',a.ends_at,'seller_id',l.owner_id,'seller_name',p.display_name,
   'start_piasters',a.start_piasters,'increment_piasters',a.increment_piasters,
   'highest_piasters',(select max(b.amount_piasters) from public.live_bidding_bids b where b.auction_id=a.id)
  ) data from public.live_bidding_auctions a join public.listings l on l.id=a.listing_id
  left join public.profiles p on p.id=l.owner_id
  where l.status='active' and not l.is_sample and l.certified_at is not null and a.ends_at>now()
  order by a.starts_at limit 100
 ) x
$$;
