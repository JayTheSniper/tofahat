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
 const profileMigration=await readFile(new URL('../supabase/migrations/20261223000000_profile_photos_and_reputation.sql',import.meta.url),'utf8');
 await db.exec(profileMigration);
 await db.exec(profileMigration);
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
