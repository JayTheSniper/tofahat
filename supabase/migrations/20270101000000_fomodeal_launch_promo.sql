-- Launch code for checkout. An operator must fund and activate the campaign
-- before it can be redeemed. Existing campaign settings are preserved.
insert into public.promo_codes(code,discount_type,discount_value_minor,per_user_limit,status,sponsor_budget_minor)
values ('FOMO2027','fixed',5000,1,'draft',0)
on conflict (code) do nothing;
