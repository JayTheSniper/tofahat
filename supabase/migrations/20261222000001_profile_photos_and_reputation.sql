begin;

-- Public profile images are optional. Only the owner may replace their own
-- object, and the bucket accepts small, common image formats only.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('profile-photos','profile-photos',true,4194304,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

do $$ begin
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='profile_photos_public_read') then
  create policy profile_photos_public_read on storage.objects for select to anon,authenticated using(bucket_id='profile-photos');
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='profile_photos_owner_insert') then
  create policy profile_photos_owner_insert on storage.objects for insert to authenticated with check(bucket_id='profile-photos' and split_part(name,'/',1)=auth.uid()::text);
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='profile_photos_owner_update') then
  create policy profile_photos_owner_update on storage.objects for update to authenticated using(bucket_id='profile-photos' and split_part(name,'/',1)=auth.uid()::text) with check(bucket_id='profile-photos' and split_part(name,'/',1)=auth.uid()::text);
 end if;
end $$;

create or replace function public.market_reputation_v1(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',p.display_name,'city',p.city,'avatar_url',p.avatar_url,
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

commit;
