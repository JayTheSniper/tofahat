import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveTofahaTask } from '../lib/tofaha-tasks.ts';

test('Tofaha routes common tasks to existing pages',()=>{
 for(const [input,href] of [['افتح المزادات','/auctions'],['فحص الجهاز','/inspection'],['accessories','/kit'],['wallet','/wallet'],['أبيع تلفوني','/sell']]){
  assert.equal(resolveTofahaTask(input,true).href,href);
 }
});
test('search normalizes Arabic iPhone and encodes user input',()=>{
 assert.equal(resolveTofahaTask('ابحث عن آيفون 15',true).href,'/?q=iPhone%2015#market-list');
 assert.equal(resolveTofahaTask('https://example.com',false).href,'/?q=https%3A%2F%2Fexample.com#market-list');
});
