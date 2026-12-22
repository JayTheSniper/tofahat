import test from 'node:test';
import assert from 'node:assert/strict';
import {stageIndex,moveStage,galleryUrls,finalCountdownWord,shouldShowFinalCountdown} from '../lib/swipe-stage.ts';
test('snap position tracks the nearest slide and clamps at the ends',()=>{
 assert.equal(stageIndex(755,750,8),1);assert.equal(stageIndex(-80,750,8),0);
 assert.equal(stageIndex(99999,750,8),7);assert.equal(stageIndex(3,0,0),0);
});
test('keyboard navigation stays inside the feed',()=>{
 assert.equal(moveStage(0,-1,8),0);assert.equal(moveStage(7,1,8),7);assert.equal(moveStage(2,1,8),3);
});
test('gallery keeps unique HTTPS images in display order',()=>{
 assert.deepEqual(galleryUrls(['https://a.test/1','https://a.test/2',''], 'https://a.test/1'),
  ['https://a.test/1','https://a.test/2']);
});
test('spoken final countdown stays localized and bounded',()=>{
 assert.equal(finalCountdownWord(10,'ar'),'عشرة');
 assert.equal(finalCountdownWord(1,'en'),'one');
 assert.equal(finalCountdownWord(0,'ar'),'انتهى المزاد');
 assert.equal(finalCountdownWord(20,'en'),'ten');
});

test('visible final countdown runs from ten to one, then disappears',()=>{
 assert.equal(shouldShowFinalCountdown(true,10),true);
 assert.equal(shouldShowFinalCountdown(true,1),true);
 assert.equal(shouldShowFinalCountdown(true,0),false);
 assert.equal(shouldShowFinalCountdown(false,5),false);
 assert.equal(shouldShowFinalCountdown(true,11),false);
});
