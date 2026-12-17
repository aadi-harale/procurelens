export const sum=(a,fn=x=>x)=>a.reduce((n,x)=>n+fn(x),0);
export const amount=r=>r.quantity*r.unitPrice;
export const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export const percent=(a,b)=>b?100*a/b:0;
export const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);
export const compact=n=>Math.abs(n)>=1e7?'₹'+(n/1e7).toFixed(2)+'Cr':Math.abs(n)>=1e5?'₹'+(n/1e5).toFixed(2)+'L':money(n);
export const groups=(rows,key)=>Object.entries(rows.reduce((map,r)=>{const k=key(r);(map[k]??=[]).push(r);return map;},Object.create(null)));
export function inspect(rows,suppliers){
 const sMap=new Map(suppliers.map(s=>[s.id,s])),seen=new Map(),flags=[];
 const add=(r,type,severity,value,detail)=>flags.push({id:r.id+':'+type,row:r.id,invoice:r.invoice,supplier:r.supplier,date:r.date,type,severity,value,detail});
 for(const r of [...rows].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))){
  const s=sMap.get(r.supplier), key=JSON.stringify([r.supplier,r.invoice,r.item]);
  if(seen.has(key)){const prev=seen.get(key);if(prev.quantity===r.quantity&&prev.unitPrice===r.unitPrice){add(r,'Potential duplicate','High',amount(r),'Same supplier, invoice, item, quantity and price as '+prev.id+'. Verify before payment.');continue;}}
  else seen.set(key,r);
  if(r.unitPrice>r.contractPrice*1.1)add(r,'Contract price variance','High',(r.unitPrice-r.contractPrice)*r.quantity,'Unit price '+money(r.unitPrice)+' exceeds reference '+money(r.contractPrice)+' by '+((r.unitPrice/r.contractPrice-1)*100).toFixed(1)+'%.');
  if(!r.hasPO)add(r,'Missing PO reference','Medium',null,'No purchase order reference recorded.');
  if(!s?.approved)add(r,'Unapproved supplier','High',null,'Supplier approval is absent from the demo master.');
 }
 return flags;
}
export function summarize(rows,suppliers){
 const flags=inspect(rows,suppliers);
 const duplicated=new Set(flags.filter(f=>f.type==='Potential duplicate').map(f=>f.row));
 const clean=rows.filter(r=>!duplicated.has(r.id));
 const spend=sum(rows,amount),uniqueSpend=sum(clean,amount),byCategory=groups(clean,r=>r.category).map(([name,rs])=>({name,spend:sum(rs,amount)})).sort((a,b)=>b.spend-a.spend);
 const monthly=groups(clean,r=>r.date.slice(0,7)).map(([month,rs])=>({month,spend:sum(rs,amount)})).sort((a,b)=>a.month.localeCompare(b.month));
 return {spend,uniqueSpend,clean,flags,byCategory,monthly,onTime:percent(clean.filter(r=>r.delay===0).length,clean.length),opportunity:sum(flags,f=>f.value??0),sourcingCount:new Set(clean.map(r=>r.supplier)).size};
}
export function riskProfiles(rows,suppliers){
 const info=summarize(rows,suppliers);
 return suppliers.map(s=>{
  const rs=info.clean.filter(r=>r.supplier===s.id),category=info.clean.filter(r=>r.category===s.category);
  const spend=sum(rs,amount),share=percent(spend,sum(category,amount)),late=percent(rs.filter(r=>r.delay>0).length,rs.length),reject=percent(sum(rs,r=>r.rejected),sum(rs,r=>r.quantity));
  const factors=[{name:'Delivery performance',points:rs.length?Math.min(35,late*.85):null,max:35,signal:rs.length?late.toFixed(1)+'% late deliveries':'No delivery history'},
  {name:'Quality',points:rs.length?Math.min(15,reject*5):null,max:15,signal:rs.length?reject.toFixed(1)+'% units rejected':'No quality history'},
  {name:'Category dependency',points:Math.min(25,share*.32),max:25,signal:share.toFixed(1)+'% share of category spend'},
  {name:'Due diligence',points:s.docs==='valid'?0:s.docs==='pending'?10:20,max:20,signal:s.docs==='valid'?'Current evidence':'Documentation '+s.docs},
  {name:'Approval',points:s.approved?0:5,max:5,signal:s.approved?'Approved':'Unapproved'}];
  const score=Math.round(sum(factors,f=>f.points??0));
  const band=rs.length<5?'Insufficient data':score>=60?'High':score>=35?'Elevated':'Low';
  return {...s,score,band,spend,categoryShare:share,late,reject,observations:rs.length,factors};
 }).sort((a,b)=>b.score-a.score);
}
export function planAllocation(item,suppliers,{demand=item.demand,stock=item.stock,deadline=14,maxShare=70,outage='',strictDocs=true}={}){
 if(!Number.isSafeInteger(demand)||demand<0||!Number.isSafeInteger(stock)||stock<0||!Number.isFinite(deadline)||deadline<0||!Number.isFinite(maxShare)||maxShare<=0||maxShare>100)throw Error('Invalid scenario settings.');
 const required=Math.max(0,demand-stock),perSupplierCap=Math.floor(required*maxShare/100),sMap=new Map(suppliers.map(s=>[s.id,s]));
 const candidates=item.offers.map(o=>{const s=sMap.get(o.supplier),reasons=[];if(!s?.approved)reasons.push('Not approved');if(strictDocs&&s?.docs!=='valid')reasons.push('Due diligence '+(s?.docs??'unknown'));if(o.supplier===outage)reasons.push('Unavailable in scenario');if(o.lead>deadline)reasons.push('Exceeds delivery deadline');return {...o,name:s?.name??o.supplier,reason:reasons.join(' · '),limit:reasons.length?0:Math.min(o.capacity,perSupplierCap)};}).sort((a,b)=>a.price-b.price||a.supplier.localeCompare(b.supplier));
 let remaining=required;const allocation=candidates.map(o=>{const units=Math.min(o.limit,remaining);remaining-=units;return {...o,units,cost:units*o.price};});
 const cost=sum(allocation,a=>a.cost),primary=item.offers.find(o=>o.supplier===item.primary),benchmark=required*(primary?.price??0);
 return {required,remaining,cost,benchmark,delta:cost-benchmark,allocation,feasible:remaining===0,concentration:percent(Math.max(0,...allocation.map(a=>a.units)),required),stockUsed:Math.min(demand,stock)};
}
export const CSV_COLUMNS=['id','invoice','po','date','supplier','category','department','item','quantity','unitPrice','contractPrice','delay','rejected','hasPO'];
export function toCSV(rows,columns=CSV_COLUMNS){const esc=v=>'"'+String(v??'').replaceAll('"','""')+'"';return columns.join(',')+'\n'+rows.map(r=>columns.map(c=>esc(r[c])).join(',')).join('\n');}
export function parseCSV(text,suppliers){
 if(text.length>3_000_000)throw Error('CSV is larger than 3 MB.');
 const records=[];let row=[],field='',quoted=false,afterQuote=false;
 const endField=()=>{row.push(field);field='';afterQuote=false;};
 const endRow=()=>{endField();if(row.some(x=>x!==''))records.push(row);row=[];};
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;afterQuote=true;}}else field+=c;}else if(c===',' ){endField();}else if(c==='\n'){endRow();}else if(c==='\r'&&text[i+1]==='\n'){}else if(c==='"'&&!field&&!afterQuote){quoted=true;}else{if(afterQuote||c==='"')throw Error('Malformed CSV quoting.');field+=c;}}
 if(quoted)throw Error('Unclosed quoted CSV field.');if(field||row.length)endRow();
 const headers=records.shift()?.map(x=>x.trim().replace(/^\uFEFF/,''));if(!headers||headers.length!==CSV_COLUMNS.length||CSV_COLUMNS.some(c=>!headers.includes(c))||new Set(headers).size!==headers.length)throw Error('Use the required CSV template headers.');
 if(!records.length||records.length>10000)throw Error('CSV must contain 1–10,000 rows.');
 const sMap=new Map(suppliers.map(s=>[s.id,s])),ids=new Set();
 return records.map((fields,i)=>{if(fields.length!==headers.length)throw Error('Incorrect column count on row '+(i+2));const r=Object.fromEntries(headers.map((h,j)=>[h,fields[j].trim()]));const err=msg=>{throw Error('Row '+(i+2)+': '+msg);};
  if(!r.id||ids.has(r.id)||!r.invoice||!r.item||!r.department)err('Missing required ID/field or repeated row ID.');ids.add(r.id);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||Number.isNaN(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date)err('Invalid date.');
  if(!sMap.has(r.supplier)||sMap.get(r.supplier).category!==r.category)err('Supplier/category not in demo master.');
  for(const k of ['quantity','unitPrice','contractPrice','delay','rejected']){if(r[k]===''||!Number.isSafeInteger(Number(r[k]))||Number(r[k])<0||Number(r[k])>1e9)err('Invalid '+k);r[k]=Number(r[k]);}
  if(!r.quantity||!r.unitPrice||!r.contractPrice||r.rejected>r.quantity||r.quantity*r.unitPrice>1e12)err('Invalid quantities or prices.');
  if(!['true','false'].includes(r.hasPO))err('hasPO must be true or false.');r.hasPO=r.hasPO==='true';if(r.hasPO&&!r.po)err('PO reference required when hasPO is true.');return r;
 });
}
