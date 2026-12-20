-- Physical device certification. Existing sample records remain a device guide.
alter table public.listings add column certified_at timestamptz;
create table private.listing_certification_audit (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id),
  checks jsonb not null,
  reviewed_at timestamptz not null default now()
);
alter table private.listing_certification_audit enable row level security;
revoke all on private.listing_certification_audit from public, anon, authenticated;

create function private.guard_device_certification() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if current_user in ('authenticated','anon') then new.certified_at := null; end if;
  else
    if current_user in ('authenticated','anon') and new.certified_at is distinct from old.certified_at then
      raise exception 'Certification requires an administrator' using errcode='42501';
    end if;
    if row(new.title,new.brand,new.model,new.condition,new.description,new.image_url,new.image_urls,
           new.battery_health_percent,new.storage_gb,new.color)
       is distinct from
       row(old.title,old.brand,old.model,old.condition,old.description,old.image_url,old.image_urls,
           old.battery_health_percent,old.storage_gb,old.color) then
      new.certified_at := null;
    end if;
  end if;
  return new;
end $$;
create trigger device_certification_guard before insert or update on public.listings
for each row execute function private.guard_device_certification();

alter policy "public can view active listings" on public.listings
using ((status='active' and (is_sample or certified_at is not null)) or owner_id=(select auth.uid()));
create policy "administrators review listings" on public.listings for select to authenticated
using ((select public.current_user_is_admin()));

create function public.certify_listing_v1(p_listing uuid,p_checks jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(public.current_user_is_admin(),false) then
    raise exception 'Administrator required' using errcode='42501';
  end if;
  if p_checks is null or not (p_checks @> '{"identity":true,"activation_lock":true,"display":true,"battery":true,"cameras":true,"body":true}'::jsonb) then
    raise exception 'All physical checks are required' using errcode='22023';
  end if;
  perform 1 from public.listings where id=p_listing and not is_sample and status='active' for update;
  if not found then raise exception 'Listing unavailable'; end if;
  update public.listings set certified_at=now() where id=p_listing;
  insert into private.listing_certification_audit(listing_id,reviewer_id,checks)
  values(p_listing,auth.uid(),p_checks);
end $$;
revoke all on function public.certify_listing_v1(uuid,jsonb) from public,anon;
grant execute on function public.certify_listing_v1(uuid,jsonb) to authenticated;

create function private.require_certified_listing() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.listings where id=new.listing_id and status='active'
                 and not is_sample and certified_at is not null) then
    raise exception 'A certified device is required' using errcode='42501';
  end if;
  return new;
end $$;
create trigger certified_offer before insert on public.offers for each row execute function private.require_certified_listing();
create trigger certified_order before insert on public.orders for each row execute function private.require_certified_listing();
create trigger certified_live_auction before insert on public.live_bidding_auctions for each row execute function private.require_certified_listing();
create trigger certified_descending_auction before insert on public.descending_auctions for each row execute function private.require_certified_listing();
revoke all on function private.guard_device_certification(), private.require_certified_listing() from public,anon,authenticated;
