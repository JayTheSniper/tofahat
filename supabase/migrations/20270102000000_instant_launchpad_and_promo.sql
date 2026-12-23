-- Store launch details without changing the existing merchant or order ledgers.
alter table public.merchant_accounts
 add column if not exists contact_phone text,
 add column if not exists launch_promo_code text,
 add column if not exists launch_agreement_version text,
 add column if not exists launch_agreed_at timestamptz;

-- Keep an operator's funded or customized campaign intact. The default seed is
-- converted to a percentage offer, and can be activated after funding.
update public.promo_codes
 set discount_type='percent',discount_value_minor=50,
     status='draft'
 where code='FOMO2027' and status='draft' and discount_type='fixed'
   and discount_value_minor=5000 and coalesce(sponsor_budget_minor,0)=0;

insert into public.promo_codes(code,discount_type,discount_value_minor,per_user_limit,status,sponsor_budget_minor)
 values('FOMO2027','percent',50,1,'draft',0)
 on conflict(code) do nothing;
