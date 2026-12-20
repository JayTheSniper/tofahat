begin;

create table if not exists public.user_consents(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 terms_version text not null,
 privacy_version text not null,
 refund_version text not null,
 accepted_at timestamptz not null default now(),
 created_at timestamptz not null default now(),
 unique(user_id,terms_version,privacy_version,refund_version)
);
alter table public.user_consents enable row level security;
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='user_consents' and policyname='user_consents_owner_select') then
  create policy user_consents_owner_select on public.user_consents for select to authenticated using(user_id=auth.uid());
 end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='user_consents' and policyname='user_consents_owner_insert') then
  create policy user_consents_owner_insert on public.user_consents for insert to authenticated with check(user_id=auth.uid());
 end if;
end $$;
grant select,insert on public.user_consents to authenticated;

commit;
