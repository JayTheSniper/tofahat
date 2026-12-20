import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesRegion, validRegion } from '../lib/regions.ts';
test('region filters support Arabic and English city names',()=>{
 assert.equal(matchesRegion('القاهرة',{region:'EG',city:'Cairo'}),true);
 assert.equal(matchesRegion('Riyadh',{region:'SA',city:''}),true);
 assert.equal(matchesRegion('جدة',{region:'SA',city:'Riyadh'}),false);
 assert.equal(matchesRegion('Dubai',null),true);
});
test('saved selections reject unknown regions and cities',()=>{
 assert.deepEqual(validRegion({region:'SA',city:'Dammam'}),{region:'SA',city:'Dammam'});
 assert.equal(validRegion({region:'EG',city:'Riyadh'}),null);
 assert.equal(validRegion({region:'XX',city:''}),null);
});
