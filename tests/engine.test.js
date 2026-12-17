import test from 'node:test';
import assert from 'node:assert/strict';
import { suppliers,items,demoLedger,makeLedger } from '../backend/data.js';
import { sum,amount,inspect,summarize,riskProfiles,planAllocation,toCSV,parseCSV } from '../backend/engine.js';

test('dataset deterministic, 580 unique ledger row IDs',()=>{
 assert.deepEqual(makeLedger(),demoLedger);
 assert.equal(demoLedger.length,580);
 assert.equal(new Set(demoLedger.map(r=>r.id)).size,580);
});
test('spend reconciles with exact input calculations and four candidate duplicates',()=>{
 const r=summarize(demoLedger,suppliers);
 assert.equal(r.spend,sum(demoLedger,amount));
 assert.equal(r.clean.length,576);
 const duplicates=r.flags.filter(f=>f.type==='Potential duplicate');
 assert.equal(duplicates.length,4);
 assert.equal(r.spend-r.uniqueSpend,sum(duplicates,f=>f.value));
 assert.equal(sum(r.byCategory,c=>c.spend),r.uniqueSpend);
 assert.equal(sum(r.monthly,m=>m.spend),r.uniqueSpend);
 assert.ok(r.onTime>=0&&r.onTime<=100);
 assert.equal(r.opportunity,sum(r.flags,f=>f.value??0));
});
test('threshold boundary and duplicate repeat avoids double counting',()=>{
 const base={...demoLedger[0],id:'AAA',invoice:'INV-T',quantity:2,contractPrice:100,unitPrice:110,supplier:'SUP-001',hasPO:true};
 assert.equal(inspect([base],suppliers).length,0);
 const flagged={...base,unitPrice:111};
 const f=inspect([flagged,{...flagged,id:'BBB'}],suppliers);
 assert.equal(f.length,2);
 assert.equal(f.find(x=>x.type==='Contract price variance').value,22);
 assert.equal(f.find(x=>x.type==='Potential duplicate').value,222);
});
test('risk score is bounded and sparse evidence is not low risk',()=>{
 for(const r of riskProfiles(demoLedger,suppliers)){assert.ok(r.score>=0&&r.score<=100);}
 const r=riskProfiles([],suppliers);
 assert.ok(r.every(s=>s.band==='Insufficient data'));
});
test('sourcing satisfies exact unit constraints, excludes outage, and computes cost',()=>{
 const item=items[0],p=planAllocation(item,suppliers,{outage:'SUP-001'});
 assert.equal(p.required,102);
 assert.equal(p.remaining,0);
 assert.equal(p.feasible,true);
 assert.equal(p.allocation.find(a=>a.supplier==='SUP-001').units,0);
 assert.equal(sum(p.allocation,a=>a.units),102);
 assert.equal(p.cost,9039700);
 assert.equal(p.delta,675700);
 assert.ok(p.allocation.every(a=>a.units<=a.capacity&&a.units<=Math.floor(p.required*.7)));
});
test('infeasible plan reports unmet units and excludes late and expired vendors',()=>{
 const p=planAllocation(items[0],suppliers,{outage:'SUP-001',deadline:9});
 assert.equal(p.feasible,false);assert.equal(p.remaining,102);assert.equal(p.cost,0);
 const strict=planAllocation(items[0],suppliers,{strictDocs:true});
 assert.equal(strict.allocation.find(a=>a.supplier==='SUP-001').units,0);
 const permissive=planAllocation(items[0],suppliers,{strictDocs:false});
 assert.ok(permissive.allocation.find(a=>a.supplier==='SUP-001').units>0);
});
test('approval cannot be bypassed by relaxed documentation toggle',()=>{
 const p=planAllocation(items[3],suppliers,{strictDocs:false});
 assert.equal(p.allocation.find(a=>a.supplier==='SUP-009').units,0);
});
test('stock alone covers demand; invalid scenario rejected',()=>{
 const p=planAllocation(items[0],suppliers,{stock:200});
 assert.equal(p.required,0);assert.equal(p.remaining,0);assert.equal(p.cost,0);
 assert.throws(()=>planAllocation(items[0],suppliers,{maxShare:0}));
 assert.throws(()=>planAllocation(items[0],suppliers,{demand:12.2}));
});
test('greedy optimum agrees with exhaustive enumeration on small three-offer scenarios',()=>{
 const catalog=[{supplier:'SUP-002',price:10,capacity:4,lead:1},{supplier:'SUP-003',price:12,capacity:5,lead:1},{supplier:'SUP-005',price:14,capacity:5,lead:1}];
 for(let n=1;n<=9;n++){
  const item={demand:n,stock:0,primary:'SUP-002',offers:catalog};const p=planAllocation(item,suppliers,{maxShare:60});
  let bestQty=-1,best=Infinity,cap=Math.floor(n*.6);
  for(let a=0;a<=Math.min(4,cap);a++)for(let b=0;b<=Math.min(5,cap);b++)for(let c=0;c<=Math.min(5,cap);c++){
   const qty=a+b+c,cost=10*a+12*b+14*c;if(qty>n)continue;if(qty>bestQty||(qty===bestQty&&cost<best)){bestQty=qty;best=cost;}
  }
  assert.equal(n-p.remaining,bestQty);assert.equal(p.cost,best);
 }
});
test('CSV round trips quotes, commas, newlines, values and dates',()=>{
 const rows=demoLedger.slice(0,4).map((r,i)=>({...r,department:i?'Ops':'IT, "Cloud"\nTeam'}));
 assert.deepEqual(parseCSV(toCSV(rows),suppliers),rows.map(r=>({...r,department:r.department.trim()})));
});
test('CSV validation rejects unknown suppliers, invalid calendar dates, repeated IDs and bad numeric fields',()=>{
 const r=demoLedger[0];assert.throws(()=>parseCSV(toCSV([{...r,supplier:'MISSING'}]),suppliers));
 assert.throws(()=>parseCSV(toCSV([{...r,date:'2026-02-30'}]),suppliers));
 assert.throws(()=>parseCSV(toCSV([r,r]),suppliers));
 assert.throws(()=>parseCSV(toCSV([{...r,quantity:-1}]),suppliers));
 assert.throws(()=>parseCSV(toCSV([{...r,quantity:''}]),suppliers));
 assert.throws(()=>parseCSV('incorrect,headers\nA,B',suppliers));
});

test('all independent sourcing exclusion reasons are preserved',()=>{
 const p=planAllocation(items[0],suppliers,{outage:'SUP-001',deadline:5});
 const row=p.allocation.find(a=>a.supplier==='SUP-001');
 assert.match(row.reason,/Due diligence expired/);assert.match(row.reason,/Unavailable in scenario/);assert.match(row.reason,/Exceeds delivery deadline/);assert.equal(row.units,0);
});
