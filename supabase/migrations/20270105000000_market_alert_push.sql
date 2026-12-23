create table if not exists public.market_push_subscriptions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid references auth.users(id) on delete cascade,
 endpoint text not null unique,
 subscription jsonb not null,
 preferences jsonb not null default '{}'::jsonb,
 active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists market_push_subscriptions_active_idx on public.market_push_subscriptions(active,updated_at desc);
alter table public.market_push_subscriptions enable row level security;
drop policy if exists market_push_subscriptions_owner on public.market_push_subscriptions;
create policy market_push_subscriptions_owner on public.market_push_subscriptions
 for select to authenticated using (auth.uid()=user_id);
grant select on public.market_push_subscriptions to authenticated;
revoke insert,update,delete on public.market_push_subscriptions from anon,authenticated;
grant all on public.market_push_subscriptions to service_role;

create table if not exists public.market_push_deliveries (
 id uuid primary key default gen_random_uuid(),
 subscription_id uuid not null references public.market_push_subscriptions(id) on delete cascade,
 auction_id uuid not null,
 delivered_at timestamptz not null default now(),
 unique(subscription_id,auction_id)
);
alter table public.market_push_deliveries enable row level security;
revoke all on public.market_push_deliveries from anon,authenticated;
grant all on public.market_push_deliveries to service_role;
