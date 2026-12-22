import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('reverse-drop repair migration is idempotent and returns only eligible live listings', async () => {
  const db = new PGlite();
  try {
    await db.exec(await readFile(new URL('./fixtures/schema.sql', import.meta.url), 'utf8'));
    await db.exec('create table public.profiles (id uuid primary key, display_name text);');
    const migration = await readFile(new URL('../supabase/migrations/20261226000000_fomoos_2027_complete.sql', import.meta.url), 'utf8');
    await db.exec(migration);
    await db.exec(migration);

    const seller = '22222222-2222-4222-8222-222222222222';
    const verifiedListing = '44444444-4444-4444-8444-444444444444';
    const hiddenListing = '55555555-5555-4555-8555-555555555555';
    await db.query('insert into auth.users(id) values ($1)', [seller]);
    await db.query('insert into public.profiles(id,display_name) values ($1,$2)', [seller, 'Verified seller']);
    await db.query(
      "insert into public.listings(id,owner_id,title,price_piasters,status,is_sample,seller_type,certified_at) values ($1,$2,'Certified phone',100000,'active',false,'c2c',now()),($3,$2,'Unverified phone',100000,'active',false,'c2c',null)",
      [verifiedListing, seller, hiddenListing],
    );
    await db.query(
      "insert into public.reverse_drop_auctions(listing_id,seller_id,ends_at,start_price_piasters,floor_price_piasters,drop_piasters_per_second) values ($1,$2,now()+interval '2 minutes',100000,70000,1000),($3,$2,now()+interval '2 minutes',100000,70000,1000)",
      [verifiedListing, seller, hiddenListing],
    );

    const result = (await db.query('select public.reverse_drop_feed_v1() feed')).rows[0].feed;
    assert.equal(result.length, 1);
    assert.equal(result[0].listing_id, verifiedListing);
    assert.equal(result[0].seller_name, 'Verified seller');
    assert.ok(result[0].current_price_piasters <= result[0].start_piasters);
    assert.ok(result[0].current_price_piasters >= result[0].floor_price_piasters);
    const grants = (await db.query("select has_function_privilege('anon','public.reverse_drop_feed_v1()','EXECUTE') as anon_exec, has_function_privilege('authenticated','public.reverse_drop_feed_v1()','EXECUTE') as auth_exec")).rows[0];
    assert.equal(grants.anon_exec, true);
    assert.equal(grants.auth_exec, true);
    const rls = (await db.query("select relrowsecurity from pg_class where oid='public.reverse_drop_auctions'::regclass")).rows[0].relrowsecurity;
    assert.equal(rls, true);
  } finally {
    await db.close();
  }
});
