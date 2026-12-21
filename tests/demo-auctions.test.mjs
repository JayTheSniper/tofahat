/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoLots, demoMinimum, demoPhase, placeDemoBid, jumpDemo, closeDemo, handoverDemo, reviewDemo, localComparablePrice,
 createStageDemoAuctions,stageDemoPrice,bidOnStageDemo,claimStageDemo,resetStageDemo } from '../lib/arena.ts';
const now=Date.parse('2026-12-20T12:00:00Z');
test('eight independent lots and bid increments',()=>{
 const lots=createDemoLots(now);assert.equal(lots.length,8);
 const r=placeDemoBid(lots[0],'you',demoMinimum(lots[0]),now);
 assert.equal(r.lot.leader,'you');assert.equal(r.extended,false);
 assert.equal(lots[0].leader,null);
 assert.equal(placeDemoBid(r.lot,'other',r.lot.price,now).error,'amount');
});
test('final 3 seconds extend the local deadline by 5 seconds',()=>{
 const lot=jumpDemo(createDemoLots(now)[0],now,3000);
 const r=placeDemoBid(lot,'you',demoMinimum(lot),now);
 assert.equal(r.extended,true);assert.equal(r.lot.endsAt,lot.endsAt+5000);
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

test('homepage stage fallback has eight MENA demo lots and both auction modes',()=>{
 const lots=createStageDemoAuctions(now,['Cairo','Riyadh']);
 assert.equal(lots.length,8);
 assert.ok(lots.every(lot=>lot.demo===true&&['Cairo','Riyadh'].includes(lot.city)));
 assert.ok(lots.some(lot=>lot.auction_type==='ascending'));
 assert.ok(lots.some(lot=>lot.auction_type==='reverse'));
 assert.ok(lots.every(lot=>lot.ends_at>new Date(now).toISOString()));
});

test('stage demo bid increments price and gives a 30 second anti-snipe extension',()=>{
 const lot=createStageDemoAuctions(now)[0];
 const nearEnd={...lot,ends_at:new Date(now+2000).toISOString()};
 const bid=bidOnStageDemo(nearEnd,now);
 assert.equal(bid.demo_bids,1);
 assert.equal(bid.highest_piasters,lot.start_piasters+lot.increment_piasters);
 assert.equal(Date.parse(bid.ends_at),Date.parse(nearEnd.ends_at)+30_000);
});

test('reverse stage demo price drops, can be claimed locally, and can restart',()=>{
 const lot=createStageDemoAuctions(now)[5];
 assert.equal(lot.auction_type,'reverse');
 assert.ok(stageDemoPrice(lot,now+10_000)<stageDemoPrice(lot,now));
 const claim=claimStageDemo(lot,now+10_000);
 assert.equal(claim.demo_claimed,true);
 assert.equal(claim.ends_at,new Date(now+10_000).toISOString());
 const reset=resetStageDemo(claim,now+20_000);
 assert.equal(reset.demo_claimed,false);
 assert.equal(reset.demo_bids,0);
 assert.equal(reset.ends_at,new Date(now+20_000+lot.demo_duration_ms).toISOString());
});
