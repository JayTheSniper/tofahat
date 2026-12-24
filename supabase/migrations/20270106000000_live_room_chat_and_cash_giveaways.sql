begin;

-- Real room activity: signed-in presence, short public messages, and seller-run
-- Fomo Cash giveaways. Public activity never exposes account email or phone.
create table if not exists public.live_room_messages (
 id uuid primary key default gen_random_uuid(),
 listing_id uuid not null references public.listings(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(length(btrim(body)) between 1 and 240),
 created_at timestamptz not null default clock_timestamp()
);
create index if not exists live_room_messages_recent_idx on public.live_room_messages(listing_id,created_at desc);
alter table public.live_room_messages enable row level security;
revoke all on public.live_room_messages from public,anon,authenticated;
grant select on public.live_room_messages to anon,authenticated;
drop policy if exists live_room_messages_public_read on public.live_room_messages;
create policy live_room_messages_public_read on public.live_room_messages for select to anon,authenticated
 using(exists(select 1 from public.listings l where l.id=listing_id and l.status='active' and not l.is_sample));

create table if not exists public.live_room_presence (
 listing_id uuid not null references public.listings(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 seen_at timestamptz not null default clock_timestamp(),
 primary key(listing_id,user_id)
);
create index if not exists live_room_presence_recent_idx on public.live_room_presence(listing_id,seen_at desc);
alter table public.live_room_presence enable row level security;
revoke all on public.live_room_presence from public,anon,authenticated;

create or replace function public.live_room_touch_v1(p_listing uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare active_count integer;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if not exists(select 1 from public.listings where id=p_listing and status='active' and not is_sample) then
  raise exception 'Room unavailable' using errcode='55000';
 end if;
 insert into public.live_room_presence(listing_id,user_id,seen_at) values(p_listing,auth.uid(),clock_timestamp())
  on conflict(listing_id,user_id) do update set seen_at=excluded.seen_at;
 select count(*)::integer into active_count from public.live_room_presence
  where listing_id=p_listing and seen_at>clock_timestamp()-interval '90 seconds';
 return active_count;
end $$;
revoke all on function public.live_room_touch_v1(uuid) from public,anon;
grant execute on function public.live_room_touch_v1(uuid) to authenticated;

create or replace function public.live_room_send_v1(p_listing uuid,p_body text)
returns uuid language plpgsql security definer set search_path='' as $$
declare message_id uuid; clean_body text:=btrim(coalesce(p_body,''));
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if length(clean_body) not between 1 and 240 or clean_body ~ '[[:cntrl:]]' then
  raise exception 'Message must be 1 to 240 characters' using errcode='22023';
 end if;
 if not exists(select 1 from public.listings where id=p_listing and status='active' and not is_sample) then
  raise exception 'Room unavailable' using errcode='55000';
 end if;
 if exists(select 1 from public.live_room_messages where sender_id=auth.uid() and created_at>clock_timestamp()-interval '2 seconds') then
  raise exception 'Please wait before sending another message' using errcode='22023';
 end if;
 insert into public.live_room_messages(listing_id,sender_id,body) values(p_listing,auth.uid(),clean_body) returning id into message_id;
 return message_id;
end $$;
revoke all on function public.live_room_send_v1(uuid,text) from public,anon;
grant execute on function public.live_room_send_v1(uuid,text) to authenticated;

create table if not exists public.live_cash_giveaways (
 id uuid primary key default gen_random_uuid(),
 listing_id uuid not null references public.listings(id) on delete cascade,
 seller_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(length(btrim(title)) between 3 and 120),
 prize text not null check(length(btrim(prize)) between 3 and 200),
 starts_at timestamptz not null default clock_timestamp(),
 ends_at timestamptz not null,
 status text not null default 'live' check(status in ('live','closed')),
 winner_id uuid references auth.users(id) on delete set null,
 drawn_at timestamptz,
 created_at timestamptz not null default clock_timestamp(),
 check(ends_at>starts_at)
);
create index if not exists live_cash_giveaways_active_idx on public.live_cash_giveaways(ends_at desc) where status='live';
alter table public.live_cash_giveaways enable row level security;
revoke all on public.live_cash_giveaways from public,anon,authenticated;
grant select on public.live_cash_giveaways to anon,authenticated;
drop policy if exists live_cash_giveaways_public_read on public.live_cash_giveaways;
create policy live_cash_giveaways_public_read on public.live_cash_giveaways for select to anon,authenticated
 using(status='live' or seller_id=auth.uid());

create table if not exists public.live_cash_giveaway_entries (
 giveaway_id uuid not null references public.live_cash_giveaways(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 entered_at timestamptz not null default clock_timestamp(),
 primary key(giveaway_id,user_id)
);
alter table public.live_cash_giveaway_entries enable row level security;
revoke all on public.live_cash_giveaway_entries from public,anon,authenticated;
grant select on public.live_cash_giveaway_entries to authenticated;
drop policy if exists live_cash_giveaway_entry_owner_read on public.live_cash_giveaway_entries;
create policy live_cash_giveaway_entry_owner_read on public.live_cash_giveaway_entries for select to authenticated using(user_id=auth.uid());

create or replace function public.create_live_cash_giveaway_v1(p_listing uuid,p_title text,p_prize text,p_minutes integer default 5)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; seller uuid:=auth.uid(); clean_title text:=btrim(coalesce(p_title,'')); clean_prize text:=btrim(coalesce(p_prize,''));
begin
 if seller is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if length(clean_title) not between 3 and 120 or length(clean_prize) not between 3 and 200 or p_minutes not between 1 and 60 then
  raise exception 'Enter valid giveaway details' using errcode='22023';
 end if;
 if not exists(select 1 from public.listings where id=p_listing and owner_id=seller and status='active' and not is_sample) then
  raise exception 'Active listing required' using errcode='42501';
 end if;
 insert into public.live_cash_giveaways(listing_id,seller_id,title,prize,ends_at)
  values(p_listing,seller,clean_title,clean_prize,clock_timestamp()+make_interval(mins=>p_minutes)) returning id into result;
 return result;
end $$;
revoke all on function public.create_live_cash_giveaway_v1(uuid,text,text,integer) from public,anon;
grant execute on function public.create_live_cash_giveaway_v1(uuid,text,text,integer) to authenticated;

create or replace function public.enter_live_cash_giveaway_v1(p_giveaway uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare event public.live_cash_giveaways; participant_count integer;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 select * into event from public.live_cash_giveaways where id=p_giveaway for update;
 if not found or event.status<>'live' or event.starts_at>clock_timestamp() or event.ends_at<=clock_timestamp() or event.seller_id=auth.uid() then
  raise exception 'Giveaway is not accepting entries' using errcode='55000';
 end if;
 insert into public.live_cash_giveaway_entries(giveaway_id,user_id) values(event.id,auth.uid()) on conflict do nothing;
 select count(*)::integer into participant_count from public.live_cash_giveaway_entries where giveaway_id=event.id;
 return participant_count;
end $$;
revoke all on function public.enter_live_cash_giveaway_v1(uuid) from public,anon;
grant execute on function public.enter_live_cash_giveaway_v1(uuid) to authenticated;

create or replace function public.live_cash_giveaway_count_v1(p_giveaway uuid)
returns integer language sql stable security definer set search_path='' as $$
 select count(*)::integer from public.live_cash_giveaway_entries e join public.live_cash_giveaways g on g.id=e.giveaway_id
 where g.id=p_giveaway and g.status='live' and g.ends_at>statement_timestamp()
$$;
revoke all on function public.live_cash_giveaway_count_v1(uuid) from public;
grant execute on function public.live_cash_giveaway_count_v1(uuid) to anon,authenticated;

create or replace function public.draw_live_cash_giveaway_v1(p_giveaway uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare event public.live_cash_giveaways; chosen uuid;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 select * into event from public.live_cash_giveaways where id=p_giveaway for update;
 if not found or event.seller_id<>auth.uid() then raise exception 'Seller required' using errcode='42501'; end if;
 if event.status='closed' then return event.winner_id; end if;
 if event.ends_at>clock_timestamp() then raise exception 'Giveaway is still active' using errcode='55000'; end if;
 select user_id into chosen from public.live_cash_giveaway_entries where giveaway_id=event.id order by random() limit 1;
 update public.live_cash_giveaways set status='closed',winner_id=chosen,drawn_at=clock_timestamp() where id=event.id;
 return chosen;
end $$;
revoke all on function public.draw_live_cash_giveaway_v1(uuid) from public,anon;
grant execute on function public.draw_live_cash_giveaway_v1(uuid) to authenticated;

do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='live_room_messages') then
   execute 'alter publication supabase_realtime add table public.live_room_messages';
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='live_cash_giveaways') then
   execute 'alter publication supabase_realtime add table public.live_cash_giveaways';
  end if;
 end if;
end $$;

commit;
