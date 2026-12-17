import {summarize,riskProfiles,planAllocation,parseCSV} from './engine.js';
import {decisionCertificate} from './resilience.js';
import {runBenchmark} from './benchmark.js';
import {loadReference,dbConfigured,datasetHash,validateLedger,getUser,login,logout,loadPrivate,savePrivate,addReview} from './store.js';
function compactStats(rows,suppliers){const s=summarize(rows,suppliers);const {clean,...other}=s;return {...other,cleanCount:clean.length,recordCount:rows.length};}
export function report(rows,suppliers){
 const categories=[...new Set(suppliers.map(s=>s.category))];
 return {scopes:Object.fromEntries([['All categories',compactStats(rows,suppliers)],...categories.map(c=>[c,compactStats(rows.filter(r=>r.category===c),suppliers)])]),risk:riskProfiles(rows,suppliers),datasetHash:datasetHash(rows)};
}
function tokenFrom(req){return (req.headers.get('cookie')??'').split(';').map(c=>c.trim()).find(c=>c.startsWith('pl_access='))?.slice(10)??'';}
function cookie(token,maxAge,req){const secure=new URL(req.url).protocol==='https:'?'; Secure':'';return 'pl_access='+encodeURIComponent(token)+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+maxAge+secure;}
function json(value,status=200,headers={}){return new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});}
function fail(message,status=400){return json({error:message},status);}
const isInt=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
function scenarioSettings(body,reference){
 const item=reference.items.find(i=>i.id===body.item);if(!item)throw Error('Unknown item.');
 const {demand,stock,deadline,maxShare,outage='',strictDocs=true,recoveryDays=14,correlated=false}=body;
 if(!isInt(demand,100000)||!isInt(stock,100000)||!isInt(deadline,365)||!isInt(recoveryDays,365)||!isInt(maxShare,100)||maxShare===0||typeof strictDocs!=='boolean'||typeof correlated!=='boolean'||(outage&&!item.offers.some(o=>o.supplier===outage)))throw Error('Invalid scenario settings.');
 return {item,cfg:{demand,stock,deadline,maxShare,outage,strictDocs,recoveryDays,correlated}};
}
export async function handler(req){
 try{
  const url=new URL(req.url);
  if(!['GET','POST'].includes(req.method))return fail('Method not allowed.',405);
  const origin=req.headers.get('origin');
  if(req.method==='POST'&&origin&&origin!==url.origin)return fail('Cross-origin requests are not allowed.',403);
  let body={action:'bootstrap'};
  if(req.method==='POST'){
   if(!req.headers.get('content-type')?.startsWith('application/json'))return fail('JSON request required.',415);
   if(Number(req.headers.get('content-length')??0)>2_500_000)return fail('Request too large.',413);
   const raw=await req.text();if(raw.length>2_500_000)return fail('Request too large.',413);
   try{body=JSON.parse(raw);}catch{return fail('Malformed JSON.',400);}
   if(!body||typeof body!=='object'||Array.isArray(body))return fail('Invalid request.',400);
  }
  const token=tokenFrom(req);
  if(body.action==='health')return json({status:'ok',version:'0.2.0',databaseConfigured:dbConfigured});
  if(body.action==='login'||body.action==='signup'){
   if(!dbConfigured)return fail('Account persistence is unavailable in local seed mode.',503);
   if(typeof body.email!=='string'||!/^\S+@\S+\.\S+$/.test(body.email)||body.email.length>254||typeof body.password!=='string'||body.password.length<8||body.password.length>128)return fail('Enter a valid email and a password of 8–128 characters.');
   try{const result=await login(body.email,body.password,body.action==='signup');
    if(!result.access_token)return json({message:'Check your email to verify your account, then sign in.'});
    return json({message:'Signed in.',user:{email:result.user?.email??body.email}},200,{'Set-Cookie':cookie(result.access_token,Math.min(result.expires_in??3600,3600),req)});
   }catch(e){return fail(body.action==='login'?'Sign-in failed. Verify your email and password.':'Registration failed. Check your details or try again later.',e.status===429?429:400);}
  }
  if(body.action==='logout'){await logout(token);return json({ok:true},200,{'Set-Cookie':cookie('',0,req)});}
  const reference=await loadReference();
  if(body.action==='bootstrap'){
   const user=await getUser(token);const saved=user?await loadPrivate(token,user,reference):null;
   const rows=saved?.rows??reference.rows,defaultItem=reference.items.find(i=>i.id==='SW-48')??reference.items[0];
   const settings={demand:defaultItem.demand,stock:defaultItem.stock,deadline:14,recoveryDays:14,maxShare:70,strictDocs:true,correlated:false,outage:defaultItem.primary};
   return json({reference:{suppliers:reference.suppliers,items:reference.items,storage:reference.storage,database:reference.database},rows,source:saved?.source==='import'?'Saved private workspace':'Synthetic demonstration',report:report(rows,reference.suppliers),user:user?{email:user.email}:null,review:saved?.review??{},scenario:planAllocation(defaultItem,reference.suppliers,settings),certificate:decisionCertificate(defaultItem,reference.suppliers,settings),benchmark:runBenchmark()});
  }
  if(body.action==='demo')return json({rows:reference.rows,source:'Synthetic demonstration',report:report(reference.rows,reference.suppliers)});
  if(body.action==='import'){
   if(typeof body.csv!=='string'||body.csv.length>1_500_000)return fail('CSV must be 1.5 MB or smaller.',413);
   const rows=parseCSV(body.csv,reference.suppliers);if(rows.length>3000)return fail('Maximum 3,000 rows per workspace.');
   return json({rows,report:report(rows,reference.suppliers),source:'Session CSV import'});
  }
  if(body.action==='scenario'||body.action==='certificate'){
   const {item,cfg}=scenarioSettings(body,reference);
   return json({result:body.action==='scenario'?planAllocation(item,reference.suppliers,cfg):decisionCertificate(item,reference.suppliers,cfg)});
  }
  if(body.action==='save'||body.action==='review'){
   const user=await getUser(token);if(!user)return fail('Sign in to save or persist reviewed findings.',401);
   const rows=validateLedger(body.rows,reference.suppliers),hash=datasetHash(rows);
   if(body.action==='save'){
    const source=body.source==='import'?'import':'demo';await savePrivate(token,user,rows,source);return json({ok:true,datasetHash:hash});
   }
   const finding=summarize(rows,reference.suppliers).flags.find(f=>f.id===body.finding);
   if(!finding||!['Open','Reviewed'].includes(body.status))return fail('Unknown finding or invalid review status.');
   // Review events can only refer to a saved workspace; save explicitly first.
   const saved=await loadPrivate(token,user,reference);
   if(!saved||datasetHash(saved.rows)!==hash)return fail('Save this dataset before persisting its review event.',409);
   await addReview(token,user,hash,finding.id,body.status);return json({ok:true});
  }
  return fail('Unknown action.',404);
 }catch(e){
  // Never serialize provider response, auth material, payloads, or stack traces.
  if(e.status&&e.status>=500)return fail('Database is temporarily unavailable.',503);
  if(e.status===401||e.status===403)return fail('Authorization failed.',403);
  if(e.status)return fail('Backend request failed.',502);
  const message=e.message??'Unexpected error.';
  if(/database|reference data|fetch failed|timeout/i.test(message))return fail('Backend data service unavailable.',503);
  return fail(message.slice(0,220),400);
 }
}
