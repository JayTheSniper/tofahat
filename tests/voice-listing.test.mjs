import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as appraisal from '../lib/appraisal.ts';

const code=ts.transpileModule(readFileSync(new URL('../app/api/agent/parse-listing/route.ts',import.meta.url),'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;
function post(env,fetcher){
 const exports={};runInNewContext(code,{exports,require:name=>name==='@/lib/appraisal'?appraisal:undefined,process:{env},fetch:fetcher,Response,AbortSignal});return exports.POST;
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
