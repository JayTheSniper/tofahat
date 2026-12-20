import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoLots, demoMinimum, demoPhase, placeDemoBid, jumpDemo, closeDemo, handoverDemo, reviewDemo, localComparablePrice } from '../lib/arena.ts';
const now=Date.parse('2026-12-20T12:00:00Z');
test('eight independent lots and bid increments',()=>{
 const lots=createDemoLots(now);assert.equal(lots.length,8);
 const r=placeDemoBid(lots[0],'you',demoMinimum(lots[0]),now);
 assert.equal(r.lot.leader,'you');assert.equal(r.extended,false);
 assert.equal(lots[0].leader,null);
 assert.equal(placeDemoBid(r.lot,'other',r.lot.price,now).error,'amount');
});
test('final 30 seconds extend the local deadline by 30 seconds',()=>{
 const lot=jumpDemo(createDemoLots(now)[0],now,15000);
 const r=placeDemoBid(lot,'you',demoMinimum(lot),now);
 assert.equal(r.extended,true);assert.equal(r.lot.endsAt,lot.endsAt+30000);
 assert.equal(r.lot.overtime,1);
});
test('local winner can complete handover and review',()=>{
 const lot=createDemoLots(now)[0];
 const bid=placeDemoBid(lot,'you',demoMinimum(lot),now).lot;
 const closed=closeDemo(bid,now);assert.equal(demoPhase(closed,now),'won');
 const handed=handoverDemo(closed,now);assert.equal(demoPhase(handed,now),'handed-over');
 assert.equal(reviewDemo(handed,now,0,'').stage,'handed-over');
 const reviewed=reviewDemo(handed,now,5,'Great');
 assert.equal(reviewed.stage,'reviewed');assert.equal(reviewed.rating,5);
 assert.equal(placeDemoBid(closed,'other',demoMinimum(closed),now).error,'closed');
});

test('local reference prices are limited to matching illustrative lots',()=>{
 assert.equal(localComparablePrice('iPhone 16 Pro Max'),4650000);
 assert.equal(localComparablePrice('unknown vehicle'),null);
});
