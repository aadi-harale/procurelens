import test from 'node:test';
import assert from 'node:assert/strict';
import {decisionCertificate} from '../backend/resilience.js';
import {items,suppliers} from '../backend/data.js';
const item=items.find(x=>x.id==='SW-48');

test('certificate distinguishes fixed commitments, recovery, and verified counterfactual',()=>{
 const c=decisionCertificate(item,suppliers);
 assert.equal(c.scenarioCount,4);
 assert.equal(c.covered,2);
 assert.equal(c.worstShortfall,42);
 assert.equal(c.worstUnchanged,71);
 assert.deepEqual(c.minimumEvidenceSet.evidence.map(e=>e.supplier),['SUP-001']);
 assert.equal(c.minimumEvidenceSet.worstShortfall,0);
 for(const o of c.outcomes){assert.equal(o.retained+o.noChangeShortfall,c.baseline.required);assert.equal(o.noChangeShortfall-o.addedUnits,o.recoverableShortfall);assert.ok(o.recoverableShortfall<=o.noChangeShortfall);}
});
test('joint failure cannot be repaired with evidence only',()=>{
 const c=decisionCertificate(item,suppliers,{correlated:true});
 assert.equal(c.scenarioCount,5);assert.equal(c.minimumEvidenceSet,null);assert.ok(c.worstShortfall>0);
 assert.ok(c.outcomes.some(o=>o.failed.length===2&&o.recoverableShortfall>0));
});
test('recovery window does not release surviving commitments or invent replacement capacity',()=>{
 const c=decisionCertificate(item,suppliers,{recoveryDays:1});
 for(const o of c.outcomes)assert.equal(o.noChangeShortfall,o.recoverableShortfall);
});
test('counterfactual never overrides unapproved supplier',()=>{
 const cloud=items.find(x=>x.id==='CLD'),c=decisionCertificate(cloud,suppliers);
 assert.ok(c.unlocks.every(u=>u.evidence.every(e=>e.supplier!=='SUP-009')));
 assert.ok(c.baseline.allocation.find(a=>a.supplier==='SUP-009').units===0);
});
test('stock coverage is certified without procurement',()=>{
 const c=decisionCertificate(item,suppliers,{stock:120,correlated:true});
 assert.equal(c.worstShortfall,0);assert.equal(c.covered,c.scenarioCount);assert.equal(c.baseline.cost,0);assert.equal(c.minimumEvidenceSet,null);
});
