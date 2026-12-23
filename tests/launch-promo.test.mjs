import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('launch promo migration is repeatable and preserves campaign settings',async()=>{
  const db=new PGlite();
  try{
    await db.exec(await readFile(new URL('./fixtures/schema.sql',import.meta.url),'utf8'));
    await db.exec(await readFile(new URL('../supabase/migrations/20261220001858_tofahat_v4_fees.sql',import.meta.url),'utf8'));
    const migration=await readFile(new URL('../supabase/migrations/20270101000000_fomodeal_launch_promo.sql',import.meta.url),'utf8');
    await db.exec(migration);
    const initial=(await db.query("select status,sponsor_budget_minor,discount_value_minor from public.promo_codes where code='FOMO2027' ")).rows[0];
    assert.equal(initial.status,'draft');
    assert.equal(Number(initial.sponsor_budget_minor),0);
    assert.equal(Number(initial.discount_value_minor),5000);
    await db.exec("update public.promo_codes set status='active',sponsor_budget_minor=100000 where code='FOMO2027'");
    await db.exec(migration);
    const rows=(await db.query("select status,sponsor_budget_minor from public.promo_codes where code='FOMO2027' ")).rows;
    assert.equal(rows.length,1);
    assert.equal(rows[0].status,'active');
    assert.equal(Number(rows[0].sponsor_budget_minor),100000);
  }finally{await db.close();}
});
