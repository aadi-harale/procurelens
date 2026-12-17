import test from 'node:test';
import assert from 'node:assert/strict';
import {handler} from '../backend/service.js';
import {demoLedger} from '../backend/data.js';
import {toCSV} from '../backend/engine.js';
const post=(body,headers={})=>handler(new Request('http://localhost/api/procurement',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)}));
test('API bootstrap returns server-calculated figures and reference snapshot',async()=>{
 const response=await post({action:'bootstrap'});assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 const data=await response.json();assert.equal(data.rows.length,580);assert.equal(data.report.scopes['All categories'].spend,198020576);assert.equal(data.report.scopes['All categories'].recordCount,580);assert.equal(data.certificate.modelVersion,'resilience-v1');
});
test('API imports valid CSV and rejects malformed schema',async()=>{
 const response=await post({action:'import',csv:toCSV(demoLedger.slice(0,3))});assert.equal(response.status,200);assert.equal((await response.json()).rows.length,3);
 assert.equal((await post({action:'import',csv:'wrong,format\n1,2'})).status,400);
});
test('API scenario input is validated; cross-origin write and unauthenticated save refused',async()=>{
 const sc={action:'scenario',item:'SW-48',demand:120,stock:18,deadline:14,maxShare:70,outage:'SUP-001',strictDocs:true};
 const response=await post(sc);assert.equal(response.status,200);assert.equal((await response.json()).result.feasible,true);
 assert.equal((await post({...sc,demand:-1})).status,400);
 assert.equal((await post(sc,{Origin:'https://untrusted.example'})).status,403);
 assert.equal((await post({action:'save',rows:demoLedger,source:'demo'})).status,401);
});
