import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import { PGlite } from '@electric-sql/pglite';
import * as phone from '../lib/phone.ts';
import * as categories from '../lib/market-categories.ts';

const source=await readFile(new URL('../lib/launchpad.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const moduleExports={};
new Function('exports','require',js)(moduleExports,name=>name==='./phone'?phone:categories);
const {launchStoreDetails,launchItemDetails,launchCode}=moduleExports;

test('launch store normalizes contact details and requires agreement',()=>{
 const store={name:'  Cairo Shop ',city:' Cairo ',phone:'+20 100 123 4567',agreement:true,promo:'fomo2027'};
 assert.deepEqual(launchStoreDetails(store),{name:'Cairo Shop',city:'Cairo',phone:'+201001234567',promo:'FOMO2027'});
 assert.equal(launchStoreDetails({...store,agreement:false}),null);
 assert.equal(launchStoreDetails({...store,phone:'123'}),null);
 assert.equal(launchCode('not a code'),'');
});
test('launch item validates the requested format and converts EGP to minor units',()=>{
 const item={sku:'launch-12345678-abcd',title:' iPhone 15 ',category:'phones',condition:'good',mode:'auction',price:1234.56,notes:'  256GB '};
 assert.deepEqual(launchItemDetails(item),{sku:item.sku,title:'iPhone 15',category:'phones',condition:'good',mode:'auction',price:123456,notes:'256GB'});
 for(const changed of [{price:-1},{price:Infinity},{mode:'other'},{condition:'bad'},{category:'bad'},{sku:'bad'}]){
  assert.equal(launchItemDetails({...item,...changed}),null);
 }
});
test('launch migration is repeatable and leaves funded or customized campaigns intact',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create table public.merchant_accounts(id uuid primary key);
   create table public.promo_codes(code text primary key,discount_type text,discount_value_minor bigint,per_user_limit integer,status text,sponsor_budget_minor bigint);
   insert into public.promo_codes values('FOMO2027','fixed',5000,1,'draft',0);`);
  const migration=await readFile(new URL('../supabase/migrations/20270102000000_instant_launchpad_and_promo.sql',import.meta.url),'utf8');
  await db.exec(migration);await db.exec(migration);
  let row=(await db.query("select * from public.promo_codes where code='FOMO2027'")).rows[0];
  assert.equal(row.discount_type,'percent');assert.equal(Number(row.discount_value_minor),50);assert.equal(row.status,'draft');
  await db.exec("update public.promo_codes set discount_type='fixed',discount_value_minor=5000,sponsor_budget_minor=100000,status='active' where code='FOMO2027'");
  await db.exec(migration);row=(await db.query("select * from public.promo_codes where code='FOMO2027'")).rows[0];
  assert.equal(row.discount_type,'fixed');assert.equal(Number(row.sponsor_budget_minor),100000);assert.equal(row.status,'active');
 }finally{await db.close();}
});
