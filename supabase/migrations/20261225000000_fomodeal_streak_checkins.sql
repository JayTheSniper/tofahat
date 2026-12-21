begin;

alter table public.profiles add column if not exists last_fomo_checkin_on date;

create table if not exists private.fomo_daily_checkins(
 user_id uuid not null references auth.users(id) on delete cascade,
 checkin_on date not null,
 streak integer not null check(streak>0),
 created_at timestamptz not null default clock_timestamp(),
 primary key(user_id,checkin_on)
);
alter table private.fomo_daily_checkins enable row level security;
revoke all on private.fomo_daily_checkins from public,anon,authenticated;

create or replace function public.fomo_daily_streak_status_v1()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare today_utc date; last_checkin date; streak_value integer;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 today_utc:=timezone('UTC',now())::date;
 select c.checkin_on,c.streak into last_checkin,streak_value from private.fomo_daily_checkins c
  where c.user_id=auth.uid() order by c.checkin_on desc limit 1;
 if last_checkin is null or last_checkin<today_utc-1 then streak_value:=0; end if;
 return jsonb_build_object('streak',coalesce(streak_value,0),
  'last_checkin_on',last_checkin,
  'checked_in_today',exists(select 1 from private.fomo_daily_checkins c where c.user_id=auth.uid() and c.checkin_on=today_utc));
end $$;

create or replace function public.claim_fomo_daily_streak_v1()
returns jsonb language plpgsql security definer set search_path='' as $$
declare today_utc date; yesterday_utc date; next_streak integer; last_checkin date; last_streak integer;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 today_utc:=timezone('UTC',clock_timestamp())::date;
 yesterday_utc:=today_utc-1;
 insert into public.profiles(id,display_name) values(auth.uid(),'FomoDeal '||substr(auth.uid()::text,1,8)) on conflict(id) do nothing;
 perform 1 from public.profiles where id=auth.uid() for update;
 if exists(select 1 from private.fomo_daily_checkins c where c.user_id=auth.uid() and c.checkin_on=today_utc) then
  select c.streak into last_streak from private.fomo_daily_checkins c where c.user_id=auth.uid() and c.checkin_on=today_utc;
  return jsonb_build_object('streak',last_streak,'checked_in_today',true,'already_claimed',true);
 end if;
 select c.checkin_on,c.streak into last_checkin,last_streak from private.fomo_daily_checkins c
  where c.user_id=auth.uid() order by c.checkin_on desc limit 1;
 next_streak:=case when last_checkin=yesterday_utc then coalesce(last_streak,0)+1 else 1 end;
 insert into private.fomo_daily_checkins(user_id,checkin_on,streak) values(auth.uid(),today_utc,next_streak);
 update public.profiles set fomo_streak=next_streak,last_fomo_checkin_on=today_utc where id=auth.uid();
 return jsonb_build_object('streak',next_streak,'checked_in_today',true,'already_claimed',false);
end $$;
revoke all on function public.fomo_daily_streak_status_v1(),public.claim_fomo_daily_streak_v1() from public,anon;
grant execute on function public.fomo_daily_streak_status_v1(),public.claim_fomo_daily_streak_v1() to authenticated;

commit;
