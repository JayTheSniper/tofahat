import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as appraisal from '../lib/appraisal.ts';
import * as arena from '../lib/arena.ts';

const code=ts.transpileModule(readFileSync(new URL('../app/api/agent/valuate/route.ts',import.meta.url),'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;
function handler(env,fetcher){
 const exports={};
 runInNewContext(code,{exports,require:name=>name==='@/lib/appraisal'?appraisal:arena,
  process:{env},fetch:fetcher,Response,File,Buffer,AbortSignal});
 return exports.POST;
}
function request(hint='iPhone 15 Pro',type='image/jpeg'){
 const form=new FormData();
 form.set('image',new File(['example'], 'photo.jpg',{type}));form.set('hint',hint);
 return new Request('http://localhost/api/agent/valuate',{method:'POST',body:form});
}
test('uses an explicitly illustrative fallback without a configured provider',async()=>{
 const res=await handler({},()=>{throw Error('unexpected provider call');})(request());
 const {appraisal:a}=await res.json();
 assert.equal(a.source,'illustrative');assert.equal(a.grade,'unknown');assert.equal(a.priceSar,null);
});
test('maps structured Gemini output into an appraisal',async()=>{
 let body;
 const fetcher=async(_url,options)=>{
  body=JSON.parse(options.body);
  return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({
   title:'iPhone 15 Pro',specs:'256 GB · Titanium',category:'phones',grade:'A',priceEgp:38000,priceSar:2500,durationMinutes:'5',notes:'Visible wear'
  })}]}}]});
 };
 const res=await handler({GEMINI_API_KEY:'test'},fetcher)(request());
 const {appraisal:a}=await res.json();
 assert.equal(a.source,'gemini');assert.equal(a.durationMinutes,5);assert.equal(a.specs,'256 GB · Titanium');
 assert.equal(body.contents[0].parts[1].inlineData.mimeType,'image/jpeg');
});
test('returns a useful response when the provider fails or the file format is unsupported',async()=>{
 const post=handler({GEMINI_API_KEY:'test'},async()=>{throw Error('offline');});
 const fallback=await post(request());
 assert.equal((await fallback.json()).appraisal.source,'illustrative');
 assert.equal((await post(request('','text/plain'))).status,400);
 assert.equal((await post(request('unknown model'))).status,503);
});
