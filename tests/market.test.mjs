import test from 'node:test';
import assert from 'node:assert/strict';
import { commission, commissionBps, money, words } from '../lib/market.ts';
import { samples } from '../lib/samples.ts';
test('seller commissions use integer piasters', () => {
  assert.equal(commissionBps('c2c'),700);
  assert.equal(commissionBps('certified_hub'),450);
  assert.equal(commission(1000000,'c2c'),70000);
  assert.equal(commission(1000000,'certified_hub'),45000);
  assert.equal(commission(101,'c2c'),7);
});
test('sample inventory is uniquely identified and explicitly marked', () => {
  assert.equal(samples.length,8);
  assert.equal(new Set(samples.map(x=>x.id)).size,8);
  assert.ok(samples.every(x=>x.is_sample && x.price_piasters>0));
});
test('locales share keys and format Egyptian currency', () => {
  assert.deepEqual(Object.keys(words.ar).sort(),Object.keys(words.en).sort());
  assert.match(money(50000,'en'),/500.*EGP/);
  assert.match(money(64900,'ar'),/ج.م/);
});
