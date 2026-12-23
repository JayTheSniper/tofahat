import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {File} from 'node:buffer';
import ts from 'typescript';
import * as appraisal from '../lib/appraisal.ts';

const code=ts.transpileModule(readFileSync(new URL('../app/api/agent/parse-listing/route.ts',import.meta.url),'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;
function post(env,fetcher){
 const exports={};runInNewContext(code,{exports,require:name=>name==='@/lib/appraisal'?appraisal:undefined,process:{env},fetch:fetcher,Response,AbortSignal,Buffer,File});return exports.POST;
}
const request=transcript=>new Request('http://localhost/api/agent/parse-listing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({transcript,locale:'ar'})});

test('voice listing rejects empty transcripts and reports missing configuration without throwing',async()=>{
 assert.equal((await post({})(request(''))).status,400);
 assert.equal((await post({})(request('آيفون 15 برو 256 جيجا يبدأ 35000'))).status,503);
});

test('voice listing uses Gemini Flash Lite and validates the returned draft',async()=>{
 let url,options;
 const response=await post({GEMINI_API_KEY:'test'},async(target,init)=>{
  url=target;options=init;
  return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({title:'iPhone 15 Pro 256GB',category:'phones',grade:'A',priceEgp:35000,priceSar:2300,durationMinutes:15,notes:'256 GB'})}]}}]});
 })(request('آيفون 15 برو 256 جيجا يبدأ 35000'));
 const body=await response.json();
 assert.equal(response.status,200);assert.equal(body.appraisal.title,'iPhone 15 Pro 256GB');
 assert.match(url,/gemini-flash-lite-latest/);assert.equal(options.headers['x-goog-api-key'],'test');
});

test('voice listing accepts short browser audio and sends it to Gemini as inline audio',async()=>{
 const audio=new FormData();audio.set('locale','ar');audio.set('audio',new File([new Uint8Array([1,2,3])],'voice-listing.webm',{type:'audio/webm;codecs=opus'}));
 const request=new Request('http://localhost/api/agent/parse-listing',{method:'POST',body:audio});
 let sentBody;
 const response=await post({GEMINI_API_KEY:'test'},async(_target,options)=>{
  sentBody=JSON.parse(options.body);
  return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({title:'iPhone 15 Pro',category:'phones',grade:'A',priceEgp:35000,priceSar:2300,durationMinutes:15,notes:'256 GB'})}]}}]});
 })(request);
 assert.equal(response.status,200);
 assert.equal(sentBody.contents[0].parts[1].inlineData.mimeType,'audio/webm');
 assert.equal(sentBody.contents[0].parts[1].inlineData.data,'AQID');
});

test('voice listing rejects unsupported audio before contacting the provider',async()=>{
 const unsupported=new FormData();unsupported.set('audio',new File([new Uint8Array([1])],'recording.txt',{type:'text/plain'}));
 const request=new Request('http://localhost/api/agent/parse-listing',{method:'POST',body:unsupported});
 assert.equal((await post({GEMINI_API_KEY:'test'},()=>{throw Error('provider must not run');})(request)).status,400);
});
