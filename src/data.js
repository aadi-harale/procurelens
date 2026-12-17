// Fictional suppliers; deliberately reproducible, not actual company data.
export const AS_OF = '2026-12-01';
export const suppliers = [
 {id:'SUP-001',name:'Northstar Network Systems',region:'India',category:'Network infrastructure',approved:true,docs:'expired',critical:true},
 {id:'SUP-002',name:'Atlas Connectivity',region:'Japan',category:'Network infrastructure',approved:true,docs:'valid',critical:true},
 {id:'SUP-003',name:'Vertex Networks',region:'Germany',category:'Network infrastructure',approved:true,docs:'valid',critical:true},
 {id:'SUP-004',name:'Meridian Compute',region:'India',category:'Compute & endpoints',approved:true,docs:'valid',critical:true},
 {id:'SUP-005',name:'Orion Devices',region:'Singapore',category:'Compute & endpoints',approved:true,docs:'valid',critical:true},
 {id:'SUP-006',name:'Cedar Hardware',region:'Japan',category:'Compute & endpoints',approved:true,docs:'pending',critical:true},
 {id:'SUP-007',name:'Nimbus Hosting',region:'India',category:'Cloud & software',approved:true,docs:'valid',critical:true},
 {id:'SUP-008',name:'Solstice Licensing',region:'United Kingdom',category:'Cloud & software',approved:true,docs:'valid',critical:false},
 {id:'SUP-009',name:'Terrace Technology',region:'India',category:'Cloud & software',approved:false,docs:'pending',critical:false},
 {id:'SUP-010',name:'Bridgepoint Services',region:'India',category:'Professional services',approved:true,docs:'valid',critical:false},
 {id:'SUP-011',name:'Keystone Talent',region:'Germany',category:'Professional services',approved:true,docs:'valid',critical:false},
 {id:'SUP-012',name:'UrbanWorks Facilities',region:'India',category:'Facilities & operations',approved:true,docs:'expired',critical:false},
 {id:'SUP-013',name:'Evergreen Office',region:'India',category:'Facilities & operations',approved:true,docs:'valid',critical:false}
];
export const items=[
 {id:'SW-48',name:'48-port enterprise switch',category:'Network infrastructure',demand:120,stock:18,primary:'SUP-001',offers:[{supplier:'SUP-001',price:82000,capacity:110,lead:7},{supplier:'SUP-002',price:87500,capacity:75,lead:10},{supplier:'SUP-003',price:91200,capacity:60,lead:14}]},
 {id:'SRV-MEM',name:'Server memory kit',category:'Compute & endpoints',demand:180,stock:36,primary:'SUP-004',offers:[{supplier:'SUP-004',price:28000,capacity:150,lead:6},{supplier:'SUP-005',price:29400,capacity:105,lead:9},{supplier:'SUP-006',price:30500,capacity:60,lead:12}]},
 {id:'LAPT',name:'Business laptop',category:'Compute & endpoints',demand:100,stock:15,primary:'SUP-004',offers:[{supplier:'SUP-004',price:69000,capacity:95,lead:5},{supplier:'SUP-005',price:71500,capacity:65,lead:8},{supplier:'SUP-006',price:73500,capacity:40,lead:12}]},
 {id:'CLD',name:'Cloud compute subscription',category:'Cloud & software',demand:250,stock:0,primary:'SUP-007',offers:[{supplier:'SUP-007',price:12600,capacity:250,lead:2},{supplier:'SUP-008',price:14100,capacity:140,lead:4},{supplier:'SUP-009',price:11500,capacity:220,lead:2}]}
];
export const categories=[...new Set(suppliers.map(s=>s.category))];
const productMap=[
 ['SW-48',82000],['SW-48',87500],['SW-48',91200],['LAPT',69000],['LAPT',71500],['SRV-MEM',30500],['CLD',12600],['CLD',14100],['CLD',11500],['CONSULT',42000],['CONSULT',45500],['FACILITY',12000],['FACILITY',9800]
];
let seed=912173;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
export function makeLedger(){
 seed=912173;const rows=[];let seq=1;const weights=[25,5,3,17,8,4,12,6,2,6,4,4,4];
 const departments=['Infrastructure','Digital Delivery','Corporate IT','Shared Services','Operations'];
 for(let m=0;m<12;m++){
  const dt=new Date(Date.UTC(2025,11+m,1));const ym=dt.toISOString().slice(0,7);
  for(let j=0;j<48;j++){
   let choice=random()*weights.reduce((a,b)=>a+b,0),si=0;while(si<weights.length-1 && (choice-=weights[si])>=0)si++;
   const s=suppliers[si], [item,contractPrice]=productMap[si], quantity=1+Math.floor(random()*12);
   const anomalous=(si===0&&m>=9&&j%3===0)||(j===17&&m%3===0);
   const unitPrice=Math.round(contractPrice*(anomalous?1.18+random()*.16:.97+random()*.065));
   const lateChance=si===0&&m>=8?.48:si===11?.28:.07+si%3*.04;
   const delay=random()<lateChance?2+Math.floor(random()*15):0;
   const day=String(1+Math.floor(random()*25)).padStart(2,'0');
   const id=String(seq++).padStart(5,'0');
   rows.push({id:'TX-'+id,invoice:'INV-'+id,po:'PO-'+id,date:ym+'-'+day,supplier:s.id,category:s.category,department:departments[Math.floor(random()*departments.length)],item,quantity,unitPrice,contractPrice,delay,rejected:random()<(si===0?.12:.025)?1:0,hasPO:!(j===31&&m%2===0)});
  }
 }
 // Four exact invoice repeats, each with a unique ledger row identifier.
 for(const idx of [55,137,290,499]){const src=rows[idx];rows.push({...src,id:'TX-DUP-'+idx});}
 return rows;
}
export const demoLedger=makeLedger();
