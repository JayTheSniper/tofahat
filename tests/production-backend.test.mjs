import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

async function database() {
 const db = new PGlite();
 await db.exec(await readFile(new URL('./fixtures/schema.sql', import.meta.url), 'utf8'));
 await db.exec('create table public.descending_auctions(listing_id uuid,status text)');
 await db.exec(await readFile(new URL('../supabase/migrations/20261220050000_tofahat_live_bidding.sql', import.meta.url), 'utf8'));
 const migration = await readFile(new URL('../supabase/migrations/20261222000000_fomodeal_full_production_backend.sql', import.meta.url), 'utf8');
 await db.exec(migration);
 await db.exec(migration);
 const profileMigration=await readFile(new URL('../supabase/migrations/20261222000001_profile_photos_and_reputation.sql',import.meta.url),'utf8');
 await db.exec(profileMigration);
 await db.exec(profileMigration);
 await db.exec(await readFile(new URL('../supabase/migrations/20261225000000_fomodeal_streak_checkins.sql',import.meta.url),'utf8'));
 await db.exec(`create or replace function private.create_order_for_listing(p_listing_id uuid,p_buyer_id uuid,p_offer_id uuid,p_price_piasters bigint,p_tier text)
  returns uuid language plpgsql security definer set search_path='' as $$
  declare seller uuid; result uuid;
  begin
   select owner_id into seller from public.listings where id=p_listing_id and status='active' and not is_sample for update;
   if auth.uid() is null or auth.uid()<>p_buyer_id or seller is null or seller=p_buyer_id or p_offer_id is not null or p_price_piasters is null or p_price_piasters<=0 or p_tier not in ('basic','advanced') then raise exception 'Invalid order'; end if;
   insert into public.orders(listing_id,buyer_id,seller_id,device_price_piasters,buyer_total_due_piasters,seller_receivable_piasters,seller_commission_piasters,buyer_commission_piasters,inspection_fee_piasters)
    values(p_listing_id,p_buyer_id,seller,p_price_piasters,p_price_piasters,p_price_piasters,0,0,0) returning id into result;
   update public.listings set status='reserved' where id=p_listing_id;
   return result;
  end $$`);
 await db.exec("create table public.merchant_accounts(id uuid primary key default gen_random_uuid(),owner_id uuid unique references auth.users(id),store_name text,platform text,status text)");
 await db.exec('alter table public.listings add column merchant_id uuid');
 const marketplaceMigration=await readFile(new URL('../supabase/migrations/20261228000000_fomoos_master_release.sql',import.meta.url),'utf8');
 await db.exec(marketplaceMigration);
 await db.exec(marketplaceMigration);
 const teamMigration=await readFile(new URL('../supabase/migrations/20261229000000_partner_team_wallet_profiles.sql',import.meta.url),'utf8');
 await db.exec(teamMigration);
 await db.exec(teamMigration);
 await db.exec('alter table public.orders add column if not exists created_at timestamptz not null default clock_timestamp()');
 const dailyServicesMigration=await readFile(new URL('../supabase/migrations/20261230000000_daily_commerce_services.sql',import.meta.url),'utf8');
 await db.exec(dailyServicesMigration);
 await db.exec(dailyServicesMigration);
 const shieldMigration=await readFile(new URL('../supabase/migrations/20261230010000_fomo_shield_and_viral_2027.sql',import.meta.url),'utf8');
 await db.exec(shieldMigration);
 await db.exec(shieldMigration);
 return db;
}

test('production contract migration is rerunnable and seller acceptance is atomic', async () => {
 const db = await database();
 try {
  const seller='22222222-2222-4222-8222-222222222222',buyer='11111111-1111-4111-8111-111111111111';
  const listing='44444444-4444-4444-8444-444444444444';
  await db.query('insert into auth.users values ($1),($2)', [seller,buyer]);
  await db.query("insert into public.listings(id,owner_id,title,price_piasters,status,is_sample) values ($1,$2,'iPhone',1000000,'active',false)",[listing,seller]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[seller]);
  const auction=(await db.query('select public.create_live_bidding_v1($1,1000000,5) id',[listing])).rows[0].id;
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  await db.query('select public.place_live_bid_v1($1,1000000,gen_random_uuid())',[auction]);
  const bid=(await db.query('select id from public.live_bidding_bids where auction_id=$1',[auction])).rows[0].id;
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[seller]);
  const offer=(await db.query('select public.accept_live_bid_v1($1,$2) id',[auction,bid])).rows[0].id;
  const row=(await db.query('select status,claimed_offer_id from public.live_bidding_auctions where id=$1',[auction])).rows[0];
  assert.equal(row.status,'accepted'); assert.equal(row.claimed_offer_id,offer);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  await assert.rejects(db.query('select public.place_live_bid_v1($1,1010000,gen_random_uuid())',[auction]));
 } finally { await db.close(); }
});

test('handover QR hash and bag code gate completion and verified reviews', async () => {
 const db=await database();
 try {
  const seller='22222222-2222-4222-8222-222222222222',buyer='11111111-1111-4111-8111-111111111111';
  await db.query('insert into auth.users values ($1),($2)',[seller,buyer]);
  await db.query('insert into public.profiles(id,display_name) values ($1,\'Seller\'),($2,\'Buyer\')',[seller,buyer]);
  const order=(await db.query(`insert into public.orders(listing_id,buyer_id,seller_id,device_price_piasters,seller_type,inspection_tier,
   seller_commission_bps,buyer_commission_bps,seller_commission_piasters,buyer_commission_piasters,inspection_fee_piasters,
   seller_receivable_piasters,buyer_total_due_piasters,engineer_payable_piasters,platform_inspection_revenue_piasters,
   payment_status,order_status) values (gen_random_uuid(),$1,$2,10000,'individual','basic',0,0,0,0,0,10000,10000,0,0,'paid','handover_pending') returning id`,[buyer,seller])).rows[0].id;
  await db.query("select set_config('request.jwt.claim.role','service_role',false)");
  const hash='a'.repeat(64),bag='#FD-AB12';
  await db.query('select private.issue_order_handover_qr_v1($1,$2,$3,$4)',[order,buyer,hash,bag]);
  await assert.rejects(db.query('select private.verify_order_handover_qr_v1($1,$2,$3,$4)',[order,buyer,'b'.repeat(64),bag]));
  await db.query('select private.verify_order_handover_qr_v1($1,$2,$3,$4)',[order,buyer,hash,bag]);
  const completed=(await db.query('select order_status,handover_recorded_at from public.orders where id=$1',[order])).rows[0];
  assert.equal(completed.order_status,'completed'); assert.ok(completed.handover_recorded_at);
  await db.query("select set_config('request.jwt.claim.role','',false)");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  await db.query("select public.create_handover_review_v1($1,5,'Great','Verified handover')",[order]);
  await assert.rejects(db.query("select public.create_handover_review_v1($1,6,'Invalid','Rating')",[order]));
 } finally { await db.close(); }
});


test('public profile photos use an owner-scoped bucket and reputation is review based', async () => {
 const db=await database();
 try{
  const seller='20000000-0000-4000-8000-000000000001';
  await db.query('insert into auth.users(id) values($1)',[seller]);
  await db.query("insert into public.profiles(id,display_name) values($1,'Test seller')",[seller]);
  const photo='https://example.test/storage/profile-photos/'+seller+'/avatar.png';
  await db.query('update public.profiles set avatar_url=$2 where id=$1',[seller,photo]);
  const initial=(await db.query('select public.market_reputation_v1($1) value',[seller])).rows[0].value;
  assert.equal(initial.avatar_url,photo);assert.equal(initial.community_verified,false);
  for(let i=1;i<=20;i++){
   const reviewer='10000000-0000-4000-8000-'+String(i).padStart(12,'0');
   const order='30000000-0000-4000-8000-'+String(i).padStart(12,'0');
   await db.query('insert into auth.users(id) values($1)',[reviewer]);
   await db.query("insert into public.profiles(id,display_name) values($1,'Test reviewer')",[reviewer]);
   await db.query('insert into public.orders(id,buyer_id,seller_id,device_price_piasters,buyer_total_due_piasters) values($1,$2,$3,100,100)',[order,reviewer,seller]);
   await db.query("insert into public.reviews(order_id,reviewer_id,reviewee_id,rating,title,body,verified_handover,moderation_status) values($1,$2,$3,4,'Good','Verified delivery',true,'published')",[order,reviewer,seller]);
   if(i===19){
    const before=(await db.query('select public.market_reputation_v1($1) value',[seller])).rows[0].value;
    assert.equal(before.community_verified,false);
   }
  }
  const result=(await db.query('select public.market_reputation_v1($1) value',[seller])).rows[0].value;
  assert.equal(result.community_verified,true);assert.equal(result.reviewers,20);
  const policies=(await db.query("select count(*)::int n from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'profile_photos_%'")).rows[0].n;
  assert.equal(policies,3);
 }finally{await db.close();}
});

test('master release migration supports handle profiles, five-minute buyer video offers, and delivery-earned partner splits',async()=>{
 const db=await database();
 try{
  const buyer='10000000-0000-4000-8000-000000000101',seller='20000000-0000-4000-8000-000000000101';
  const listing='30000000-0000-4000-8000-000000000101';
  await db.query('insert into auth.users(id) values($1),($2)',[buyer,seller]);
  await db.query("insert into public.profiles(id,display_name) values($1,'Buyer'),($2,'Seller')",[buyer,seller]);
  const handle=(await db.query('select handle from public.profiles where id=$1',[seller])).rows[0].handle;
  const profile=(await db.query('select public.market_reputation_by_handle_v1($1) value',['@'+handle])).rows[0].value;
  assert.equal(profile.name,'Seller');assert.equal(profile.handle,handle);
  await db.query("insert into public.listings(id,owner_id,title,price_piasters,seller_type,status,is_sample,market_category,video_url) values($1,$2,'iPhone 15',250000,'individual','active',false,'phones','https://cdn.test/iphone.mp4')",[listing,seller]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[seller]);
  const sellerCode=(await db.query('select public.my_referral_code_v1() value')).rows[0].value;
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  assert.equal((await db.query('select public.apply_referral_code_v1($1) applied',[sellerCode])).rows[0].applied,true);
  const request=(await db.query("select public.create_buyer_request_v1('iPhone 15','phones','Cairo',300000,'EGP') id")).rows[0].id;
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[seller]);
  const offer=(await db.query('select public.offer_buyer_request_v1($1,$2,\'Camera checked\') id',[request,listing])).rows[0].id;
  const video=(await db.query('select video_url,expires_at from public.buyer_request_offers where id=$1',[offer])).rows[0];
  assert.equal(video.video_url,'https://cdn.test/iphone.mp4');assert.ok(Date.parse(video.expires_at)>Date.now());
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  const order=(await db.query('select public.accept_buyer_request_offer_v1($1) id',[offer])).rows[0].id;
  await db.query("update public.orders set seller_commission_piasters=10000,payment_status='paid',order_status='completed',handover_recorded_at=clock_timestamp() where id=$1",[order]);
  const ledger=await db.query("select bucket,amount_piasters,expires_at from public.partner_wallet_ledger where order_id=$1 order by bucket",[order]);
  assert.equal(ledger.rows.length,2);assert.deepEqual(ledger.rows.map(row=>row.bucket),['cash','credit']);
  assert.ok(Number(ledger.rows[0].amount_piasters)>0&&Number(ledger.rows[1].amount_piasters)>0);assert.ok(ledger.rows[1].expires_at);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[seller]);
  const summary=(await db.query('select public.partner_wallet_summary_v1() value')).rows[0].value;
  assert.equal(summary.referral_code,sellerCode);
  assert.equal(Number(summary.cash_piasters),Number(ledger.rows.find(row=>row.bucket==='cash').amount_piasters));
  await db.query("insert into public.merchant_accounts(owner_id,store_name,platform,status) values($1,'Coffee Shop','custom','active')",[seller]);
  const venue=(await db.query("insert into public.ambient_venues(merchant_id,name,category,city,latitude,longitude) select id,'Cairo Coffee','cafe','Cairo',30.0444,31.2357 from public.merchant_accounts where owner_id=$1 returning id,venue_code",[seller])).rows[0];
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  const checkin=(await db.query('select public.ambient_qr_checkin_v1($1) value',[venue.venue_code])).rows[0].value;
  assert.equal(checkin.venue,'Cairo Coffee');assert.equal(Number(checkin.distance_m),0);
  const progress=(await db.query("select public.ambient_city_progress_v1('Cairo') value")).rows[0].value;
  assert.equal(Number(progress.venues),1);assert.equal(Number(progress.users),1);
 }finally{await db.close();}
});

test('field team activation is OTP-owner scoped and earns only after a paid verified handover',async()=>{
 const db=await database();
 try{
  const rep='20000000-0000-4000-8000-000000000202',owner='20000000-0000-4000-8000-000000000203';
  const buyer='10000000-0000-4000-8000-000000000202',listing='30000000-0000-4000-8000-000000000202';
  await db.query('insert into auth.users(id) values($1),($2),($3)',[rep,owner,buyer]);
  await db.query("insert into public.profiles(id,display_name) values($1,'Field rep'),($2,'Store owner'),($3,'Buyer')",[rep,owner,buyer]);
  await db.query("insert into public.partner_profiles(user_id,tier) values($1,'gold')",[rep]);
  await db.query("insert into public.field_team_members(user_id,member_code) values($1,'rep-202')",[rep]);
  await db.query("select set_config('request.jwt.claim.role','service_role',false)");
  const result=(await db.query("select public.activate_field_store_v1($1,'rep-202','Cafe One','Cairo','cafe',30.1,31.2,25,'merchant-digital-v1') value",[owner])).rows[0].value;
  assert.match(result.venue_code,/^[A-Z0-9]{12}$/);assert.equal(result.already_active,false);
  const repeat=(await db.query("select public.activate_field_store_v1($1,'rep-202','Cafe One','Cairo','cafe',30.1,31.2,25,'merchant-digital-v1') value",[owner])).rows[0].value;
  assert.equal(repeat.already_active,true);
  assert.equal(repeat.commission_valid_until,null);
  const merchant=(await db.query('select id from public.merchant_accounts where owner_id=$1',[owner])).rows[0].id;
  await db.query("insert into public.listings(id,owner_id,title,price_piasters,status,is_sample,merchant_id) values($1,$2,'Coffee',100000,'active',false,$3)",[listing,owner,merchant]);
  const order='40000000-0000-4000-8000-000000000202';
  await db.query("insert into public.orders(id,listing_id,buyer_id,seller_id,device_price_piasters,seller_commission_piasters,buyer_total_due_piasters) values($1,$2,$3,$4,100000,10000,100000)",[order,listing,buyer,owner]);
  await db.query("update public.orders set order_status='handover_pending',payment_status='paid' where id=$1",[order]);
  assert.equal((await db.query('select count(*)::int n from public.field_team_commission_ledger where order_id=$1',[order])).rows[0].n,0);
  await db.query("update public.orders set order_status='completed',handover_recorded_at=clock_timestamp() where id=$1",[order]);
  const activation=(await db.query('select commission_started_at,commission_valid_until from public.field_store_activations')).rows[0];
  assert.ok(activation.commission_started_at);assert.ok(activation.commission_valid_until>activation.commission_started_at);
  const ledger=await db.query("select bucket,amount_piasters,expires_at from public.field_team_commission_ledger where order_id=$1 order by bucket",[order]);
  assert.deepEqual(ledger.rows.map(row=>row.bucket),['cash','credit']);
  assert.deepEqual(ledger.rows.map(row=>Number(row.amount_piasters)),[1100,1100]);
  assert.ok(ledger.rows[1].expires_at);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[rep]);
  const summary=(await db.query("select public.field_team_wallet_summary_v1() value")).rows[0].value;
  assert.equal(summary.stores,1);assert.equal(Number(summary.cash_piasters),1100);assert.equal(Number(summary.credit_piasters),1100);
 }finally{await db.close();}
});

test('Fomo Shield authorizes before shipment and captures only after a matching delivery OTP',async()=>{
 const db=await database();
 try{
  const buyer='10000000-0000-4000-8000-000000000801',seller='20000000-0000-4000-8000-000000000801';
  const listing='30000000-0000-4000-8000-000000000801';
  await db.query('insert into auth.users(id) values($1),($2)',[buyer,seller]);
  await db.query("insert into public.profiles(id,display_name) values($1,'Buyer'),($2,'Seller')",[buyer,seller]);
  await db.query("insert into public.listings(id,owner_id,title,price_piasters,status,is_sample,city,quantity) values($1,$2,'iPhone 16',500000,'active',false,'Cairo',3)",[listing,seller]);
  const order=(await db.query("insert into public.orders(listing_id,buyer_id,seller_id,device_price_piasters,buyer_total_due_piasters,order_status,payment_status) values($1,$2,$3,500000,550000,'awaiting_payment','not_configured') returning id",[listing,buyer,seller])).rows[0].id;
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  const hold=(await db.query("select public.fomo_shield_start_hold_v1($1,'stripe',gen_random_uuid()) value",[order])).rows[0].value;
  assert.equal(hold.state,'pending');assert.equal(Number(hold.amount_minor),550000);
  await db.query("select set_config('request.jwt.claim.role','service_role',false)");
  await db.query("select public.fomo_shield_mark_authorized_v1($1,'pi_authorized_test','acct_connected_test')",[order]);
  const held=(await db.query('select payment_status,fomo_shield_state from public.orders where id=$1',[order])).rows[0];
  assert.equal(held.payment_status,'authorized_hold');assert.equal(held.fomo_shield_state,'authorized_hold');
  await db.query("select public.fomo_shield_store_shipment_v1($1,$2,'1234',$3,'cipher','iv','tag')",[order,seller+'/'+order+'.webm','a'.repeat(64)]);
  await assert.rejects(db.query('select public.fomo_shield_buyer_otp_v1($1)',[order]));
  await db.query("select public.fomo_shield_carrier_shipped_v1('carrier-event-1',$1,'pi_authorized_test','TRACK-123')",[order]);
  const transit=(await db.query('select fomo_shield_state,oto_tracking_id from public.orders where id=$1',[order])).rows[0];
  assert.equal(transit.fomo_shield_state,'in_transit');assert.equal(transit.oto_tracking_id,'TRACK-123');
  const duplicate=(await db.query("select public.fomo_shield_carrier_shipped_v1('carrier-event-1',$1,'pi_authorized_test','TRACK-123') value",[order])).rows[0].value;
  assert.equal(duplicate.duplicate,true);
  const rejected=(await db.query("select public.fomo_shield_check_delivery_v1($1,$2) value",[order,'b'.repeat(64)])).rows[0].value;
  assert.equal(rejected.matched,false);assert.equal(rejected.attempts,1);
  await db.query("select public.fomo_shield_check_delivery_v1($1,$2)",[order,'a'.repeat(64)]);
  await db.query('select public.fomo_shield_record_capture_v1($1)',[order]);
  const finished=(await db.query('select payment_status,order_status,fomo_shield_state,handover_recorded_at from public.orders where id=$1',[order])).rows[0];
  assert.equal(finished.payment_status,'paid');assert.equal(finished.order_status,'completed');assert.equal(finished.fomo_shield_state,'captured');assert.ok(finished.handover_recorded_at);

  const unshipped=(await db.query("insert into public.orders(listing_id,buyer_id,seller_id,device_price_piasters,buyer_total_due_piasters,order_status,payment_status) values($1,$2,$3,500000,550000,'awaiting_payment','not_configured') returning id",[listing,buyer,seller])).rows[0].id;
  await db.query("select set_config('request.jwt.claim.role','',false)");
  await db.query("select public.fomo_shield_start_hold_v1($1,'sandbox',gen_random_uuid())",[unshipped]);
  await db.query("select set_config('request.jwt.claim.role','service_role',false)");
  await db.query("select public.fomo_shield_mark_authorized_v1($1,$2,null)",[unshipped,'sandbox_'+unshipped]);
  await db.query("select public.fomo_shield_store_shipment_v1($1,$2,'1234',$3,'cipher','iv','tag')",[unshipped,seller+'/'+unshipped+'.webm','c'.repeat(64)]);
  await db.query("update private.fomo_shield_holds set shipment_deadline_at=clock_timestamp()-interval '1 second' where order_id=$1",[unshipped]);
  const expired=(await db.query('select * from public.fomo_shield_list_expired_v1()')).rows;
  assert.ok(expired.some(row=>row.order_id===unshipped),'reviewed evidence without carrier scan stays on the expiry list');
  await db.query('select public.fomo_shield_mark_voided_v1($1,false)',[unshipped]);
  assert.equal((await db.query('select fomo_shield_state from public.orders where id=$1',[unshipped])).rows[0].fomo_shield_state,'voided');
 }finally{await db.close();}
});

test('three-person seller-approved squad unlocks a discounted checkout; mayor and 10% credit ledgers are idempotent',async()=>{
 const db=await database();
 try{
  const seller='20000000-0000-4000-8000-000000000901',users=[
   '10000000-0000-4000-8000-000000000901','10000000-0000-4000-8000-000000000902','10000000-0000-4000-8000-000000000903'];
  const listing='30000000-0000-4000-8000-000000000901';
  await db.query('insert into auth.users(id) values($1),($2),($3),($4)',[seller,...users]);
  await db.query("insert into public.profiles(id,display_name) values($1,'Seller'),($2,'Buyer One'),($3,'Buyer Two'),($4,'Buyer Three')",[seller,...users]);
  await db.query("insert into public.listings(id,owner_id,title,price_piasters,status,is_sample,city,quantity) values($1,$2,'Coffee bundle',100000,'active',false,'Madinaty',3)",[listing,seller]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[seller]);
  const created=(await db.query('select public.squad_deal_create_v1($1,20::smallint) value',[listing])).rows[0].value;
  let joined;
  for(const user of users){await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);joined=(await db.query('select public.squad_deal_join_v1($1) value',[created.share_code])).rows[0].value;}
  assert.equal(joined.status,'unlocked');assert.equal(joined.members,3);assert.equal(Number(joined.discounted_price_piasters),80000);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[users[0]]);
  const order=(await db.query('select public.squad_deal_checkout_v1($1,gen_random_uuid()) id',[created.id])).rows[0].id;
  assert.equal(Number((await db.query('select device_price_piasters from public.orders where id=$1',[order])).rows[0].device_price_piasters),80000);
  await db.query("insert into public.partner_wallet_ledger(user_id,order_id,level,bucket,amount_piasters) values($1,$2,1,'cash',100000)",[users[0],order]);
  const converted=(await db.query('select public.convert_partner_cash_to_fomo_v1() value')).rows[0].value;
  assert.equal(Number(converted.cash_converted_piasters),100000);assert.equal(Number(converted.credit_awarded_piasters),110000);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[seller]);
  await db.query("insert into public.merchant_accounts(owner_id,store_name,platform,status) values($1,'Madinaty Cafe','custom','active')",[seller]);
  const venue=(await db.query("insert into public.ambient_venues(merchant_id,name,category,city,latitude,longitude) select id,'Madinaty Cafe','cafe','Madinaty',30,31 from public.merchant_accounts where owner_id=$1 returning id",[seller])).rows[0].id;
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[users[1]]);
  await db.query("insert into public.ambient_checkins(venue_id,user_id,distance_m) values($1,$2,0)",[venue,users[1]]);
  const board=(await db.query("select public.neighborhood_leaderboard_v1('Madinaty') value")).rows[0].value;
  assert.equal(board.neighborhood,'Madinaty');assert.equal(board.leaders[0].user_id,users[1]);assert.equal(board.mayor.display_name,'Buyer Two');
  assert.ok(board.mayor.coffee_voucher_code);assert.equal(board.mayor.voucher_redeemed,false);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[seller]);
  assert.equal((await db.query('select public.redeem_mayor_coffee_voucher_v1($1,$2) value',[board.mayor.coffee_voucher_code,users[1]])).rows[0].value,true);
  assert.equal((await db.query('select public.redeem_mayor_coffee_voucher_v1($1,$2) value',[board.mayor.coffee_voucher_code,users[1]])).rows[0].value,false);
 }finally{await db.close();}
});

test('published verified review threads allow only the reviewed seller to reply',async()=>{
 const db=await database();
 try{
  const seller='20000000-0000-4000-8000-000000000301',buyer='10000000-0000-4000-8000-000000000301';
  await db.query('insert into auth.users(id) values($1),($2)',[seller,buyer]);
  await db.query("insert into public.profiles(id,display_name,completed_deals) values($1,'Threaded seller',3),($2,'Buyer',1)",[seller,buyer]);
  const order='40000000-0000-4000-8000-000000000301';
  await db.query("insert into public.orders(id,buyer_id,seller_id,device_price_piasters,buyer_total_due_piasters,handover_recorded_at,order_status,payment_status) values($1,$2,$3,100,100,clock_timestamp(),'completed','paid')",[order,buyer,seller]);
  const review=(await db.query("insert into public.reviews(order_id,reviewer_id,reviewee_id,rating,title,body,verified_handover,moderation_status) values($1,$2,$3,5,'Great','Verified handover',true,'published') returning id",[order,buyer,seller])).rows[0].id;
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  await assert.rejects(db.query("select public.reply_to_handover_review_v1($1,'I am not the seller')",[review]));
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[seller]);
  await db.query("select public.reply_to_handover_review_v1($1,'Thank you')",[review]);
  const profile=(await db.query('select public.market_reputation_v1($1) value',[seller])).rows[0].value;
  assert.equal(profile.completed_deals,3);assert.equal(profile.reviews[0].replies[0].body,'Thank you');
 }finally{await db.close();}
});

test('daily commerce migration is rerunnable and powers checked-in habits, split links, handoff wall, surplus, and video requests',async()=>{
 const db=await database();
 try{
  const seller='20000000-0000-4000-8000-000000000401',buyer='10000000-0000-4000-8000-000000000401',friend='10000000-0000-4000-8000-000000000402';
  const listing='30000000-0000-4000-8000-000000000401';
  await db.query('insert into auth.users(id) values($1),($2),($3)',[seller,buyer,friend]);
  await db.query("insert into public.profiles(id,display_name,avatar_url) values($1,'Cafe owner',null),($2,'Buyer',null),($3,'Friend',null)",[seller,buyer,friend]);
  await db.query("insert into public.merchant_accounts(owner_id,store_name,platform,status) values($1,'Daily Cafe','custom','active')",[seller]);
  const merchant=(await db.query('select id from public.merchant_accounts where owner_id=$1',[seller])).rows[0].id;
  const venue=(await db.query("insert into public.ambient_venues(merchant_id,name,category,city,latitude,longitude) values($1,'Daily Cafe','cafe','Cairo',30.0444,31.2357) returning id,venue_code",[merchant])).rows[0];
  await db.query("insert into public.listings(id,owner_id,title,price_piasters,seller_type,status,is_sample,market_category,currency,video_url,merchant_id) values($1,$2,'iPhone 15',250000,'merchant','active',false,'electronics','EGP','https://cdn.test/iphone-15.mp4',$3)",[listing,seller,merchant]);
  await db.query("insert into public.pos_inventory(merchant_id,sku,title,price_piasters,quantity,currency,surplus_enabled) values($1,'COFFEE-1','Coffee bag',40000,3,'EGP',true)",[merchant]);

  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  const nearest=(await db.query('select * from public.ambient_nearest_venue_v1(30.0444,31.2357)')).rows[0];
  assert.equal(nearest.id,venue.id);assert.equal(nearest.distance_m,0);
  await db.query('select public.ambient_qr_checkin_v1($1)',[venue.venue_code]);
  const habit=(await db.query("select public.ambient_save_habit_v1($1,'coffee','Oat latte','{\"note\":\"one shot\"}') id",[venue.id])).rows[0].id;
  const requestId=(await db.query('select public.ambient_repeat_habit_v1($1) id',[habit])).rows[0].id;
  assert.equal((await db.query('select status from public.ambient_service_requests where id=$1',[requestId])).rows[0].status,'requested');
  const split=(await db.query("select public.ambient_create_split_bill_v1($1,10000,'EGP',2) value",[venue.id])).rows[0].value;
  assert.equal(Number(split.share_piasters),5000);

  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[friend]);
  const joined=(await db.query('select public.ambient_join_split_bill_v1($1) value',[split.share_code])).rows[0].value;
  assert.equal(Number(joined.participants),2);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[seller]);
  const queue=(await db.query('select * from public.ambient_merchant_requests_v1()')).rows;
  assert.equal(queue.length,1);assert.equal(queue[0].title,'Oat latte');
  await db.query("select public.ambient_update_service_request_v1($1,'accepted')",[requestId]);
  assert.equal((await db.query('select status from public.ambient_service_requests where id=$1',[requestId])).rows[0].status,'accepted');
  const drops=(await db.query("select original_price_piasters,drop_price_piasters,starts_at from public.ambient_surplus_feed_v1('Cairo')")).rows;
  assert.equal(drops.length,1);assert.equal(Number(drops[0].original_price_piasters),40000);assert.equal(Number(drops[0].drop_price_piasters),20000);assert.ok(drops[0].starts_at);

  const order=(await db.query(`insert into public.orders(listing_id,buyer_id,seller_id,device_price_piasters,buyer_total_due_piasters,seller_receivable_piasters,
   seller_commission_piasters,buyer_commission_piasters,inspection_fee_piasters,payment_status,order_status)
   values($1,$2,$3,250000,250000,250000,0,0,0,'paid','handover_pending') returning id`,[listing,buyer,seller])).rows[0].id;
  const wall=(await db.query('select * from public.merchant_live_facewall_v1()')).rows;
  assert.equal(wall.length,1);assert.equal(wall[0].order_id,order);assert.equal(wall[0].customer_name,'Buyer');
  assert.equal((await db.query("select public.merchant_set_handover_station_v1($1,'Table 4') ok",[order])).rows[0].ok,true);
  assert.equal((await db.query('select station from public.merchant_live_facewall_v1()')).rows[0].station,'Table 4');

  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  const buyerRequest=(await db.query("select public.create_buyer_request_v1('iPhone request','electronics','Cairo',300000,'EGP') id")).rows[0].id;
  const deadline=(await db.query('select expires_at from public.buyer_requests where id=$1',[buyerRequest])).rows[0].expires_at;
  assert.ok(Date.parse(deadline)-Date.now()<=5*60*1000&&Date.parse(deadline)>Date.now());
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[seller]);
  await assert.rejects(db.query('select public.offer_buyer_request_video_v1($1,$2,\'\',16)',[buyerRequest,listing]));
  const offer=(await db.query("select public.offer_buyer_request_video_v1($1,$2,'',15) id",[buyerRequest,listing])).rows[0].id;
  assert.equal((await db.query('select video_duration_seconds from public.buyer_request_offers where id=$1',[offer])).rows[0].video_duration_seconds,15);
 }finally{await db.close();}
});
