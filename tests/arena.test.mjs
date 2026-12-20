import test from 'node:test';
import assert from 'node:assert/strict';
import { countdown, auctionMode, recommendMode, scoutAuctions } from '../lib/arena.ts';
test('countdown clamps and formats server deadlines',()=>{
 assert.equal(countdown('2026-01-01T00:01:05Z',Date.parse('2026-01-01T00:00:00Z')),'01:05');
 assert.equal(countdown('2026-01-01T00:00:00Z',Date.parse('2026-01-01T00:01:00Z')),'00:00');
 assert.equal(countdown('invalid',0),'—');
});
test('duration labels and activity recommendations',()=>{
 assert.equal(auctionMode('2026-01-01T00:00:00Z','2026-01-01T00:05:00Z'),'rush');
 assert.equal(recommendMode(8,12),'rush');
 assert.equal(recommendMode(1,23),'offpeak');
 assert.equal(recommendMode(3,12),'standard');
});
test('scout matches Arabic cities and sorts actual active prices',()=>{
 const a={title:'iPhone 15 Pro',city:'Cairo',category:'phones',starts_at:'2026-01-01T00:00:00Z',ends_at:'2026-01-01T01:00:00Z',highest_piasters:null};
 const rows=[{...a,id:'2',start_piasters:200},{...a,id:'1',start_piasters:100}];
 assert.deepEqual(scoutAuctions(rows,'أرخص آيفون في القاهرة',Date.parse('2026-01-01T00:30:00Z')).map(x=>x.id),['1','2']);
});
