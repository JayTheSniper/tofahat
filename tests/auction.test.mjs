/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('live bidding enforces ownership, price, expiry and privacy',async()=>{
 const db=new PGlite();
 try{
  await db.exec(await readFile(new URL('./fixtures/schema.sql',import.meta.url),'utf8'));
  await db.exec('create table public.descending_auctions(listing_id uuid,status text)');
  await db.exec(await readFile(new URL('../supabase/migrations/20261220050000_tofahat_live_bidding.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/20261222000000_fomodeal_full_production_backend.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/20261224000000_fomodeal_live_market_discovery.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/20261225010000_fomodeal_30s_anti_snipe.sql',import.meta.url),'utf8'));
  const seller='22222222-2222-4222-8222-222222222222',buyer='11111111-1111-4111-8111-111111111111',
   other='33333333-3333-4333-8333-333333333333',listing='44444444-4444-4444-8444-444444444444',
   request='55555555-5555-4555-8555-555555555555';
  await db.query('insert into auth.users values ($1),($2),($3)',[seller,buyer,other]);
  await db.query("insert into public.listings(id,owner_id,title,price_piasters,status,is_sample) values ($1,$2,'iPhone',2000000,'active',false)",[listing,seller]);
  await assert.rejects(db.query('select public.create_live_bidding_v1($1,1000000,5)',[listing]));
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[seller]);
  const id=(await db.query('select public.create_live_bidding_v1($1,1000000,5) id',[listing])).rows[0].id;
  await assert.rejects(db.query('select public.place_live_bid_v1($1,1000000,$2)',[id,request]));
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  await db.query("update public.live_bidding_auctions set ends_at=clock_timestamp()+interval '2 seconds' where id=$1",[id]);
  const result=(await db.query('select public.place_live_bid_v2($1,1000000,$2) result',[id,request])).rows[0].result;
  assert.equal(result.extended,true,'final-30-second bid extends the server deadline without an upfront hold');
  assert.equal(result.highest_piasters,1000000);
  const extended=(await db.query("select ends_at>clock_timestamp()+interval '30 seconds' ok from public.live_bidding_auctions where id=$1",[id])).rows[0].ok;
  assert.equal(extended,true,'server extends the final bid deadline by thirty seconds');
  const broadcast=(await db.query('select highest_piasters,bidder_count from public.live_auction_updates where auction_id=$1',[id])).rows[0];
  assert.equal(broadcast.highest_piasters,1000000);assert.equal(broadcast.bidder_count,1);
  await db.query('select public.place_live_bid_v1($1,1000000,$2)',[id,request]);
  await db.query('select public.place_live_bid_v1($1,1000000,$2)',[id,request]);
  await assert.rejects(db.query('select public.place_live_bid_v1($1,1000000,gen_random_uuid())',[id]));
  await assert.rejects(db.query('select public.claim_live_bidding_v1($1)',[id]));
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);
  await db.query('select public.place_live_bid_v1($1,1010000,gen_random_uuid())',[id]);
  const feed=(await db.query('select public.live_bidding_feed_v1() f')).rows[0].f;
  assert.equal(feed.auctions[0].highest_piasters,1010000);
  assert.equal(feed.auctions[0].events.length,2);
  assert.ok(!JSON.stringify(feed).includes(other));
  await db.query("update public.live_bidding_auctions set starts_at=now()-interval '10 minutes',ends_at=now()-interval '1 minute' where id=$1",[id]);
  await assert.rejects(db.query('select public.place_live_bid_v1($1,1020000,gen_random_uuid())',[id]));
  const offer=(await db.query('select public.claim_live_bidding_v1($1) id',[id])).rows[0].id;
  assert.equal((await db.query('select public.claim_live_bidding_v1($1) id',[id])).rows[0].id,offer);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  await assert.rejects(db.query('select public.claim_live_bidding_v1($1)',[id]));
 }finally{await db.close();}
});

test('auto-max bids are private, bounded by the ceiling, and respect available held funds',async()=>{
 const db=new PGlite();
 try{
  await db.exec(await readFile(new URL('./fixtures/schema.sql',import.meta.url),'utf8'));
  await db.exec('create table public.descending_auctions(listing_id uuid,status text)');
  await db.exec(await readFile(new URL('../supabase/migrations/20261220050000_tofahat_live_bidding.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/20261222000000_fomodeal_full_production_backend.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/20261224000000_fomodeal_live_market_discovery.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/20261225010000_fomodeal_30s_anti_snipe.sql',import.meta.url),'utf8'));
  await db.exec('create table private.escrow_credits(user_id uuid,amount_piasters bigint,held boolean)');
  await db.exec('create table private.bid_reservations(user_id uuid,auction_id uuid,amount_piasters bigint)');
  await db.exec(await readFile(new URL('../supabase/migrations/20261231000000_live_auction_auto_max.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/20261231000000_live_auction_auto_max.sql',import.meta.url),'utf8'));
  const seller='22222222-2222-4222-8222-222222222222',buyer='11111111-1111-4111-8111-111111111111',
   other='33333333-3333-4333-8333-333333333333',poor='66666666-6666-4666-8666-666666666666',
   listing='44444444-4444-4444-8444-444444444444';
  await db.query('insert into auth.users values ($1),($2),($3),($4)',[seller,buyer,other,poor]);
  await db.query('insert into private.escrow_credits values ($1,2000000,true),($2,2000000,true)',[buyer,other]);
  await db.query("insert into public.listings(id,owner_id,title,price_piasters,status,is_sample) values ($1,$2,'iPhone',1000000,'active',false)",[listing,seller]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[seller]);
  const auction=(await db.query('select public.create_live_bidding_v1($1,1000000,5) id',[listing])).rows[0].id;
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  const enabled=(await db.query('select public.set_live_auto_bid_v1($1,1055000,true) result',[auction])).rows[0].result;
  assert.equal(enabled.enabled,true);assert.equal(enabled.bid_placed,true);
  const ownState=(await db.query('select public.get_live_auto_bid_state_v1($1) result',[auction])).rows[0].result;
  assert.deepEqual(ownState,{enabled:true},'private max amount is not returned');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);
  const counter=(await db.query('select public.place_live_bid_v2($1,1010000,gen_random_uuid()) result',[auction])).rows[0].result;
  assert.equal(counter.highest_piasters,1020000,'proxy auto-bid adds one increment');
  assert.equal(counter.is_leading,false,'manual bidder is outbid by the proxy');
  const capped=(await db.query('select public.place_live_bid_v2($1,1050000,gen_random_uuid()) result',[auction])).rows[0].result;
  assert.equal(capped.highest_piasters,1050000,'auto bidder does not answer with an increment above its ceiling');
  assert.equal(capped.is_leading,true,'manual bidder leads below the private ceiling when the next increment would exceed it');
  const feed=(await db.query('select public.live_bidding_feed_v1() result')).rows[0].result;
  assert.ok(!JSON.stringify(feed).includes('1055000'),'auto ceiling is not exposed in the public feed');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[buyer]);
  await db.query('select public.set_live_auto_bid_v1($1,null,false)',[auction]);
  assert.deepEqual((await db.query('select public.get_live_auto_bid_state_v1($1) result',[auction])).rows[0].result,{enabled:false});
  await assert.rejects(db.query('select public.set_live_auto_bid_v1($1,1000000,true)',[auction]),/Maximum must cover the next bid/);

  await db.exec('create table public.merchant_accounts(id uuid primary key,status text not null)');
  await db.exec('create table public.ambient_venues(id uuid primary key,merchant_id uuid not null,name text not null,category text not null,city text not null,latitude double precision not null,longitude double precision not null,active boolean not null)');
  await db.query('insert into public.merchant_accounts values ($1,\'active\'),($2,\'paused\')',[
   '77777777-7777-4777-8777-777777777777','88888888-8888-4888-8888-888888888888']);
  await db.query('insert into public.ambient_venues values ($1,$2,\'Madinaty Cafe\',\'cafe\',\'Madinaty\',0.001,0,true),($3,$4,\'Paused Cafe\',\'cafe\',\'Madinaty\',0.0001,0,true)',[
   '99999999-9999-4999-8999-999999999999','77777777-7777-4777-8777-777777777777',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','88888888-8888-4888-8888-888888888888']);
  const nearest=(await db.query('select * from public.ambient_nearest_venue_card_v1(0,0)')).rows[0];
  assert.equal(nearest.name,'Madinaty Cafe');assert.ok(nearest.distance_m<300);
  assert.equal(Object.hasOwn(nearest,'latitude'),false,'public nearest response omits venue coordinates');
  await assert.rejects(db.query('select * from public.ambient_nearest_venue_card_v1(91,0)'),/Invalid location/);
 }finally{await db.close();}
});
