import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAppraisal,illustrativeAppraisal} from '../lib/appraisal.ts';
test('accepts a structured appraisal and preserves both currencies',()=>{
 const a=parseAppraisal({title:'iPhone 15 Pro',specs:'256 GB · Titanium',category:'phones',grade:'A',priceEgp:38000,priceSar:2500,durationMinutes:5,notes:'Visible wear'});
 assert.equal(a.priceEgp,38000);assert.equal(a.priceSar,2500);assert.equal(a.specs,'256 GB · Titanium');assert.equal(a.source,'gemini');
});
test('rejects invalid grades and durations and drops unusable prices',()=>{
 const a={title:'Phone',category:'phones',grade:'A',priceEgp:-1,priceSar:Infinity,durationMinutes:15};
 assert.equal(parseAppraisal(a).priceEgp,null);assert.equal(parseAppraisal(a).priceSar,null);
 assert.equal(parseAppraisal({...a,grade:'C'}),null);assert.equal(parseAppraisal({...a,durationMinutes:99}),null);
});
test('fallback never claims image analysis or a SAR quote',()=>{
 const a=illustrativeAppraisal('iPhone 15 Pro',38000);
 assert.equal(a.source,'illustrative');assert.equal(a.grade,'unknown');assert.equal(a.priceSar,null);assert.equal(a.specs,'');
});
