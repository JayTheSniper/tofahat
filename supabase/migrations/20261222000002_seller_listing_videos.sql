begin;

alter table public.listings add column if not exists video_url text;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('listing-videos','listing-videos',true,52428800,array['video/mp4','video/quicktime','video/webm'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

do $$ begin
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='listing_videos_owner_insert') then
  create policy listing_videos_owner_insert on storage.objects for insert to authenticated
   with check(bucket_id='listing-videos' and split_part(name,'/',1)=auth.uid()::text);
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='listing_videos_owner_update') then
  create policy listing_videos_owner_update on storage.objects for update to authenticated
   using(bucket_id='listing-videos' and split_part(name,'/',1)=auth.uid()::text)
   with check(bucket_id='listing-videos' and split_part(name,'/',1)=auth.uid()::text);
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='listing_videos_owner_delete') then
  create policy listing_videos_owner_delete on storage.objects for delete to authenticated
   using(bucket_id='listing-videos' and split_part(name,'/',1)=auth.uid()::text);
 end if;
end $$;

commit;
