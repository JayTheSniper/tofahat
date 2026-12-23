import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesRegion, validRegion, regionFromLocation, regionFromCoordinates } from '../lib/regions.ts';
test('region filters support Arabic and English city names',()=>{
 assert.equal(matchesRegion('القاهرة',{region:'EG',city:'Cairo'}),true);
 assert.equal(matchesRegion('Riyadh',{region:'SA',city:''}),true);
 assert.equal(matchesRegion('Dubai',{region:'AE',city:'Dubai'}),true);
 assert.equal(matchesRegion('جدة',{region:'SA',city:'Riyadh'}),false);
 assert.equal(matchesRegion('Dubai',null),true);
});
test('approximate location selects only recognized cities and countries',()=>{
 assert.deepEqual(regionFromLocation('EG','مدينتي'),{region:'EG',city:'Madinaty'});
 assert.deepEqual(regionFromLocation('AE','Dubai'),{region:'AE',city:'Dubai'});
 assert.deepEqual(regionFromLocation('US','Unknown'),{region:'US',city:''});
 assert.equal(regionFromLocation(null,null),null);
 assert.equal(regionFromLocation('XX','Cairo'),null);
});
test('saved selections reject unknown regions and cities',()=>{
 assert.deepEqual(validRegion({region:'SA',city:'Dammam'}),{region:'SA',city:'Dammam'});
 assert.deepEqual(validRegion({region:'AE',city:'Dubai'}),{region:'AE',city:'Dubai'});
 assert.equal(validRegion({region:'EG',city:'Riyadh'}),null);
 assert.equal(validRegion({region:'XX',city:''}),null);
});

test('device coordinates select a nearby supported city without accepting invalid positions',()=>{
 assert.deepEqual(regionFromCoordinates(30.095,31.65),{region:'EG',city:'Madinaty'});
 assert.deepEqual(regionFromCoordinates(24.7136,46.6753),{region:'SA',city:'Riyadh'});
 assert.equal(regionFromCoordinates(0,0),null);
 assert.equal(regionFromCoordinates(100,40),null);
 assert.equal(regionFromCoordinates(NaN,40),null);
});
