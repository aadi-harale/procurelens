import {planAllocation, sum} from './engine.js';

/**
 * Keep unaffected baseline commitments. Replace only unavailable stock/order units
 * using spare capacity within a distinct recovery window. No invented probabilities.
 */
function shocksFor(item,suppliers,correlated){
 const list=[{id:'normal',label:'No interruption',failed:[]}];
 for(const o of item.offers)list.push({id:'out-'+o.supplier,label:suppliers.find(s=>s.id===o.supplier)?.name+' unavailable',failed:[o.supplier]});
 if(correlated&&item.offers.length>1){
  const ranked=[...item.offers].sort((a,b)=>b.capacity-a.capacity||a.supplier.localeCompare(b.supplier));
  const failed=ranked.slice(0,2).map(o=>o.supplier);
  list.push({id:'joint',label:'Joint failure: two largest capacities',failed});
 }
 return list;
}
function evaluate(item,suppliers,settings,shocks){
 const {demand,stock,deadline,recoveryDays,maxShare,strictDocs}=settings;
 const baseline=planAllocation(item,suppliers,{demand,stock,deadline,maxShare,strictDocs});
 const required=baseline.required,cap=Math.floor(required*maxShare/100);
 const smap=new Map(suppliers.map(s=>[s.id,s]));
 const outcomes=shocks.map(shock=>{
  const failed=new Set(shock.failed);
  const kept=baseline.allocation.map(a=>({...a,units:failed.has(a.supplier)?0:a.units}));
  const retained=sum(kept,a=>a.units);
  const noChangeShortfall=required-retained;
  // No disruption does not create an additional recovery opportunity.
  let remaining=noChangeShortfall;
  const replacements=[];
  if(shock.failed.length)for(const offer of [...item.offers].sort((a,b)=>a.price-b.price||a.supplier.localeCompare(b.supplier))){
   const s=smap.get(offer.supplier);
   if(failed.has(offer.supplier)||!s?.approved||(strictDocs&&s.docs!=='valid')||offer.lead>recoveryDays)continue;
   const existing=kept.find(o=>o.supplier===offer.supplier)?.units??0;
   const spare=Math.max(0,Math.min(offer.capacity,cap)-existing);
   const units=Math.min(remaining,spare);
   if(units){replacements.push({supplier:offer.supplier,name:s.name,units,cost:units*offer.price});remaining-=units;}
  }
  return {...shock,retained,noChangeShortfall,recoverableShortfall:remaining,addedUnits:noChangeShortfall-remaining,replacements,replacementCost:sum(replacements,r=>r.cost),feasible:remaining===0};
 });
 return {baseline,outcomes,worstShortfall:Math.max(0,...outcomes.map(o=>o.recoverableShortfall)),worstUnchanged:Math.max(0,...outcomes.map(o=>o.noChangeShortfall)),covered:outcomes.filter(o=>o.feasible).length,scenarioCount:outcomes.length};
}
export function decisionCertificate(item,suppliers,settings={}){
 const cfg={demand:item.demand,stock:item.stock,deadline:14,recoveryDays:14,maxShare:70,strictDocs:true,correlated:false,...settings};
 if(!Number.isSafeInteger(cfg.recoveryDays)||cfg.recoveryDays<0||cfg.recoveryDays>365)throw Error('Invalid recovery window.');
 if(cfg.demand>100000||cfg.stock>100000)throw Error('Demand or stock too large.');
 const shocks=shocksFor(item,suppliers,cfg.correlated);
 const now=evaluate(item,suppliers,cfg,shocks);
 const candidates=cfg.strictDocs?suppliers.filter(s=>item.offers.some(o=>o.supplier===s.id)&&s.approved&&s.docs!=='valid'):[];
 if(candidates.length>12)throw Error('Too many evidence permutations for exact enumeration.');
 const unlocks=[];
 // Explore all verification subsets. Documents are hypothetical, not actual approvals.
 for(let mask=1;mask<(1<<candidates.length);mask++){
  const selected=candidates.filter((_,i)=>mask&(1<<i)),ids=new Set(selected.map(s=>s.id));
  const revised=suppliers.map(s=>ids.has(s.id)?{...s,docs:'valid'}:s);
  const cf=evaluate(item,revised,cfg,shocks);
  const improvement=now.worstShortfall-cf.worstShortfall;
  if(improvement>0||cf.covered>now.covered)unlocks.push({evidence:selected.map(s=>({supplier:s.id,name:s.name,current:s.docs,task:'Obtain and independently verify current due diligence evidence'})),worstShortfall:cf.worstShortfall,covered:cf.covered,scenarioCount:cf.scenarioCount,improvement,baselineCost:cf.baseline.cost,baselineCostDelta:cf.baseline.cost-now.baseline.cost,outcomes:cf.outcomes});
 }
 unlocks.sort((a,b)=>a.worstShortfall-b.worstShortfall||b.covered-a.covered||a.evidence.length-b.evidence.length||a.baselineCost-b.baselineCost);
 const full=unlocks.filter(u=>u.worstShortfall===0).sort((a,b)=>a.evidence.length-b.evidence.length||a.baselineCost-b.baselineCost)[0];
 return {settings:cfg,...now,unlocks,minimumEvidenceSet:now.worstShortfall>0?full??null:null,modelVersion:'resilience-v1',assumptions:['Surviving commitments arrive by the original deadline.','Recovery offers are illustrative, with spare capacity only after existing commitments.','Recovery time is a separate window; no speculative capacity reservation.','Each scenario is evaluated independently; no probabilities or impact predictions.','Evidence verification is hypothetical and never changes supplier approval.']};
}
