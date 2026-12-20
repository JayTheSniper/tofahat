alter table public.listings drop constraint if exists listings_market_category_check;
alter table public.listings add constraint listings_market_category_check
 check(market_category in ('phones','accessories','computers','audio','gaming','appliances','electronics'));
