import {decisionCertificate} from './resilience.js';
import {items,suppliers} from './data.js';
export function runBenchmark(){let seed=12017;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const result={cases:200,scenarios:0,nonInterruptedCovered:0,fixedCovered:0,recoveryCovered:0,strictlyImprovedScenarios:0,evidenceCanFullyRepairCases:0,correlatedCases:0,conservationViolations:0,totalFixedGap:0,totalRecoveredGap:0};
for(let i=0;i<result.cases;i++){
 const item=items[i%items.length],correlated=i%2===0;
 const c=decisionCertificate(item,suppliers,{demand:Math.round(item.demand*(.65+rand()*.75)),stock:Math.floor(item.demand*rand()*.3),deadline:7+Math.floor(rand()*10),recoveryDays:5+Math.floor(rand()*14),maxShare:[60,70,85,100][i%4],correlated});
 if(correlated)result.correlatedCases++;if(c.minimumEvidenceSet)result.evidenceCanFullyRepairCases++;
 for(const o of c.outcomes){
  if(o.id==='normal'){if(o.feasible)result.nonInterruptedCovered++;continue;}
  result.scenarios++;if(!o.noChangeShortfall)result.fixedCovered++;if(!o.recoverableShortfall)result.recoveryCovered++;
  if(o.recoverableShortfall<o.noChangeShortfall)result.strictlyImprovedScenarios++;
  result.totalFixedGap+=o.noChangeShortfall;result.totalRecoveredGap+=o.recoverableShortfall;
  if(o.retained+o.noChangeShortfall!==c.baseline.required||o.noChangeShortfall-o.addedUnits!==o.recoverableShortfall||o.recoverableShortfall<0||o.recoverableShortfall>o.noChangeShortfall)result.conservationViolations++;
 }
}
return result;
}
