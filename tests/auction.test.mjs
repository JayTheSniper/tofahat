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
