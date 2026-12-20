create table private.tofahat_terms_acceptances (
 user_id uuid not null references auth.users(id) on delete cascade,
 version text not null,
 accepted_at timestamptz not null default now(),
 primary key(user_id,version)
);
alter table private.tofahat_terms_acceptances enable row level security;
revoke all on private.tofahat_terms_acceptances from public,anon,authenticated;
create function public.accept_tofahat_terms_v1() returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 insert into private.tofahat_terms_acceptances(user_id,version) values(auth.uid(),'2026-12-v1')
 on conflict(user_id,version) do nothing;
end $$;
revoke all on function public.accept_tofahat_terms_v1() from public,anon;
grant execute on function public.accept_tofahat_terms_v1() to authenticated;
