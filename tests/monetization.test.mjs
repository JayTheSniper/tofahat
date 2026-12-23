import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { allocateRevenue, checkoutPrice, currencyForCountry, partnerBracket } from '../lib/monetization.ts';

test('commission brackets and exact minor-unit allocation',()=>{
 assert.equal(partnerBracket(10).percent,15);
 assert.equal(partnerBracket(11).percent,22);
 assert.equal(partnerBracket(30).percent,22);
 assert.equal(partnerBracket(31).percent,30);
 assert.deepEqual(allocateRevenue(10000,30,10),{treasury:5000,pool:5000,direct:{cash:1500,credit:1500},override:{cash:500,credit:500},reserve:1000});
 const odd=allocateRevenue(101,15,7);
 assert.equal(odd.treasury+odd.pool,101);
 assert.equal(odd.direct.cash+odd.direct.credit+odd.override.cash+odd.override.credit+odd.reserve,odd.pool);
 assert.throws(()=>allocateRevenue(-1,15,7));
 assert.equal(checkoutPrice('boost','EGP',{FOMO_BOOST_PRICE_EGP_MINOR:'25000'}),25000);
 assert.equal(checkoutPrice('verified','USD',{}),null);
 assert.equal(currencyForCountry('SA'),'SAR');
});

test('migration can be applied twice and completed sales post once',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   create schema auth;
   create table auth.users(id uuid primary key);
   create table public.listings(id uuid primary key, owner_id uuid, status text, city text, is_sample boolean, currency text);
   create table public.profiles(id uuid primary key);
   create table public.orders(id uuid primary key,buyer_id uuid,seller_id uuid,listing_id uuid,order_status text,payment_status text,handover_recorded_at timestamptz,seller_commission_piasters bigint);
   create table public.partner_attributions(referred_user_id uuid primary key,referrer_id uuid,recruiter_id uuid,created_at timestamptz default now(),valid_until timestamptz);
   create table public.partner_wallet_ledger(id uuid primary key default gen_random_uuid(),user_id uuid,order_id uuid,level smallint,bucket text,amount_piasters bigint,expires_at timestamptz,unique(order_id,user_id,level,bucket));
  `);
  const migration=await readFile(new URL('../supabase/migrations/20270103000000_monetization_tiers_and_kyc.sql',import.meta.url),'utf8');
  await db.exec(migration);await db.exec(migration);
  const [buyer,seller,partner,recruiter,order]=[1,2,3,4,5].map(n=>'00000000-0000-0000-0000-00000000000'+n);
  await db.query('insert into auth.users select unnest($1::uuid[])',[[buyer,seller,partner,recruiter]]);
  await db.query("insert into public.partner_attributions values($1,$2,$3,now(),now()+interval '1 year')",[buyer,partner,recruiter]);
  await db.query("insert into public.orders values($1,$2,$3,null,'awaiting_payment','pending',null,10000)",[order,buyer,seller]);
  await db.query("update public.orders set order_status='completed',payment_status='paid',handover_recorded_at=now() where id=$1",[order]);
  await db.query("update public.orders set order_status='completed' where id=$1",[order]);
  const ledger=await db.query('select fee_minor,treasury_minor,reward_pool_minor,reserve_minor from private.revenue_stream_ledger');
  assert.equal(ledger.rows.length,1);
  assert.deepEqual(Object.fromEntries(Object.entries(ledger.rows[0]).map(([k,v])=>[k,Number(v)])),{fee_minor:10000,treasury_minor:5000,reward_pool_minor:5000,reserve_minor:2800});
  const rewards=await db.query('select level,bucket,amount_piasters from public.partner_wallet_ledger order by level,bucket');
  assert.equal(rewards.rows.length,4);
  assert.equal(rewards.rows.reduce((n,r)=>n+Number(r.amount_piasters),0),2200);
 }finally{await db.close();}
});
