import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

const source=readFileSync(new URL('../app/api/location/route.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function get(fetcher=fetch){
 const exports={};
 runInNewContext(code,{exports,fetch:fetcher,Response,URL,AbortSignal});
 return exports.GET;
}

test('uses trusted deployment geo headers to prefill city and country without exposing an IP',async()=>{
 const request=new Request('https://fomodeal.com/api/location',{headers:{'x-vercel-ip-city':'Madinaty','x-vercel-ip-country':'EG'}});
 const response=await get()(request),payload=await response.json();
 assert.equal(payload.location.label,'Madinaty, Egypt');
 assert.equal(payload.location.source,'network');
 assert.equal(response.headers.get('cache-control'),'no-store');
});

test('reverse geocodes valid browser coordinates and rejects invalid coordinates',async()=>{
 const reverse=async()=>Response.json({address:{city:'Riyadh',country:'Saudi Arabia'}});
 const response=await get(reverse)(new Request('https://fomodeal.com/api/location?lat=24.7&lon=46.6'));
 assert.equal((await response.json()).location.label,'Riyadh, Saudi Arabia');
 const invalid=await get(reverse)(new Request('https://fomodeal.com/api/location?lat=400&lon=46.6'));
 assert.equal(invalid.status,400);
});

test('returns an empty location when network geolocation headers are unavailable',async()=>{
 const response=await get()(new Request('https://fomodeal.com/api/location'));
 assert.equal((await response.json()).location,null);
});
