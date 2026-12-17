import { suppliers, items, categories, demoLedger, AS_OF } from './data.js';
import { amount, compact, money, sum, summarize, riskProfiles, planAllocation, toCSV, parseCSV, CSV_COLUMNS } from './engine.js';

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeCSV=v=>typeof v==='string'&&/^[\s]*[=+\-@]/.test(v)?"'"+v:v;
const pct=n=>n.toFixed(1)+'%';
const fmtCount=n=>n.toLocaleString('en-IN');
const sName=id=>suppliers.find(s=>s.id===id)?.name??id;
const nav=[['overview','Overview','◈'],['spend','Spend intelligence','▥'],['suppliers','Supplier risk','◎'],['exceptions','Exception queue','◇'],['scenario','Resilience simulator','↗'],['data','Data workspace','▤'],['method','Methodology','?']];
const state={page:'overview',rows:demoLedger,source:'Synthetic demonstration',category:'All categories',query:'',risk:'All levels',etype:'All types',status:'All statuses',selected:null,review:new Map(),ledgerLimit:40,scenario:{item:'SW-48',demand:120,stock:18,deadline:14,maxShare:70,outage:'SUP-001',strictDocs:true}};
const descriptions={
 overview:['Procurement command center','Monitor spend integrity, exposure and the decisions that require attention.'],
 spend:['Spend intelligence','Trace expenditure to purchase records and compare category concentration.'],
 suppliers:['Supplier risk register','Evidence-backed operational and governance exposure, not credit ratings.'],
 exceptions:['Exception queue','Review candidate discrepancies with their source transactions.'],
 scenario:['Resilience simulator','Stress-test sourcing plans against constraints before committing.'],
 data:['Data workspace','Inspect the demo data model or load a schema-validated ledger.'],
 method:['Methodology & governance','Understand how calculations, limitations and human review work.']
};
function viewData(){const rows=state.category==='All categories'?state.rows:state.rows.filter(r=>r.category===state.category);return {rows,stats:summarize(rows,suppliers),risk:riskProfiles(state.rows,suppliers)};}
const chip=(label,kind='neutral')=>'<span class="chip '+esc(kind)+'">'+esc(label)+'</span>';
const band=s=>chip(s,s==='High'?'danger':s==='Elevated'?'warning':s==='Low'?'success':'neutral');
const opt=(v,label,selected)=>'<option value="'+esc(v)+'" '+(v===selected?'selected':'')+'>'+esc(label)+'</option>';
const options=(list,current)=>list.map(x=>opt(x,x,current)).join('');
const stat=(title,value,hint,accent='')=>'<article class="stat '+accent+'"><span class="eyebrow">'+esc(title)+'</span><strong>'+esc(value)+'</strong><small>'+esc(hint)+'</small></article>';
const empty=label=>'<div class="empty">'+esc(label)+'</div>';
function card(title,subtitle,body,extra=''){return '<section class="panel '+extra+'"><div class="panel-head"><div><h2>'+esc(title)+'</h2><p>'+esc(subtitle)+'</p></div></div>'+body+'</section>';}
function table(headers,body){return '<div class="table-scroll"><table><thead><tr>'+headers.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';}
function trend(monthly){
 const max=Math.max(1,...monthly.map(m=>m.spend));
 return monthly.length?'<div class="chart"><div class="chart-grid"><span>'+compact(max)+'</span><span>'+compact(max*.5)+'</span><span>₹0</span></div><div class="chart-bars">'+monthly.map(m=>'<div class="chart-slot"><div class="chart-bar" tabindex="0" aria-label="'+esc(m.month+': '+money(m.spend))+'" title="'+esc(m.month+': '+money(m.spend))+'" style="height:'+Math.max(1,m.spend/max*100)+'%"></div><span>'+esc(new Date(m.month+'-01T00:00:00Z').toLocaleString('en',{month:'short',timeZone:'UTC'}))+'</span></div>').join('')+'</div></div>':empty('No spending records.');
}
function distribution(entries,total){
 return entries.length?'<div class="distribution">'+entries.map((c,i)=>'<div class="d-row"><div><span>'+esc(c.name)+'</span><strong>'+compact(c.spend)+'</strong></div><div class="track"><div class="fill color-'+i%5+'" style="width:'+Math.min(100,c.spend/Math.max(1,total)*100)+'%"></div></div></div>').join('')+'</div>':empty('No spending records.');
}
function riskTable(profiles,limit=profiles.length){
 return profiles.length?table(['Supplier','Risk level','Score','Category share','Late deliveries'],profiles.slice(0,limit).map(s=>'<tr><td><button class="text-button" data-supplier="'+esc(s.id)+'">'+esc(s.name)+'</button><small>'+esc(s.id+' · '+s.region)+'</small></td><td>'+band(s.band)+'</td><td><b>'+s.score+'</b><span class="muted"> / 100</span></td><td>'+pct(s.categoryShare)+'</td><td>'+ (s.observations?pct(s.late):'—')+'</td></tr>').join('')):empty('No matching suppliers.');
}
function flagsTable(flags,limit=flags.length){
 return flags.length?table(['Exception','Supplier','Potential amount','Severity','Review'],flags.slice(0,limit).map(f=>'<tr><td><button class="text-button" data-flag="'+esc(f.id)+'">'+esc(f.type)+'</button><small>'+esc(f.invoice+' · '+f.row)+'</small></td><td>'+esc(sName(f.supplier))+'</td><td>'+ (f.value===null?'—':money(f.value))+'</td><td>'+chip(f.severity,f.severity==='High'?'danger':'warning')+'</td><td>'+chip(state.review.get(f.id)??'Open',state.review.get(f.id)==='Reviewed'?'success':'neutral')+'</td></tr>').join('')):empty('No exceptions match your filters.');
}
function overview({stats,risk}){
 const critical=risk.filter(s=>s.critical&&s.band==='High');
 const scopedRisk=risk.filter(s=>state.category==='All categories'||s.category===state.category);
 const top=scopedRisk.find(s=>s.critical&&s.band==='High')??scopedRisk[0];const open=stats.flags.filter(f=>(state.review.get(f.id)??'Open')==='Open');
 return '<div class="stats">'+stat('Gross recorded spend',compact(stats.spend),fmtCount(stats.clean.length)+' distinct ledger rows')+stat('Flagged amount',compact(stats.opportunity),'Candidate duplicate + price variance','amber')+stat('On-time delivery',pct(stats.onTime),'Non-duplicate transactions')+stat('High-risk critical suppliers',fmtCount(critical.length),'Across all categories','red')+'</div>'+
 '<div class="hero-alert"><div class="alert-icon">!</div><div><span class="eyebrow">DECISION PRIORITY</span><h2>'+esc(top&&top.band==='High'?top.name+' requires review':'Review procurement exceptions')+'</h2><p>'+esc(top&&top.band==='High'?pct(top.categoryShare)+' category spend share · '+pct(top.late)+' late deliveries · '+top.docs+' due diligence documentation':open.length+' open exceptions in this scope. Resolve with source evidence before acting.')+'</p></div><button class="btn primary" data-page="scenario">Open sourcing simulator ↗</button></div>'+
 '<div class="grid two">'+card('Monthly spend','Distinct ledger rows · INR',trend(stats.monthly))+card('Category mix','Duplicate candidates excluded',distribution(stats.byCategory,stats.uniqueSpend))+'</div>'+
 '<div class="grid two wide">'+card('Supplier exposure','Scores are transparent indicators, not probabilities.',riskTable(scopedRisk,4)+'<button class="link-button" data-page="suppliers">View supplier register →</button>')+card('Open exceptions','Click a finding for supporting evidence.',flagsTable(open,4)+'<button class="link-button" data-page="exceptions">Open exception queue →</button>')+'</div>';
}
function spendPage({rows,stats}){
 const q=state.query.toLowerCase(),filtered=rows.filter(r=>!q||[r.id,r.invoice,r.po,r.item,sName(r.supplier),r.department,r.category].join(' ').toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 return '<div class="stats">'+stat('Gross spend',compact(stats.spend),'Includes all recorded rows')+stat('Duplicate-adjusted spend',compact(stats.uniqueSpend),'Excludes candidate duplicate repeats')+stat('Suppliers',fmtCount(stats.sourcingCount),'Distinct suppliers in scope')+stat('Average transaction',stats.clean.length?compact(stats.uniqueSpend/stats.clean.length):'₹0','Duplicate-adjusted')+'</div>'+
 '<div class="grid two">'+card('Spend by category','Net of candidate duplicate repeats',distribution(stats.byCategory,stats.uniqueSpend))+card('Monthly spend','Net of candidate duplicate repeats',trend(stats.monthly))+'</div>'+
 card('Transaction ledger',filtered.length+' matching transactions · gross recorded values','<div class="toolbar"><label class="search"><span>⌕</span><input id="query" placeholder="Search invoice, supplier, PO…" value="'+esc(state.query)+'"></label><button class="btn" data-export="ledger">Export ledger CSV</button></div>'+
 (filtered.length?table(['Invoice / PO','Date','Supplier','Category','Quantity','Unit price','Amount'],filtered.slice(0,state.ledgerLimit).map(r=>'<tr><td><b>'+esc(r.invoice)+'</b><small>'+esc(r.hasPO?r.po:'No PO reference')+'</small></td><td>'+esc(r.date)+'</td><td>'+esc(sName(r.supplier))+'</td><td>'+esc(r.category)+'</td><td>'+r.quantity+'</td><td>'+money(r.unitPrice)+'</td><td><b>'+money(amount(r))+'</b></td></tr>').join('')):empty('No matching transactions.'))+
 (filtered.length>state.ledgerLimit?'<button class="link-button" data-more="ledger">Show more transactions</button>':''));
}
function supplierPage({risk}){
 const scoped=risk.filter(s=>(state.category==='All categories'||s.category===state.category)&&(state.risk==='All levels'||s.band===state.risk));
 return '<div class="stats">'+stat('Supplier master',fmtCount(suppliers.length),'Fictional supplier records')+stat('High risk',fmtCount(risk.filter(s=>s.band==='High').length),'Across the supplier master','red')+stat('Due diligence gaps',fmtCount(risk.filter(s=>s.docs!=='valid').length),'Expired or pending evidence','amber')+stat('Critical suppliers',fmtCount(risk.filter(s=>s.critical).length),'Business-critical categories')+'</div>'+
 card('Supplier risk register','Select a supplier to inspect the weighted factors and evidence.','<div class="toolbar"><label>Risk level <select id="risk">'+options(['All levels','High','Elevated','Low','Insufficient data'],state.risk)+'</select></label><span class="muted">'+scoped.length+' suppliers</span></div>'+riskTable(scoped));
}
function exceptionsPage({stats}){
 const scoped=stats.flags.filter(f=>(state.etype==='All types'||f.type===state.etype)&&(state.status==='All statuses'||(state.review.get(f.id)??'Open')===state.status));
 return '<div class="stats">'+stat('Findings',fmtCount(stats.flags.length),'Rule-triggered candidate exceptions')+stat('Open',fmtCount(stats.flags.filter(f=>!state.review.has(f.id)||state.review.get(f.id)==='Open').length),'Pending human review','amber')+stat('Potential duplicates',fmtCount(stats.flags.filter(f=>f.type==='Potential duplicate').length),'Exact repeated invoice evidence','red')+stat('Flagged amount',compact(stats.opportunity),'Not confirmed loss or savings')+'</div>'+
 card('Review workspace','Review states are session-only; no ERP action occurs.','<div class="toolbar"><label>Type <select id="etype">'+options(['All types','Potential duplicate','Contract price variance','Missing PO reference','Unapproved supplier'],state.etype)+'</select></label><label>Status <select id="status">'+options(['All statuses','Open','Reviewed'],state.status)+'</select></label><button class="btn" data-export="flags">Export findings CSV</button></div>'+flagsTable(scoped));
}
function scenarioPage(){
 const sc=state.scenario,item=items.find(i=>i.id===sc.item),p=planAllocation(item,suppliers,sc);
 const fields='<div class="form-grid"><label>Critical item<select id="item">'+items.map(i=>opt(i.id,i.name,sc.item)).join('')+'</select></label><label>Unavailable supplier<select id="outage">'+opt('','No outage',sc.outage)+item.offers.map(o=>opt(o.supplier,sName(o.supplier),sc.outage)).join('')+'</select></label><label>Demand (units)<input id="demand" type="number" min="0" max="100000" step="1" value="'+sc.demand+'"></label><label>Available stock (units)<input id="stock" type="number" min="0" max="100000" step="1" value="'+sc.stock+'"></label><label>Delivery deadline (days)<input id="deadline" type="number" min="0" max="365" step="1" value="'+sc.deadline+'"></label><label>Max sourcing share (%)<input id="maxShare" type="number" min="1" max="100" step="1" value="'+sc.maxShare+'"></label></div><label class="check"><input type="checkbox" id="strictDocs" '+(sc.strictDocs?'checked':'')+'> Require current due diligence evidence</label><button class="btn primary" id="run-scenario">Recalculate plan</button>';
 const result='<div class="result '+(p.feasible?'ok':'not-ok')+'"><div><span class="eyebrow">FEASIBILITY</span><h2>'+ (p.feasible?'Demand can be covered':'Shortfall: '+fmtCount(p.remaining)+' units')+'</h2><p>'+fmtCount(p.stockUsed)+' units from stock · '+fmtCount(p.required-p.remaining)+' from eligible suppliers · '+fmtCount(p.required)+' net requirement</p></div>'+chip(p.feasible?'Feasible':'Infeasible',p.feasible?'success':'danger')+'</div>'+
 '<div class="stats mini">'+stat('Planned order cost',compact(p.cost),p.feasible?'Full net requirement':'Partial allocation only')+stat('Max supplier share',pct(p.concentration),'Of net requirement')+stat('Delta vs primary quote',p.feasible?money(p.delta):'—',p.feasible?'Same volume at primary quote':'Not comparable for shortfall')+'</div>'+
 table(['Supplier / eligibility','Lead','Available cap','Allocated','Cost'],p.allocation.map(a=>'<tr><td><b>'+esc(a.name)+'</b><small>'+esc(a.reason||'Eligible · capacity '+a.capacity)+'</small></td><td>'+a.lead+'d</td><td>'+a.limit+'</td><td><b>'+a.units+'</b></td><td>'+money(a.cost)+'</td></tr>').join(''))+
 '<p class="note">Model: minimum unit purchase cost among eligible suppliers, subject to deadline, capacity, approval, stock and concentration. Illustrative offers are not live supplier quotes; no PO is created. The concentration cap is applied to net demand, not partial orders.</p>';
 return '<div class="grid scenario-grid">'+card('Scenario inputs','Use an outage or tighter deadline to test sourcing resilience.',fields)+card('Recommendation','Deterministic constrained allocation',result)+'</div>'+
 card('Decision workflow','A forecast or risk score is not an approval.','<div class="timeline"><div><b>01 · Detect</b><p>Inspect concentration, delivery signals and evidence gaps.</p></div><div><b>02 · Simulate</b><p>Test availability, stock, deadline and sourcing policy.</p></div><div><b>03 · Approve</b><p>Procurement owner validates quotes and authorizes changes outside this prototype.</p></div></div>');
}
function dataPage(){
 return '<div class="stats">'+stat('Ledger rows',fmtCount(state.rows.length),state.source)+stat('Supplier master',fmtCount(suppliers.length),'Fictional, fixed reference data')+stat('Sourcing offers',fmtCount(items.reduce((n,i)=>n+i.offers.length,0)),'Illustrative capabilities')+stat('Demo as of',AS_OF,'Scenario data snapshot')+'</div>'+
 '<div class="grid two">'+card('Import transactions','All uploaded rows stay in this browser session. The demo master is used for supplier validation.','<div class="upload"><label for="csv-file">Choose CSV file</label><input type="file" id="csv-file" accept=".csv,text/csv"><p>Max 3 MB · up to 10,000 rows · INR · positive integer prices/units</p><div class="button-row"><button class="btn" data-export="template">Download sample CSV</button><button class="btn" id="reset-data">Reset demo data</button></div><div id="import-status" aria-live="polite"></div></div>')+
 card('Data lineage','The analytics recompute for the active dataset.','<dl class="lineage"><dt>Transactions</dt><dd>Invoice, PO reference, date, item, quantity, price, contract reference, lateness, rejects.</dd><dt>Supplier master</dt><dd>Supplier ID, category, region, approval, due diligence and criticality.</dd><dt>Scenario catalog</dt><dd>Supplier-qualified item offers, capacity, lead time, unit price, demand and stock.</dd><dt>Data boundary</dt><dd>Demo only. No connection to Fujitsu, SAP, external supplier feeds, LLM services or real ERP records.</dd></dl>')+'</div>'+
 card('CSV schema','The column contract is validated before replacing the active ledger.','<pre>'+esc(CSV_COLUMNS.join(', '))+'</pre>');
}
function methodPage(){
 return '<div class="grid two">'+card('Spend integrity','Deterministic, auditable calculations.','<ul class="bullets"><li>Gross spend = quantity × actual unit price, summed across ledger rows.</li><li>Duplicate candidates match supplier, invoice, item, quantity and price. The later matching transaction is excluded from duplicate-adjusted analytics.</li><li>Price variance flags unit price > 110% of the reference. Flagged amount is the positive difference × quantity.</li><li>Missing POs and unapproved suppliers are review signals, not quantified losses.</li><li>Candidate duplicates are not also counted as price variance on the repeat row.</li></ul>')+
 card('Supplier indicators','Configurable heuristic; no probability or predictive claim.','<ul class="bullets"><li>Late delivery rate × 0.85, capped at 35 points.</li><li>Unit rejection rate × 5, capped at 15 points.</li><li>Category spend share × 0.32, capped at 25 points.</li><li>Due diligence: valid 0, pending 10, expired 20.</li><li>Unapproved supplier: 5 points.</li><li>High ≥ 60; elevated ≥ 35; otherwise low. Fewer than 5 transactions: insufficient data regardless of score.</li></ul>')+
 card('Sourcing model','Exact greedy optimum for this separable linear model.','<ul class="bullets"><li>Subtract available stock from demand; all values are integer units.</li><li>Exclude unapproved, unavailable, late or (optionally) documentation-ineligible suppliers.</li><li>Cap each eligible supplier at its available capacity and the configured concentration share of net demand.</li><li>Allocate cheapest eligible offers first; explicitly report unmet demand.</li><li>No minimum order, fixed charge, multi-period inventory or correlated supplier constraints in v0.1.</li></ul>')+
 card('Enterprise integration roadmap','Proposed, not implemented.','<ul class="bullets"><li>Read-only adapters for SAP S/4HANA and Oracle Fusion Procurement using documented APIs and approved credentials.</li><li>Server-side ingestion, RBAC, audit events, evidence versioning, policy approval and organisation isolation.</li><li>Optional LLM for answering questions via allowlisted tools; deterministic calculations and source evidence remain authoritative.</li><li>Validate against real, anonymised client data before making purchasing recommendations.</li></ul>')+'</div>';
}
function drawer(){
 if(!state.selected)return '';
 const close='<button class="icon-button" data-close="1" aria-label="Close details">×</button>';
 let content='';
 if(state.selected.kind==='supplier'){
  const s=riskProfiles(state.rows,suppliers).find(x=>x.id===state.selected.id);if(!s)return '';
  content='<div class="drawer-head"><div><p class="eyebrow">'+esc(s.id)+'</p><h2>'+esc(s.name)+'</h2><p>'+esc(s.category+' · '+s.region)+'</p></div>'+close+'</div><div class="score-block"><strong>'+s.score+'<small>/100</small></strong>'+band(s.band)+'</div><div class="details-grid"><div><small>Spend</small><b>'+compact(s.spend)+'</b></div><div><small>Data coverage</small><b>'+s.observations+' rows</b></div><div><small>Approval</small><b>'+esc(s.approved?'Approved':'Unapproved')+'</b></div><div><small>Due diligence</small><b>'+esc(s.docs)+'</b></div></div><h3>Risk factor breakdown</h3>'+s.factors.map(f=>'<div class="factor"><div><b>'+esc(f.name)+'</b><span>'+(f.points===null?'Unobserved':f.points.toFixed(1)+' / '+f.max)+'</span></div><div class="track"><div class="fill" style="width:'+((f.points??0)/f.max*100)+'%"></div></div><p>'+esc(f.signal)+'</p></div>').join('')+'<p class="note">Operational and governance exposure only. Data gaps are not evidence of safety.</p>';
 }else{
  const f=summarize(state.rows,suppliers).flags.find(x=>x.id===state.selected.id);if(!f)return '';const r=state.rows.find(x=>x.id===f.row);
  content='<div class="drawer-head"><div><p class="eyebrow">Evidence record</p><h2>'+esc(f.type)+'</h2></div>'+close+'</div>'+chip(f.severity,f.severity==='High'?'danger':'warning')+'<p class="finding">'+esc(f.detail)+'</p><h3>Source transaction</h3><dl class="lineage"><dt>Ledger ID</dt><dd>'+esc(r.id)+'</dd><dt>Invoice / PO</dt><dd>'+esc(r.invoice+' / '+(r.hasPO?r.po:'Missing'))+'</dd><dt>Supplier</dt><dd>'+esc(sName(r.supplier))+'</dd><dt>Date</dt><dd>'+esc(r.date)+'</dd><dt>Item / quantity</dt><dd>'+esc(r.item)+' / '+r.quantity+'</dd><dt>Actual versus reference</dt><dd>'+money(r.unitPrice)+' / '+money(r.contractPrice)+'</dd><dt>Candidate amount</dt><dd>'+(f.value===null?'Not quantified':money(f.value))+'</dd></dl><p class="note">Marking reviewed records a local review state, not a finding outcome or payment authorization.</p><button class="btn primary" data-review="'+esc(f.id)+'">'+(state.review.get(f.id)==='Reviewed'?'Reopen finding':'Mark reviewed')+'</button>';
 }
 return '<div class="overlay" data-close="1"></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="Evidence details">'+content+'</aside>';
}
function render(){
 const {page}=state,ctx=viewData();
 const content=({overview,spend:spendPage,suppliers:supplierPage,exceptions:exceptionsPage,scenario:scenarioPage,data:dataPage,method:methodPage})[page](ctx);
 $('#app').innerHTML='<div class="layout"><aside class="sidebar"><div class="brand"><div class="mark"><span></span></div><div><strong>ProcureLens</strong><small>PROCUREMENT INTELLIGENCE</small></div></div><div class="workspace"><div class="workspace-icon">N</div><div><b>Northfield Enterprise</b><small>Demo workspace</small></div></div><div class="nav-label">WORKSPACE</div><nav>'+nav.map(([id,label,icon])=>'<button class="nav '+(page===id?'active':'')+'" data-page="'+id+'" '+(page===id?'aria-current="page"':'')+'><span class="nav-icon">'+icon+'</span>'+label+(page===id?'<span class="active-dot"></span>':'')+'</button>').join('')+'</nav><div class="side-bottom"><span class="live-dot"></span><div><b>Demo environment</b><small>No live ERP connection</small></div></div></aside><main><header><div class="breadcrumb">Workspace <span>/</span> '+esc(nav.find(n=>n[0]===page)[1])+'</div><div class="header-right">'+chip(state.source,'neutral')+'<span class="avatar" title="Demo analyst">PA</span></div></header><div class="main-content"><div class="page-heading"><div><h1>'+esc(descriptions[page][0])+'</h1><p>'+esc(descriptions[page][1])+'</p></div>'+(['overview','spend','suppliers','exceptions'].includes(page)?'<label class="category-filter"><span>Category filter</span><select id="category">'+options(['All categories',...categories],state.category)+'</select></label>':'')+'</div>'+content+'<footer>ProcureLens v0.1 · Independent portfolio prototype · Fictional data · Not affiliated with Fujitsu</footer></div></main></div>'+drawer();
}
let timer;
function toast(text){const t=$('#toast');t.textContent=text;t.classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('visible'),3000);}
function download(filename,rows,cols){const safe=rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,safeCSV(v)])));const url=URL.createObjectURL(new Blob([toCSV(safe,cols)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function go(page){if(!nav.some(n=>n[0]===page))return;state.page=page;state.selected=null;state.query='';state.ledgerLimit=40;location.hash=page;render();window.scrollTo({top:0});}
document.addEventListener('click',e=>{
 const b=e.target.closest('button,[data-close]');if(!b)return;
 if(b.dataset.page){go(b.dataset.page);return;}
 if(b.dataset.supplier){state.selected={kind:'supplier',id:b.dataset.supplier};render();$('.drawer .icon-button')?.focus();return;}
 if(b.dataset.flag){state.selected={kind:'flag',id:b.dataset.flag};render();$('.drawer .icon-button')?.focus();return;}
 if(b.dataset.close){state.selected=null;render();return;}
 if(b.dataset.review){const current=state.review.get(b.dataset.review);state.review.set(b.dataset.review,current==='Reviewed'?'Open':'Reviewed');render();toast('Review status updated in this session.');return;}
 if(b.dataset.more){state.ledgerLimit+=40;render();return;}
 if(b.dataset.export==='ledger'){const {rows}=viewData();download('procurelens-ledger.csv',rows,CSV_COLUMNS);return;}
 if(b.dataset.export==='template'){download('procurelens-sample.csv',demoLedger.slice(0,24),CSV_COLUMNS);return;}
 if(b.dataset.export==='flags'){const {stats}=viewData();download('procurelens-findings.csv',stats.flags.map(f=>({...f,status:state.review.get(f.id)??'Open'})),['id','row','invoice','supplier','date','type','severity','value','detail','status']);return;}
 if(b.id==='reset-data'){state.rows=demoLedger;state.source='Synthetic demonstration';state.category='All categories';state.review.clear();render();toast('Restored synthetic ledger.');return;}
 if(b.id==='run-scenario'){const fields=['demand','stock','deadline','maxShare'];const values={};for(const k of fields){const input=$('#'+k);if(!input.checkValidity()||input.value===''){input.reportValidity();return;}values[k]=Number(input.value);}Object.assign(state.scenario,values,{outage:$('#outage').value,strictDocs:$('#strictDocs').checked});render();toast('Scenario recomputed.');}
});
document.addEventListener('change',async e=>{
 const t=e.target,id=t.id;
 if(['category','risk','etype','status'].includes(id)){state[id]=t.value;state.ledgerLimit=40;render();}
 if(id==='item'){const item=items.find(i=>i.id===t.value);Object.assign(state.scenario,{item:item.id,demand:item.demand,stock:item.stock,outage:item.primary});render();}
 if(id==='csv-file'&&t.files[0]){try{const f=t.files[0];if(f.size>3_000_000)throw Error('File exceeds 3 MB.');const parsed=parseCSV(await f.text(),suppliers);state.rows=parsed;state.source='Session CSV import';state.category='All categories';state.review.clear();render();toast('Imported '+parsed.length+' validated rows.');}catch(err){$('#import-status').textContent=err.message;$('#import-status').className='error';}}
});
document.addEventListener('input',e=>{if(e.target.id==='query'){const cursor=e.target.selectionStart;state.query=e.target.value;state.ledgerLimit=40;render();const el=$('#query');el.focus();el.setSelectionRange(cursor,cursor);}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.selected){state.selected=null;render();}if(e.key==='Tab'&&state.selected){const nodes=[...document.querySelectorAll('.drawer button,.drawer a,.drawer input,.drawer select')];if(nodes.length&&e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1).focus();}else if(nodes.length&&!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0].focus();}}});
window.addEventListener('hashchange',()=>{const page=location.hash.slice(1);if(nav.some(n=>n[0]===page)&&page!==state.page){state.page=page;state.selected=null;render();}});
const initial=location.hash.slice(1);if(nav.some(n=>n[0]===initial))state.page=initial;render();
