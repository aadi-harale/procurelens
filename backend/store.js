import {createHash} from 'node:crypto';
import {suppliers as localSuppliers,items as localItems,demoLedger} from './data.js';
import {parseCSV,toCSV} from './engine.js';
const base=process.env.SUPABASE_URL;
const key=process.env.SUPABASE_PUBLISHABLE_KEY;
export const dbConfigured=!!(base&&key);
async function request(path,{method='GET',token,body,headers={}}={}){
 if(!dbConfigured)throw new Error('Database is not configured.');
 const response=await fetch(base+path,{method,headers:{apikey:key,Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)});
 const raw=await response.text();let data;try{data=raw?JSON.parse(raw):null;}catch{throw Error('Database returned an invalid response.');}
 if(!response.ok){const error=new Error('Database request failed ('+response.status+').');error.status=response.status;throw error;}return data;
}
export async function loadReference(){
 if(!dbConfigured)return {suppliers:localSuppliers,items:localItems,rows:demoLedger,storage:'Local seed',database:false};
 const [suppliers,transactions,items,offers]=await Promise.all([
  request('/rest/v1/supplier_master?select=*&order=id.asc'),
  request('/rest/v1/demo_transactions?select=*&order=id.asc&limit=1000'),
  request('/rest/v1/sourcing_items?select=*&order=id.asc'),
  request('/rest/v1/sourcing_offers?select=*&order=item_id.asc,supplier.asc')
 ]);
 if(!suppliers.length||!transactions.length||!items.length||transactions.length>=1000)throw Error('Reference data is missing or exceeds page capacity.');
 const rows=transactions.map(r=>({id:r.id,invoice:r.invoice,po:r.po,date:r.date,supplier:r.supplier,category:r.category,department:r.department,item:r.item,quantity:r.quantity,unitPrice:Number(r.unit_price),contractPrice:Number(r.contract_price),delay:r.delay,rejected:r.rejected,hasPO:r.has_po}));
 const catalog=items.map(i=>({id:i.id,name:i.name,category:i.category,demand:i.demand,stock:i.stock,primary:i.primary_supplier,offers:offers.filter(o=>o.item_id===i.id).map(o=>({supplier:o.supplier,price:Number(o.price),capacity:o.capacity,lead:o.lead}))}));
 return {suppliers,items:catalog,rows,storage:'PostgreSQL · Supabase',database:true};
}
export function datasetHash(rows){return createHash('sha256').update(JSON.stringify([...rows].sort((a,b)=>a.id.localeCompare(b.id)))).digest('hex');}
export function validateLedger(rows,suppliers){
 if(!Array.isArray(rows)||rows.length>3000||!rows.length)throw new Error('Workspace ledger must contain 1–3,000 rows.');
 // Canonicalize via the same strict validation as imported CSV. Reject unknown fields instead of storing them.
 return parseCSV(toCSV(rows),suppliers);
}
export async function getUser(token){if(!token||!dbConfigured)return null;try{return await request('/auth/v1/user',{token});}catch(e){if([401,403].includes(e.status))return null;throw e;}}
export async function login(email,password,create=false){
 return request(create?'/auth/v1/signup':'/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
}
export async function logout(token){if(token&&dbConfigured){try{await request('/auth/v1/logout',{method:'POST',token});}catch{}}}
export async function loadPrivate(token,user,reference){
 const rows=await request('/rest/v1/private_workspaces?select=*&owner_id=eq.'+encodeURIComponent(user.id),{token});
 if(!rows.length)return null;
 const ledger=validateLedger(rows[0].ledger,reference.suppliers),hash=datasetHash(ledger);
 const events=await request('/rest/v1/review_events?select=id,finding_id,status,created_at&owner_id=eq.'+encodeURIComponent(user.id)+'&dataset_hash=eq.'+hash+'&order=created_at.desc,id.desc&limit=1000',{token});
 const review={};for(const event of events){if(!Object.hasOwn(review,event.finding_id))review[event.finding_id]=event.status;}
 return {rows:ledger,source:rows[0].source,review,events,updatedAt:rows[0].updated_at};
}
export async function savePrivate(token,user,rows,source){
 const payload={owner_id:user.id,ledger:rows,source,updated_at:new Date().toISOString()};
 await request('/rest/v1/private_workspaces?on_conflict=owner_id',{method:'POST',token,body:payload,headers:{Prefer:'resolution=merge-duplicates,return=minimal'}});
}
export async function addReview(token,user,hash,id,status){
 await request('/rest/v1/review_events',{method:'POST',token,body:{owner_id:user.id,dataset_hash:hash,finding_id:id,status},headers:{Prefer:'return=minimal'}});
}
